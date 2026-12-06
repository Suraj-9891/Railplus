import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { MotionConfig } from 'framer-motion';
import { PWAProvider } from './context/PWAContext';
import { InstallGuideModal } from './components/pwa/InstallGuideModal';
import { FloatingActionWidgets } from './components/FloatingActionWidgets';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { fetchCurrentUser } from './store/authSlice';
import { fetchNotifications } from './store/notificationSlice';
import { setPublicConfig } from './store/uiSlice';
import { api } from './services/api';
import { useSocket } from './hooks/useSocket';

import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

import { HomePage } from './pages/public/HomePage';
import { TrainSearchPage } from './pages/public/TrainSearchPage';
import { TrainDetailsPage } from './pages/public/TrainDetailsPage';
import { FareInfoPage } from './pages/public/FareInfoPage';
import { PnrStatusPage } from './pages/public/PnrStatusPage';
import { AboutPage, HowItWorksPage, FaqPage, LegalPage } from './pages/public/InfoPages';
import { ContactPage } from './pages/public/ContactPage';
import {
  LoginPage,
  RegisterPage,
  VerifyOtpPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from './pages/auth/AuthPages';

const BookingFlowPage = lazy(() =>
  import('./pages/booking/BookingFlowPage').then((m) => ({ default: m.BookingFlowPage }))
);
const DashboardOverviewPage = lazy(() =>
  import('./pages/dashboard/DashboardOverviewPage').then((m) => ({ default: m.DashboardOverviewPage }))
);
const MyBookingsPage = lazy(() =>
  import('./pages/dashboard/BookingsPages').then((m) => ({ default: m.MyBookingsPage }))
);
const BookingDetailsPage = lazy(() =>
  import('./pages/dashboard/BookingsPages').then((m) => ({ default: m.BookingDetailsPage }))
);
const PassengersPage = lazy(() =>
  import('./pages/dashboard/SavedDataPages').then((m) => ({ default: m.PassengersPage }))
);
const SavedRoutesPage = lazy(() =>
  import('./pages/dashboard/SavedDataPages').then((m) => ({ default: m.SavedRoutesPage }))
);
const PaymentsHistoryPage = lazy(() =>
  import('./pages/dashboard/FinanceAndAlertsPages').then((m) => ({ default: m.PaymentsHistoryPage }))
);
const RefundsPage = lazy(() =>
  import('./pages/dashboard/FinanceAndAlertsPages').then((m) => ({ default: m.RefundsPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/dashboard/FinanceAndAlertsPages').then((m) => ({ default: m.NotificationsPage }))
);
const ProfileSettingsPage = lazy(() =>
  import('./pages/dashboard/ProfileAndSupportPages').then((m) => ({ default: m.ProfileSettingsPage }))
);
const SupportTicketsPage = lazy(() =>
  import('./pages/dashboard/ProfileAndSupportPages').then((m) => ({ default: m.SupportTicketsPage }))
);

const AdminAnalyticsPage = lazy(() =>
  import('./pages/admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage }))
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminBookingsPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminBookingsPage }))
);
const AdminPaymentsPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminPaymentsPage }))
);
const AdminApiHealthPage = lazy(() =>
  import('./pages/admin/AdminPlatformPages').then((m) => ({ default: m.AdminApiHealthPage }))
);
const AdminSupportPage = lazy(() =>
  import('./pages/admin/AdminPlatformPages').then((m) => ({ default: m.AdminSupportPage }))
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminPlatformPages').then((m) => ({ default: m.AdminSettingsPage }))
);

function AppShell() {
  const dispatch = useDispatch();
  const theme = useSelector((s) => s.ui.theme);
  const user = useSelector((s) => s.auth.user);

  useSocket();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    dispatch(fetchCurrentUser());
    api
      .get('/settings/public')
      .then((res) => dispatch(setPublicConfig(res.data.data)))
      .catch(() => dispatch(setPublicConfig({ railkitConfigured: true })));
  }, [dispatch]);

  useEffect(() => {
    if (user) dispatch(fetchNotifications());
  }, [user, dispatch]);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-cyanx-500 border-t-transparent" />
        </div>
      }
    >
      <Toaster position="top-right" />
      <ErrorBoundary>
        <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/trains" element={<TrainSearchPage />} />
          <Route path="/trains/:trainNumber" element={<TrainDetailsPage />} />
          <Route path="/fare-info" element={<FareInfoPage />} />
          <Route path="/pnr-status" element={<PnrStatusPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route
            path="/terms"
            element={
              <LegalPage
                title="Terms & Conditions"
                sections={[
                  {
                    heading: 'Authorized Booking Assistance',
                    body: 'RailPulse acts solely as a booking assistance platform. All ticket allotments are subject to official Indian Railways availability and Tatkal rules.',
                  },
                  {
                    heading: 'No Guarantee Policy',
                    body: 'RailPulse does not promise or guarantee confirmed Tatkal tickets and strictly prohibits unauthorized automation or CAPTCHA bypass.',
                  },
                ]}
              />
            }
          />
          <Route
            path="/privacy"
            element={
              <LegalPage
                title="Privacy Policy"
                sections={[
                  {
                    heading: 'Data Encryption & Masking',
                    body: 'Passenger government ID numbers are encrypted at rest using AES-256-GCM and masked across all user interfaces.',
                  },
                  {
                    heading: 'Payment Security',
                    body: 'Card/UPI credentials are never stored by RailPulse. All payments are processed securely via Razorpay with backend HMAC verification.',
                  },
                ]}
              />
            }
          />
          <Route
            path="/refund-policy"
            element={
              <LegalPage
                title="Cancellation & Refund Policy"
                sections={[
                  {
                    heading: 'Confirmed Tatkal Tickets',
                    body: 'Per Indian Railways policy, no refund is granted on voluntary cancellation of confirmed Tatkal tickets.',
                  },
                  {
                    heading: 'Failed Bookings & Waitlisted Tickets',
                    body: 'If payment succeeds and ticket booking fails, 100% of the paid amount is automatically refunded via Razorpay.',
                  },
                ]}
              />
            }
          />

          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<LoginPage isAdminPortal />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-otp" element={<VerifyOtpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route
            path="/book"
            element={
              <ProtectedRoute>
                <BookingFlowPage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* User Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardOverviewPage />} />
          <Route path="bookings" element={<MyBookingsPage view="all" title="My Bookings" />} />
          <Route path="upcoming" element={<MyBookingsPage view="upcoming" title="Upcoming Journeys" />} />
          <Route path="history" element={<MyBookingsPage view="history" title="Booking History" />} />
          <Route path="bookings/:id" element={<BookingDetailsPage />} />
          <Route path="pnr" element={<PnrStatusPage />} />
          <Route path="passengers" element={<PassengersPage />} />
          <Route path="routes" element={<SavedRoutesPage />} />
          <Route path="payments" element={<PaymentsHistoryPage />} />
          <Route path="refunds" element={<RefundsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfileSettingsPage />} />
          <Route path="support" element={<SupportTicketsPage />} />
        </Route>

        {/* Admin Dashboard */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin', 'support_agent']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminAnalyticsPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="api-health" element={<AdminApiHealthPage />} />
          <Route path="support" element={<AdminSupportPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </ErrorBoundary>
    </Suspense>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PWAProvider>
          <AppShell />
          <FloatingActionWidgets />
          <InstallGuideModal />
        </PWAProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
