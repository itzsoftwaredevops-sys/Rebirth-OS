import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AboutPage, HomePage } from '@/features/public/PublicPages';

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ firebaseUser: null }),
}));

describe('REBIRTH OS brand assets and landing page addendum', () => {
  it('renders authorized tagline line, eager 16:9 cover banner, and compact/full logos without duplicate brand text', () => {
    const qc = new QueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const h1 = screen.getByRole('heading', { level: 1, name: 'Give Resources Another Life.' });
    const addedLine = screen.getByText(
      'We help you decide whether to repair, reuse or recycle your electronics, and track what happens next.',
    );
    expect(h1.compareDocumentPosition(addedLine) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const banner = container.querySelector('img[src="/brand/rebirth-os-cover-banner.webp"]') as HTMLImageElement;
    expect(banner).not.toBeNull();
    expect(banner.getAttribute('loading')).toBe('eager');
    expect(banner.getAttribute('width')).toBe('1600');
    expect(banner.getAttribute('height')).toBe('900');

    // Header uses compact logo, footer uses full logo, zero Recycle SVG icon, no duplicate visible "REBIRTH OS" text in header/footer brand links
    const headerBrand = container.querySelector('header a[href="/"]')!;
    expect(headerBrand.querySelector('img[src="/brand/rebirth-os-logo-compact.webp"]')).not.toBeNull();
    expect(headerBrand.textContent?.trim()).toBe('');

    const footerBrand = container.querySelector('footer a[href="/"]')!;
    expect(footerBrand.querySelector('img[src="/brand/rebirth-os-logo.webp"]')).not.toBeNull();
    expect(footerBrand.textContent?.trim()).toBe('');
  });

  it('does not render the hero cover banner on non-home pages', () => {
    const qc = new QueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AboutPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(container.querySelector('img[src="/brand/rebirth-os-cover-banner.webp"]')).toBeNull();
  });

  it('references valid favicons, webmanifest, and absolute OG/X URLs present under public/', () => {
    const root = process.cwd();
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    expect(html).toContain('href="/favicon.ico"');
    expect(html).toContain('href="/favicon-16x16.png"');
    expect(html).toContain('href="/favicon-32x32.png"');
    expect(html).toContain('href="/apple-touch-icon.png"');
    expect(html).toContain('href="/site.webmanifest"');
    expect(html).toContain('content="https://rebirth-os.web.app/brand/rebirth-os-og.png"');
    expect(html).toContain('content="summary_large_image"');

    for (const rel of [
      'public/favicon.ico',
      'public/favicon-16x16.png',
      'public/favicon-32x32.png',
      'public/apple-touch-icon.png',
      'public/icon-192.png',
      'public/icon-512.png',
      'public/site.webmanifest',
      'public/brand/rebirth-os-icon.webp',
      'public/brand/rebirth-os-logo.webp',
      'public/brand/rebirth-os-logo-compact.webp',
      'public/brand/rebirth-os-cover-banner.webp',
      'public/brand/rebirth-os-cover-banner-800.webp',
      'public/brand/rebirth-os-og.png',
    ]) {
      expect(fs.existsSync(path.join(root, rel)), `missing ${rel}`).toBe(true);
    }

    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/site.webmanifest'), 'utf8'));
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512']);
  });
});
