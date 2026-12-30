import { lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingState } from '@/components/ui/primitives';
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

// Lazy-loaded authenticated, passport, and administrative modules for fast mobile load
const OverviewPage = lazy(() =>
  import('@/features/app/OverviewPage').then((m) => ({ default: m.OverviewPage })),
);
const OrganisationPage = lazy(() =>
  import('@/features/app/OrganisationPage').then((m) => ({ default: m.OrganisationPage })),
);
const UserManagementPage = lazy(() =>
  import('@/features/app/UserManagementPage').then((m) => ({ default: m.UserManagementPage })),
);
const NotificationsPage = lazy(() =>
  import('@/features/app/NotificationsAndAuditPages').then((m) => ({
    default: m.NotificationsPage,
  })),
);
const AuditHistoryPage = lazy(() =>
  import('@/features/app/NotificationsAndAuditPages').then((m) => ({
    default: m.AuditHistoryPage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/features/app/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const ResourcesListPage = lazy(() =>
  import('@/features/resources/ResourcesListPage').then((m) => ({ default: m.ResourcesListPage })),
);
const RegisterResourcePage = lazy(() =>
  import('@/features/resources/RegisterResourcePage').then((m) => ({
    default: m.RegisterResourcePage,
  })),
);
const ResourceDetailPage = lazy(() =>
  import('@/features/resources/ResourceDetailPage').then((m) => ({
    default: m.ResourceDetailPage,
  })),
);
const PassportsListPage = lazy(() =>
  import('@/features/passports/PassportsListPage').then((m) => ({ default: m.PassportsListPage })),
);
const PassportDetailPage = lazy(() =>
  import('@/features/passports/PassportDetailPage').then((m) => ({
    default: m.PassportDetailPage,
  })),
);
const RecoveryTrackingPage = lazy(() =>
  import('@/features/passports/RecoveryTrackingPage').then((m) => ({
    default: m.RecoveryTrackingPage,
  })),
);
const PublicPassportPage = lazy(() =>
  import('@/features/passports/PublicPassportPage').then((m) => ({
    default: m.PublicPassportPage,
  })),
);
const AssessmentPage = lazy(() =>
  import('@/features/assessments/AssessmentPage').then((m) => ({ default: m.AssessmentPage })),
);
const MarketplacePage = lazy(() =>
  import('@/features/marketplace/MarketplacePage').then((m) => ({ default: m.MarketplacePage })),
);
const TransactionsPage = lazy(() =>
  import('@/features/marketplace/TransactionsPage').then((m) => ({ default: m.TransactionsPage })),
);
const PartnersPage = lazy(() =>
  import('@/features/partners/PartnersPage').then((m) => ({ default: m.PartnersPage })),
);
const ImpactAnalyticsPage = lazy(() =>
  import('@/features/impact/ImpactAnalyticsPage').then((m) => ({
    default: m.ImpactAnalyticsPage,
  })),
);
const AdminOverviewPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminOverviewPage })),
);
const AdminUsersPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage })),
);
const AdminOrganisationsPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminOrganisationsPage })),
);
const AdminPartnersPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminPartnersPage })),
);
const AdminPassportsPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminPassportsPage })),
);
const AdminMarketplaceModerationPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({
    default: m.AdminMarketplaceModerationPage,
  })),
);
const AdminAuditPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminAuditPage })),
);
const AdminTransactionsPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminTransactionsPage })),
);
const AdminImpactReviewPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminImpactReviewPage })),
);
const AdminSupportDisputesPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminSupportDisputesPage })),
);
const AdminInterviewsPage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminInterviewsPage })),
);
const AdminModulePage = lazy(() =>
  import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminModulePage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="mx-auto max-w-xl px-6 py-20">
      <LoadingState message="Loading module..." />
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Website (13 Surfaces + Public QR Passport) */}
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
              <Route path="/passport/:passportNumber" element={<PublicPassportPage />} />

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
              <Route path="/app/resources" element={<AuthGuard><ResourcesListPage /></AuthGuard>} />
              <Route path="/app/resources/new" element={<AuthGuard><RegisterResourcePage /></AuthGuard>} />
              <Route path="/app/resources/:resourceId" element={<AuthGuard><ResourceDetailPage /></AuthGuard>} />
              <Route path="/app/passports" element={<AuthGuard><PassportsListPage /></AuthGuard>} />
              <Route path="/app/passports/:passportId" element={<AuthGuard><PassportDetailPage /></AuthGuard>} />
              <Route path="/app/recovery" element={<AuthGuard><RecoveryTrackingPage /></AuthGuard>} />
              <Route path="/app/assessments" element={<AuthGuard><AssessmentPage /></AuthGuard>} />
              <Route path="/app/marketplace" element={<AuthGuard><MarketplacePage /></AuthGuard>} />
              <Route path="/app/transactions" element={<AuthGuard><TransactionsPage /></AuthGuard>} />
              <Route path="/app/partners" element={<AuthGuard><PartnersPage /></AuthGuard>} />
              <Route path="/app/impact" element={<AuthGuard><ImpactAnalyticsPage /></AuthGuard>} />

              {/* Administrative Application (/admin/*) */}
              <Route path="/admin" element={<AdminGuard><AdminOverviewPage /></AdminGuard>} />
              <Route path="/admin/users" element={<AdminGuard><AdminUsersPage /></AdminGuard>} />
              <Route path="/admin/organisations" element={<AdminGuard><AdminOrganisationsPage /></AdminGuard>} />
              <Route path="/admin/partners" element={<AdminGuard><AdminPartnersPage /></AdminGuard>} />
              <Route path="/admin/marketplace" element={<AdminGuard><AdminMarketplaceModerationPage /></AdminGuard>} />
              <Route path="/admin/passports" element={<AdminGuard><AdminPassportsPage /></AdminGuard>} />
              <Route path="/admin/impact" element={<AdminGuard><AdminImpactReviewPage /></AdminGuard>} />
              <Route path="/admin/support" element={<AdminGuard><AdminSupportDisputesPage /></AdminGuard>} />
              <Route path="/admin/interviews" element={<AdminGuard><AdminInterviewsPage /></AdminGuard>} />
              <Route path="/admin/audit" element={<AdminGuard><AdminAuditPage /></AdminGuard>} />
              <Route
                path="/admin/transactions"
                element={
                  <AdminGuard>
                    <AdminTransactionsPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/config"
                element={
                  <AdminGuard>
                    <AdminModulePage
                      title="Platform Configuration"
                      description="Manage EEE categories, international country configurations, and Pilot Free billing mode (SUPER_ADMIN only)."
                    />
                  </AdminGuard>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
