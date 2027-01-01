import { CURRENT_PRIVACY_VERSION, CURRENT_TERMS_VERSION } from '@/config/policies';
import { REGISTRATION_PAUSED } from '@/config/registration';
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
                  {REGISTRATION_PAUSED ? 'Registration status' : 'Register a Resource'}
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
                {REGISTRATION_PAUSED ? 'Account access' : 'Sign up to list or enquire'}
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
              {REGISTRATION_PAUSED ? 'Registration status' : 'Apply as a Partner'}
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

// These review drafts share their identifiers with the registration form.
export function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Legal"
        title="Privacy Policy"
        description={`Draft for review · ${CURRENT_PRIVACY_VERSION} · External legal review pending.`}
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-600 sm:px-6">
        <Card>
          <h2 className="text-base font-semibold text-slate-900">1. Data We Collect</h2>
          <p className="mt-2">
            We collect account identity details (name, email, country, locale), organisation
            membership records, and structured resource/custody metadata necessary to operate
            REBIRTH OS. We use Firebase Authentication for sign-in and Cloud Firestore to
            store profiles, policy acceptance records and activity logs.
          </p>
          <h2 className="mt-5 text-base font-semibold text-slate-900">2. Public Passports</h2>
          <p className="mt-2">
            Anyone with a public passport link can see selected asset details and custody
            events. Automated checks can miss personal details in free text. Keep names,
            contact details and precise addresses out of public fields.
          </p>
          <h2 className="mt-5 text-base font-semibold text-slate-900">3. Account Deletion</h2>
          <p className="mt-2">
            You can request deletion in Account Settings. A request restricts workspace access
            while it awaits manual review. It does not immediately erase your account or
            anonymise records. The deletion log includes your account ID. Earlier requests may
            also contain the reason entered at the time.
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
        eyebrow="Legal"
        title="Terms of Service"
        description={`Draft for review · ${CURRENT_TERMS_VERSION} · External legal review pending.`}
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-600 sm:px-6">
        <Card>
          <h2 className="text-base font-semibold text-slate-900">1. Coordination Role</h2>
          <p className="mt-2">
            Byzantine Nexus NG operates REBIRTH OS as a digital coordination platform. REBIRTH OS
            does not guarantee recovery value, buyer availability, or third-party service outcomes.
            Creating an account does not approve an organisation or recovery partner, or give
            permission to deliver equipment to a pilot site.
          </p>
          <h2 className="mt-5 text-base font-semibold text-slate-900">2. Hazardous Equipment</h2>
          <p className="mt-2">
            Users must accurately disclose hazardous damage (e.g., swollen batteries, broken CRTs).
            Hazardous materials may only be transferred to appropriately authorised, licensed
            recovery partners.
          </p>
          <h2 className="mt-5 text-base font-semibold text-slate-900">3. Honest Reporting</h2>
          <p className="mt-2">
            Submitting false ownership declarations, fabricated recovery evidence, or unauthorized
            custody attestations may result in immediate account suspension.
          </p>
        </Card>
      </div>
    </PublicLayout>
  );
}
