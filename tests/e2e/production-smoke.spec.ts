import { expect, test, type Page } from '@playwright/test';

function attachDiagnostics(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() >= 500) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  return { consoleErrors, pageErrors, failedRequests };
}

test.describe('REBIRTH OS v0.9.1 Production E2E Smoke Suite', () => {
  test('Public routes, unauthenticated redirects, and mobile viewport responsiveness', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await context.newPage();
    const diag = attachDiagnostics(page);

    // 1. Public landing page (mobile)
    await page.goto(`${baseURL}/`);
    await expect(page.getByRole('heading', { name: /Give Resources Another Life\./i })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Mobile hamburger toggle
    await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
    await expect(page.getByRole('link', { name: 'How It Works' }).first()).toBeVisible();

    // 2. Public passport not-found state
    await page.goto(`${baseURL}/passport/REB-NG-2026-NOTFOUND`);
    await expect(page.getByText(/Public Passport Not Found/i)).toBeVisible();

    // 3. Unauthenticated route redirects
    await page.goto(`${baseURL}/app`);
    await expect(page).toHaveURL(/\/auth\/login/);

    await page.goto(`${baseURL}/admin`);
    await expect(page).toHaveURL(/\/auth\/login/);

    // 4. Password reset request flow (non-enumerating confirmation)
    await page.goto(`${baseURL}/auth/forgot-password`);
    await page.locator('#reset-email').fill('nonexistent.e2e.check@example.com');
    await page.getByRole('button', { name: 'Send recovery link' }).click();
    await expect(
      page.getByText(/If an account matches that email address, a password reset link has been sent/i),
    ).toBeVisible();

    expect(diag.pageErrors).toEqual([]);
    expect(diag.failedRequests).toEqual([]);
    expect(diag.consoleErrors).toEqual([]);
    await context.close();
  });

  test('Full authenticated lifecycle, multi-tenant isolation, public QR redaction, marketplace & deletion', async ({
    browser,
    baseURL,
  }) => {
    const runId = Date.now();
    const emailA = `e2e.rebirth.${runId}.a@example.com`;
    const emailB = `e2e.rebirth.${runId}.b@example.com`;
    const password = `RebirthTest!${runId}`;
    const orgName = `[E2E TEST] Org ${runId}`;
    const resourceTitle = `[E2E TEST] Laptop ${runId}`;
    const listingTitle = `[E2E TEST] Refurb Listing ${runId}`;
    const privateCustodyNote = `PRIVATE_E2E_NOTE_${runId}_DO_NOT_LEAK`;

    const contextA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await contextA.newPage();
    const diagA = attachDiagnostics(pageA);

    // --- 1. Register User A ---
    await pageA.goto(`${baseURL}/auth/register`);
    await pageA.locator('#reg-name').fill(`E2E Seller ${runId}`);
    await pageA.locator('#reg-email').fill(emailA);
    await pageA.locator('#reg-password').fill(password);
    await pageA.locator('#reg-country').selectOption('NG');
    await pageA.locator('input[type="checkbox"]').check();
    await pageA.getByRole('button', { name: 'Create account' }).click();

    await expect(pageA).toHaveURL(/\/auth\/verify-email/);
    await pageA.getByRole('link', { name: 'Continue to Dashboard' }).click();
    await expect(pageA).toHaveURL(/\/app$/);
    await expect(pageA.getByRole('heading', { name: new RegExp(`Welcome, E2E Seller ${runId}`) })).toBeVisible();

    // --- 2. Authentication persistence across reload ---
    await pageA.reload();
    await expect(pageA.getByRole('heading', { name: new RegExp(`Welcome, E2E Seller ${runId}`) })).toBeVisible();

    // --- 3. Role-restricted /admin check for ordinary user ---
    await pageA.goto(`${baseURL}/admin`);
    await expect(pageA.getByRole('heading', { name: 'Access Restricted' })).toBeVisible();

    // --- 4. Organisation creation & membership ---
    await pageA.goto(`${baseURL}/app/organisation`);
    await pageA.locator('#org-name').fill(orgName);
    await pageA.locator('#org-legal').fill(`${orgName} Limited`);
    await pageA.locator('#org-type').selectOption('SME');
    await pageA.locator('#org-country').selectOption('NG');
    await pageA.locator('#org-currency').fill('NGN');
    await pageA.locator('#org-address').fill('12 E2E Circular Way, Ikeja, Lagos');
    await pageA.getByRole('button', { name: 'Create Organisation' }).click();
    await expect(pageA.getByText(/created with PENDING verification status/i)).toBeVisible();

    await pageA.goto(`${baseURL}/app/users`);
    await expect(pageA.getByText(emailA)).toBeVisible();
    await expect(pageA.locator('span', { hasText: 'ORGANIZATION_ADMIN' }).first()).toBeVisible();

    // --- 5. Resource registration ---
    await pageA.goto(`${baseURL}/app/resources/new`);
    await pageA.locator('#res-title').fill(resourceTitle);
    await pageA.locator('#res-cat').selectOption('computers-laptops');
    await pageA.locator('#res-condition').selectOption('MINOR_FAULT');
    await pageA.locator('#res-mfr').fill('Dell');
    await pageA.locator('#res-model').fill('Latitude 5420');
    await pageA.locator('#res-qty').fill('1');
    await pageA.locator('#res-age').fill('3');
    await pageA.locator('#res-weight').fill('1450');
    await pageA.locator('#res-pref').selectOption('REPAIR');
    await pageA.locator('#res-region').fill('Lagos');
    await pageA.locator('#res-city').fill('Ikeja');
    await pageA.locator('#res-desc').fill('Automated E2E test laptop with minor battery degradation; powers on cleanly.');
    const checkboxes = pageA.locator('input[type="checkbox"]');
    await checkboxes.nth(0).check();
    await checkboxes.nth(1).check();
    await pageA.getByRole('button', { name: 'Register Resource' }).click();

    await expect(pageA).toHaveURL(/\/app\/resources\/[^/]+$/);
    await expect(pageA.getByRole('heading', { name: resourceTitle })).toBeVisible();

    // --- 6. Deterministic Resource Assessment ---
    await pageA.goto(`${baseURL}/app/assessments`);
    const optionValue = await pageA
      .locator('#assess-res option', { hasText: resourceTitle })
      .getAttribute('value');
    expect(optionValue).toBeTruthy();
    await pageA.locator('#assess-res').selectOption(optionValue!);
    await pageA.locator('#assess-power').selectOption('yes');
    await pageA.locator('#assess-complete').selectOption('yes');
    await pageA.getByRole('button', { name: 'Run Deterministic Assessment' }).click();
    await expect(pageA.getByText('REPAIR_CANDIDATE').first()).toBeVisible();

    // --- 7. Digital Rebirth Passport issuance & Custody Event ---
    await pageA.goto(`${baseURL}/app/resources`);
    await pageA.getByText(resourceTitle).click();
    await pageA.getByRole('button', { name: 'Issue Digital Rebirth Passport' }).click();
    await expect(pageA).toHaveURL(/\/app\/passports\/[^/]+$/);

    const passportNumber = (
      await pageA.locator('span.font-mono', { hasText: /^REB-NG-/ }).first().textContent()
    )?.trim();
    expect(passportNumber).toMatch(/^REB-NG-\d{4}-[A-Z0-9]+$/);

    await expect(pageA.getByAltText(new RegExp(`QR code for Digital Rebirth Passport ${passportNumber}`))).toBeVisible();
    await expect(pageA.getByText(/SHA-256 Event Chain Intact \(1 events\)/)).toBeVisible();

    await pageA.locator('#ev-type').selectOption('COLLECTED');
    await pageA.locator('#ev-custodian').fill('E2E Test Partner Hub');
    await pageA.locator('#ev-location').fill('Ikeja, Lagos, NG');
    await pageA.locator('#ev-notes').fill(privateCustodyNote);
    await pageA.getByRole('button', { name: 'Record Custody Event' }).click();
    await expect(pageA.getByText(/SHA-256 Event Chain Intact \(2 events\)/)).toBeVisible();

    // --- 8. Public QR Passport lookup in unauthenticated context (zero PII check) ---
    const publicContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const publicPage = await publicContext.newPage();
    const diagPublic = attachDiagnostics(publicPage);

    await publicPage.goto(`${baseURL}/passport/${passportNumber}`);
    await expect(publicPage.getByRole('heading', { name: resourceTitle })).toBeVisible();
    await expect(publicPage.getByText('COLLECTED').first()).toBeVisible();
    const publicBodyText = await publicPage.locator('main').innerText();
    expect(publicBodyText).not.toContain(emailA);
    expect(publicBodyText).not.toContain(privateCustodyNote);

    // --- 9. Marketplace Listing & Public Discovery ---
    await pageA.goto(`${baseURL}/app/marketplace`);
    await pageA.locator('#lst-title').fill(listingTitle);
    await pageA.locator('#lst-price').fill('45000');
    await pageA.locator('#lst-region').fill('Lagos');
    await pageA.locator('#lst-desc').fill('Automated E2E test listing for circular refurbishment.');
    await pageA.getByRole('button', { name: 'Publish Listing' }).click();
    await expect(pageA.getByText('Listing published to the Circular Marketplace.')).toBeVisible();

    await publicPage.goto(`${baseURL}/marketplace`);
    await expect(publicPage.getByRole('heading', { name: listingTitle })).toBeVisible();

    expect(diagPublic.pageErrors).toEqual([]);
    expect(diagPublic.failedRequests).toEqual([]);
    expect(diagPublic.consoleErrors).toEqual([]);
    await publicContext.close();

    // --- 10. Second Disposable User B: Isolation & Transaction Request ---
    const contextB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageB = await contextB.newPage();
    const diagB = attachDiagnostics(pageB);

    await pageB.goto(`${baseURL}/auth/register`);
    await pageB.locator('#reg-name').fill(`E2E Buyer ${runId}`);
    await pageB.locator('#reg-email').fill(emailB);
    await pageB.locator('#reg-password').fill(password);
    await pageB.locator('#reg-country').selectOption('NG');
    await pageB.locator('input[type="checkbox"]').check();
    await pageB.getByRole('button', { name: 'Create account' }).click();
    await expect(pageB).toHaveURL(/\/auth\/verify-email/);
    await pageB.getByRole('link', { name: 'Continue to Dashboard' }).click();
    await expect(pageB).toHaveURL(/\/app$/);

    // Cross-org isolation: Account B has 0 access to Account A's private resource
    await pageB.goto(`${baseURL}/app/resources`);
    await expect(pageB.getByText(resourceTitle)).toHaveCount(0);

    // Buyer enquiry / transaction request
    await pageB.goto(`${baseURL}/app/marketplace`);
    const listingCard = pageB.locator('div.rounded-xl', { hasText: listingTitle }).first();
    await expect(listingCard).toBeVisible();
    await listingCard.getByRole('button', { name: 'Submit Enquiry / Offer' }).click();
    await expect(pageB.getByText(new RegExp(`Enquiry opened for "${listingTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`))).toBeVisible();

    await pageB.goto(`${baseURL}/app/transactions`);
    await expect(pageB.getByText('IN_NEGOTIATION').first()).toBeVisible();

    // Delete disposable Account B
    await pageB.goto(`${baseURL}/app/settings`);
    await pageB.locator('#del-reason').fill('Automated E2E test cleanup');
    await pageB.getByRole('button', { name: 'Request Account Deletion' }).click();
    await expect(pageB.getByRole('heading', { name: 'Account Deletion Pending' })).toBeVisible();

    expect(diagB.pageErrors).toEqual([]);
    expect(diagB.failedRequests).toEqual([]);
    expect(diagB.consoleErrors).toEqual([]);
    await contextB.close();

    // --- 11. Logout & Login on Account A, then Account Deletion ---
    await pageA.goto(`${baseURL}/app`);
    await pageA.getByRole('button', { name: 'Sign out' }).click();
    await expect(pageA).toHaveURL(/\/auth\/login/);

    await pageA.locator('#login-email').fill(emailA);
    await pageA.locator('#login-password').fill(password);
    await pageA.getByRole('button', { name: 'Sign in' }).click();
    await expect(pageA).toHaveURL(/\/app$/);

    await pageA.goto(`${baseURL}/app/settings`);
    await pageA.locator('#del-reason').fill('Automated E2E test cleanup');
    await pageA.getByRole('button', { name: 'Request Account Deletion' }).click();
    await expect(pageA.getByRole('heading', { name: 'Account Deletion Pending' })).toBeVisible();

    expect(diagA.pageErrors).toEqual([]);
    expect(diagA.failedRequests).toEqual([]);
    expect(diagA.consoleErrors).toEqual([]);
    await contextA.close();
  });
});
