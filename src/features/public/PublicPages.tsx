import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Handshake,
  QrCode,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { AlertBanner, Badge, Card, EmptyState, LoadingState } from '@/components/ui/primitives';
import { getCategoryLabel } from '@/config/categories';
import { formatEnumLabel } from '@/domain/displayLabels';
import { formatMinorCurrency } from '@/domain/currency';
import { listPublishedListings } from '@/services/marketplaceService';

function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          {eyebrow}
        </p>
        <h1 className="mt-2.5 max-w-3xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">{description}</p>
      </div>
    </section>
  );
}

export function HomePage() {
  return (
    <PublicLayout>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <Badge tone="emerald">SDG 12 · Responsible Consumption & Production</Badge>
              <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
                Give Resources Another Life.
              </h1>
              <p className="mt-4 max-w-2xl text-lg font-medium leading-relaxed text-emerald-950">
                We help you decide whether to repair, reuse or recycle your electronics, and track
                what happens next.
              </p>
              <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">
                REBIRTH OS by Byzantine Nexus NG is a digital circular-economy operating platform
                connecting asset owners with verified repairers, refurbishers, licensed recyclers,
                and circular buyers—starting with Electrical and Electronic Equipment (EEE) in
                Nigeria.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/auth/register"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-800 px-5 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Register a Resource
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/how-it-works"
                  className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  How It Works
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <figure className="overflow-hidden rounded-2xl border border-emerald-900/15 bg-[#072b22] shadow-lg shadow-emerald-950/10">
                <img
                  src="/brand/rebirth-os-cover-banner.webp"
                  srcSet="/brand/rebirth-os-cover-banner-800.webp 800w, /brand/rebirth-os-cover-banner.webp 1600w"
                  sizes="(min-width: 1024px) 46vw, 100vw"
                  width={1600}
                  height={900}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  alt="REBIRTH OS — Give Resources Another Life"
                  className="block h-auto w-full"
                />
              </figure>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-xl font-semibold text-slate-900">Four Core Platform Capabilities</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: QrCode,
              title: 'Digital Rebirth Passport',
              desc: 'Globally unique lifecycle IDs (REB-COUNTRY-YEAR-UNIQUEID) with QR resolution and tamper-evident event chaining.',
            },
            {
              icon: ClipboardCheck,
              title: 'Explainable Assessment',
              desc: 'Deterministic triage routing EEE to reuse, repair, refurbishment, recycling, or specialist hazardous review.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified Chain of Custody',
              desc: 'Append-only custody history clearly distinguishing Recorded, Attested, and Independently Verified events.',
            },
            {
              icon: Store,
              title: 'Circular Marketplace',
              desc: 'Transparent listings, capability-based partner matching, and structured transaction tracking.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <Card key={title}>
              <Icon className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </Card>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}

export function AboutPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="About REBIRTH OS"
        title="Transforming underutilized electronics into traceable economic opportunities."
        description="Built by Byzantine Nexus NG as a for-profit, technology-enabled social enterprise anchored in Nigeria and engineered for international circular-economy operations."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-slate-900">Asset-Light Coordination</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Rather than duplicating physical recycling plants, REBIRTH OS coordinates existing
            repair technicians, refurbishers, and NESREA-licensed recyclers through structured
            assessment, digital passports, and verifiable custody workflows.
          </p>
        </Card>
        <Card>
          <h2 className="text-base font-semibold text-slate-900">Evidence-First Sustainability</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Environmental claims on REBIRTH OS are strictly separated into estimates, measured
            weights, and independently verified recovery outcomes—supporting SDG 12, 9, 11, and 13
            without greenwashing.
          </p>
        </Card>
      </div>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  const steps = [
    ['1. Register Resource', 'Log device details, condition, location, ownership declaration, and consent.'],
    ['2. Deterministic Assessment', 'Receive an explainable recommendation (reuse, repair, refurbish, recycle, or specialist review).'],
    ['3. Issue Rebirth Passport', 'Generate a unique DRP (REB-COUNTRY-YEAR-UNIQUEID) with scannable QR code.'],
    ['4. Match Verified Partner', 'Connect with vetted repairers, refurbishers, buyers, or licensed recyclers.'],
    ['5. Track Chain of Custody', 'Record append-only handover events from collection through documented recovery.'],
    ['6. Measure Real Impact', 'Export evidence-backed reports separating estimated and verified weights.'],
  ];

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Lifecycle Workflow"
        title="How REBIRTH OS Works"
        description="Every eligible electronic asset follows an explicit, auditable state machine from registration to documented recovery."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-3">
        {steps.map(([title, desc]) => (
          <Card key={title}>
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{desc}</p>
          </Card>
        ))}
      </div>
    </PublicLayout>
  );
}

