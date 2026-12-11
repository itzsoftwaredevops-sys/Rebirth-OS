import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminModulePage } from '@/features/admin/AdminPages';
import { AuditHistoryPage, NotificationsPage } from '@/features/app/NotificationsAndAuditPages';
import { OrganisationPage } from '@/features/app/OrganisationPage';
import { ModulePlaceholderPage, OverviewPage } from '@/features/app/OverviewPage';
import { SettingsPage } from '@/features/app/SettingsPage';
import { UserManagementPage } from '@/features/app/UserManagementPage';
import { AuthProvider } from '@/features/auth/AuthContext';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  VerifyEmailPage,
} from '@/features/auth/AuthPages';
import { AdminGuard, AuthGuard } from '@/features/auth/RouteGuards';
import { ContactPage } from '@/features/public/ContactPage';
import {
  AboutPage,
  FaqPage,
  HomePage,
  HowItWorksPage,
  PartnerWithUsPage,
  PricingPage,
  PrivacyPolicyPage,
  PublicImpactPage,
  PublicMarketplacePage,
  SolutionsPage,
  TermsOfServicePage,
} from '@/features/public/PublicPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Website (13 Surfaces) */}
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/solutions" element={<SolutionsPage />} />
            <Route path="/marketplace" element={<PublicMarketplacePage />} />
            <Route path="/impact" element={<PublicImpactPage />} />
            <Route path="/partners" element={<PartnerWithUsPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsOfServicePage />} />

            {/* Authentication */}
            <Route path="/auth/login" element={<LoginPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />
            <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/auth/verify-email" element={<VerifyEmailPage />} />

            {/* Authenticated Application (/app/*) */}
            <Route path="/app" element={<AuthGuard><OverviewPage /></AuthGuard>} />
            <Route path="/app/organisation" element={<AuthGuard><OrganisationPage /></AuthGuard>} />
            <Route path="/app/users" element={<AuthGuard><UserManagementPage /></AuthGuard>} />
            <Route path="/app/notifications" element={<AuthGuard><NotificationsPage /></AuthGuard>} />
            <Route path="/app/audit" element={<AuthGuard><AuditHistoryPage /></AuthGuard>} />
            <Route path="/app/settings" element={<AuthGuard><SettingsPage /></AuthGuard>} />

            {/* Phase 5–7 Modules (Wired & Protected) */}
            <Route
              path="/app/resources"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="My Resources"
                    phase="Phase 5"
                    description="Paginated EEE resource inventory, lifecycle tracking, and quick passport generation."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/resources/new"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Register Resource"
                    phase="Phase 5"
                    description="Validated EEE registration capturing ownership declaration, condition, weight estimates, and consent."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/passports"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Digital Rebirth Passports"
                    phase="Phase 5"
                    description="Issue REB-COUNTRY-YEAR-UNIQUEID passports, render QR codes, and append SHA-256 chained custody events."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/assessments"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Resource Assessment"
                    phase="Phase 6"
                    description="Deterministic explainable assessment engine with safety warnings and human-review escalation."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/marketplace"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Circular Marketplace"
                    phase="Phase 6"
                    description="Create listings, manage seller offers, and submit structured buyer enquiries."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/transactions"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Orders & Transactions"
                    phase="Phase 6"
                    description="Track marketplace transactions from DRAFT through COMPLETED without collecting online card details during pilot."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/recovery"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Recovery Tracking"
                    phase="Phase 5"
                    description="Coordinate collection, processing, custody handovers, and verified recovery completion."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/partners"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Recovery Partners"
                    phase="Phase 6"
                    description="Verified partner directory and transparent capability/proximity matching scores."
                  />
                </AuthGuard>
              }
            />
            <Route
              path="/app/impact"
              element={
                <AuthGuard>
                  <ModulePlaceholderPage
                    title="Impact Analytics"
                    phase="Phase 7"
                    description="Evidence-backed waste diversion, recovered material mass, SDG 12 metrics, and CSV exports."
                  />
                </AuthGuard>
              }
            />

            {/* Administrative Application (/admin/*) */}
            <Route
              path="/admin"
              element={
                <AdminGuard>
                  <AdminModulePage
                    title="Platform Overview"
                    description="System-wide governance console for SUPER_ADMIN and PLATFORM_ADMIN operators."
                  />
                </AdminGuard>
              }
            />
            <Route
              path="/admin/*"
              element={
                <AdminGuard>
                  <AdminModulePage
                    title="Administrative Module"
                    description="Full user suspension, organisation verification, partner permit review, and passport verification controls expand across Phases 5–8."
                  />
                </AdminGuard>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