export function SolutionsPage() {
  const audiences = [
    {
      icon: Building2,
      title: 'Corporations, SMEs & Universities',
      desc: 'Multi-tenant workspaces for IT asset retirement, audit trails, custody attestation, and CSV impact exports.',
    },
    {
      icon: Handshake,
      title: 'Repairers, Refurbishers & Licensed Recyclers',
      desc: 'Pre-assessed inbound leads matched by capability and region, verified badges, and digital custody logging.',
    },
    {
      icon: CheckCircle2,
      title: 'Individuals & Circular Buyers',
      desc: 'Free community accounts to assess unused electronics, discover graded listings, and inspect public passports.',
    },
  ];

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Solutions"
        title="Designed for every actor in the circular electronics lifecycle."
        description="Role-based permissions and organisation-level isolation keep institutional data private while enabling transparent circular transactions."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-3">
        {audiences.map(({ icon: Icon, title, desc }) => (
          <Card key={title}>
            <Icon className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{desc}</p>
          </Card>
        ))}
      </div>
    </PublicLayout>
  );
}

export function PublicMarketplacePage() {
  const listingsQuery = useQuery({
    queryKey: ['public-published-listings'],
    queryFn: () => listPublishedListings(24),
  });

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Circular Marketplace"
        title="Discover graded resources, refurbished electronics, and recovery services."
        description="Only explicitly published listings appear publicly. Private organisational records and personal contact details are never exposed."
      />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        {listingsQuery.isLoading ? (
          <LoadingState message="Loading published circular listings..." />
        ) : listingsQuery.isError ? (
          <AlertBanner
            tone="error"
            message="Unable to load published marketplace listings right now. Please try again later."
          />
        ) : !listingsQuery.data?.length ? (
          <EmptyState
            title="No published public listings yet"
            description="Published circular electronics listings and verified recovery service offers will appear here once pilot sellers publish listings."
            action={
              <Link
                to="/auth/register"
                className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Sign up to list or enquire
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {listingsQuery.data.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="sky">{formatEnumLabel(item.listingType)}</Badge>
                    <span className="text-sm font-semibold text-emerald-800">
                      {formatMinorCurrency(item.askingPriceMinor, item.currencyCode)}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-base font-semibold text-slate-900">{item.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {getCategoryLabel(item.categoryId)} · {formatEnumLabel(item.condition)} · {item.region},{' '}
                    {item.countryCode}
                  </p>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-600">{item.description}</p>
                </div>
                <Link
                  to="/auth/login"
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Sign in to Enquire
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function PublicImpactPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Impact Intelligence"
        title="Evidence-Backed Circular Economy Impact"
        description="REBIRTH OS never treats registered assets as waste diverted. Only completed, documented recovery outcomes count toward environmental reporting."
      />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            ['Verified Recoveries', '0', 'Populated exclusively from completed, evidenced outcomes'],
            ['Verified Recovered Mass', '0 kg', 'Separates estimated, measured, and verified weight'],
            ['Methodology Version', 'v1.0', 'Documented conversion factors & double-counting controls'],
          ].map(([label, value, note]) => (
            <Card key={label}>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{note}</p>
            </Card>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function PartnerWithUsPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Recovery Partner Network"
        title="Partner With REBIRTH OS"
        description="We onboard vetted repair technicians, refurbishment businesses, and NESREA/state-licensed e-waste recyclers."
      />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Card>
          <h2 className="text-base font-semibold text-slate-900">Verification Requirements</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600">
            <li>Registered organisation profile with declared capabilities and service regions.</li>
            <li>Active NESREA / state environmental permits required for hazardous WEEE recycling.</li>
            <li>Commitment to honest custody attestation and transparent pricing.</li>
          </ul>
          <div className="mt-6 flex gap-3">
            <Link
              to="/auth/register"
              className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Apply as a Partner
            </Link>
            <Link
              to="/contact"
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Contact Partnerships Team
            </Link>
          </div>
        </Card>
      </div>
    </PublicLayout>
  );
}

export function PricingPage() {
  const tiers = [
    ['Community (Individuals)', 'Free', 'Resource registration, deterministic assessment, public DRP viewing, marketplace browsing.'],
    ['Business (SMEs)', 'Pilot Free (Validation Pending)', 'Multi-user organisation workspace, member roles, bulk tracking, custody logs.'],
    ['Enterprise & Institutional', 'Pilot Free (Validation Pending)', 'Auditor seats, custom regulatory profiles, exportable verification & SDG reports.'],
  ];

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Pricing"
        title="Transparent, Pilot-First Commercial Model"
        description="Paid subscriptions and marketplace commissions are currently inactive while pricing and service terms are validated with pilot participants."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-3">
        {tiers.map(([name, price, desc]) => (
          <Card key={name}>
            <h2 className="text-base font-semibold text-slate-900">{name}</h2>
            <p className="mt-2 text-lg font-semibold text-emerald-800">{price}</p>
            <p className="mt-2 text-sm text-slate-600">{desc}</p>
          </Card>
        ))}
      </div>
    </PublicLayout>
  );
}

export function FaqPage() {
  const items = [
    ['What electronics are eligible?', 'Computers, laptops, monitors, printers, mobile devices, networking gear, and office electronics. Hazardous items are routed only to licensed specialist partners.'],
    ['Does REBIRTH OS wipe my data?', 'No. Asset owners are responsible for wiping data before handover or selecting a verified partner offering certified data destruction.'],
    ['What do the passport verification badges mean?', 'Recorded = submitted by user/org; Attested = confirmed by a verified recovery partner; Independently Verified = evidence reviewed through an approved verification process.'],
    ['Does REBIRTH OS collect online card payments?', 'Not during the initial pilot. Marketplace enquiries and transaction states are tracked transparently without collecting payment card details.'],
  ];

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="FAQ"
        title="Frequently Asked Questions"
        description="Clear answers on eligibility, data privacy, verification levels, and hazardous equipment handling."
      />
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
        {items.map(([q, a]) => (
          <Card key={q}>
            <h2 className="text-sm font-semibold text-slate-900">{q}</h2>
            <p className="mt-2 text-sm text-slate-600">{a}</p>
          </Card>
        ))}
      </div>
    </PublicLayout>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Legal · DRAFT — NOT LEGALLY APPROVED"
        title="Privacy Notice (Draft for Counsel Review)"
        description="Policy Version: 2026-12-12-draft-v1 · DRAFT — NOT LEGALLY APPROVED — EXTERNAL COUNSEL REVIEW REQUIRED under NDPA 2023 & GAID 2025."
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-600 sm:px-6">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-950">
          DRAFT — NOT LEGALLY APPROVED — EXTERNAL COUNSEL REVIEW REQUIRED. This draft notice is
          prepared for qualified Nigerian legal counsel / DPCO review and contains placeholders
          pending formal legal sign-off.
        </div>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">1. Data Controller & Contact Placeholders</h2>
          <p className="mt-2">
            Operator: Byzantine Nexus NG (trading as REBIRTH OS) · Registration No.:{' '}
            <code>[CAC_REGISTRATION_NUMBER_PENDING]</code> · Registered Office:{' '}
            <code>[PHYSICAL_OFFICE_ADDRESS_DUTSE_JIGAWA_PENDING]</code> · Data Protection Officer /
            Privacy Contact: <code>[DPO_NAME_AND_EMAIL_PENDING]</code> · Effective Date:{' '}
            <code>[EFFECTIVE_DATE_PENDING_COUNSEL_APPROVAL]</code> (Draft Version:{' '}
            <code>2026-12-12-draft-v1</code>).
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">2. Categories of Personal Data Processed</h2>
          <p className="mt-2">
            Account identity details (display name, email address, ISO country code, locale, account
            status, role, and versioned Terms/Privacy acceptance timestamps), organisation workspace
            membership data, support ticket contact details, and equipment ownership declarations.
            REBIRTH OS does not request government NIN/BVN uploads, payment cards, or private
            residential GPS coordinates.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">3. Purposes & Lawful Basis (Pending Counsel Confirmation)</h2>
          <p className="mt-2">
            Data is processed to operate circular EEE registration, deterministic recovery assessment,
            Digital Rebirth Passport traceability, authorised partner matching, and support/dispute
            handling. Proposed lawful bases under NDPA 2023 Part V — contractual necessity, explicit
            consent, legitimate interests, and legal compliance — require written confirmation by
            external Nigerian counsel (`[COUNSEL_LAWFUL_BASIS_SCHEDULE]`).
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">4. Service Providers, Cross-Border Transfers & App Check</h2>
          <p className="mt-2">
            REBIRTH OS uses Google Firebase (Firebase Authentication, Cloud Firestore, Firebase
            Hosting, and Google Cloud Fraud Defense / reCAPTCHA Enterprise App Check). Account and
            database records are stored on Google Cloud infrastructure outside Nigeria, constituting
            a cross-border transfer governed by NDPA 2023 Part VIII (Sections 41–43) and GAID 2025
            Schedule 5. Essential browser/reCAPTCHA Enterprise tokens are processed solely for abuse
            prevention; no advertising cookies or third-party trackers are used.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">5. Public Passports & Partner Responsibilities</h2>
          <p className="mt-2">
            Public Digital Rebirth Passport views (`/passport/:passportNumber`) expose strictly
            redacted asset lifecycle metadata and City/State/Country granularity (`publicPassports`).
            Verified recovery partners and participating organisations must use platform metadata
            solely for agreed recovery coordination and are prohibited from re-identifying public
            passport records.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">6. Retention, Erasure & Data Subject Rights</h2>
          <p className="mt-2">
            Account and operational records follow documented pilot retention baselines (`[FINAL_RETENTION_SCHEDULE_PENDING]`).
            Users may update profile details in `/app/settings`, request access or correction via{' '}
            `/contact` (target 14–30 calendar days for DSAR access; 7 days for corrections), or
            trigger account deletion in `/app/settings` (immediate rules lock plus 30-day manual
            erasure SLA on Spark). Counsel sign-off governs anonymized retention of append-only
            custody/audit digests.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">7. Security, Breaches & Grievance Pathways</h2>
          <p className="mt-2">
            Tenant isolation and role enforcement run inside Firebase Security Rules. Confirmed or
            suspected personal data breaches undergo immediate containment and evaluation for 72-hour
            notification to the Nigeria Data Protection Commission (NDPC) under NDPA Section 40. Data
            subjects may submit complaints via `/contact`, via Standard Notice to Address Grievances
            (SNAG) to <code>[DPO_NAME_AND_EMAIL_PENDING]</code>, or directly to the NDPC.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">8. Children &amp; Vulnerable Users (Pending Counsel Confirmation)</h2>
          <p className="mt-2">
            REBIRTH OS accounts and pilot asset-registration workflows are intended for adults and
            authorised institutional personnel (minimum age <code>[MINIMUM_AGE_THRESHOLD_PENDING — 18]</code>).
            If inadvertent minor data is identified, contact <code>[DPO_NAME_AND_EMAIL_PENDING]</code>{' '}
            for immediate suspension and guardian/counsel-guided removal under NDPA Section 31.
          </p>
        </Card>
      </div>
    </PublicLayout>
  );
}

export function TermsOfServicePage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Legal · DRAFT — NOT LEGALLY APPROVED"
        title="Terms of Service (Draft for Counsel Review)"
        description="Policy Version: 2026-12-12-draft-v1 · DRAFT — NOT LEGALLY APPROVED — EXTERNAL COUNSEL REVIEW REQUIRED."
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-600 sm:px-6">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-950">
          DRAFT — NOT LEGALLY APPROVED — EXTERNAL COUNSEL REVIEW REQUIRED. Do not treat this draft
          as binding legal advice prior to external counsel review and formal pilot rollout.
        </div>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">1. Platform Role & Non-Certification</h2>
          <p className="mt-2">
            Byzantine Nexus NG operates REBIRTH OS (Version <code>2026-12-12-draft-v1</code>) as a
            digital circular-economy coordination and traceability platform. REBIRTH OS is not a
            government regulator, environmental licensing authority, waste transporter, or buyer of
            last resort, and makes no guarantee of recovery value or buyer availability.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">2. User Account & Authority Representations</h2>
          <p className="mt-2">
            Users must supply accurate registration details, safeguard credentials, and represent
            that they hold lawful ownership or institutional authority before registering assets or
            issuing Digital Rebirth Passports. Organisations remain responsible for institutional
            data sanitisation (storage wiping) prior to equipment handover.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">3. Hazardous EEE & Prohibited Conduct</h2>
          <p className="mt-2">
            Users must truthfully declare swollen batteries, damaged CRTs, leaking cells, or
            hazardous faults. Listing <code>HAZARDOUS_DAMAGED</code> items on the public
            marketplace, entering residential street addresses or personal contact PII into public
            passport titles/locations, fabricating custody evidence, or circumventing safety reviews
            are strictly prohibited.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">4. Recovery Partner Obligations</h2>
          <p className="mt-2">
            Recovery partners must operate strictly within their verified activity scope, hold
            unexpired federal NESREA and relevant state permits (e.g., JISEPA) where handling WEEE
            or hazardous streams, capture honest calibrated weights, and execute written partner
            agreements prior to active pilot intake.
          </p>

          <h2 className="mt-5 text-base font-semibold text-slate-900">5. Disputes, Suspension & Governing Law Placeholder</h2>
          <p className="mt-2">
            REBIRTH OS administrators may suspend accounts, listings, or partner verifications to
            investigate safety incidents, fraudulent evidence, or unresolved disputes. Users may
            close accounts or withdraw subject to documented handover obligations. Governing law and
            dispute forum: Federal Republic of Nigeria (<code>[SPECIFIC_COURT_VENUE_PENDING]</code>).
          </p>
        </Card>
      </div>
    </PublicLayout>
  );
}
