import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/authSlice';
import searchReducer from '../store/searchSlice';
import notificationReducer from '../store/notificationSlice';
import uiReducer from '../store/uiSlice';
import { TrainSearchWidget } from '../components/TrainSearchWidget';
import { MobileBottomNav } from '../components/MobileBottomNav';
import { Footer } from '../components/Footer';
import { FloatingActionWidgets } from '../components/FloatingActionWidgets';
import { HomePage } from '../pages/public/HomePage';
import { PWABanners } from '../components/pwa/PWABanners';
import { PWASettingsCard } from '../components/pwa/PWASettingsCard';
import { InstallGuideModal } from '../components/pwa/InstallGuideModal';
import { PWAProvider } from '../context/PWAContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { LoginPage, RegisterPage } from '../pages/auth/AuthPages';
import { ProtectedRoute } from '../components/ProtectedRoute';
import * as firebaseSvc from '../services/firebase';

const makeStore = (preloadedState = {}) =>
  configureStore({
    reducer: {
      auth: authReducer,
      search: searchReducer,
      notifications: notificationReducer,
      ui: uiReducer,
    },
    preloadedState,
  });

const renderWithProviders = (ui, { route = '/', preloadedState = {} } = {}) => {
  const store = makeStore(preloadedState);
  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </Provider>
    ),
  };
};

describe('Frontend Core Components & Auth Guards', () => {
  it('renders TrainSearchWidget and swaps source and destination stations', () => {
    const { store } = renderWithProviders(<TrainSearchWidget />);
    expect(store.getState().search.fromStation.code).toBe('NDLS');
    expect(store.getState().search.toStation.code).toBe('BCT');

    const swapBtn = screen.getByRole('button', { name: /swap source and destination/i });
    fireEvent.click(swapBtn);

    expect(store.getState().search.fromStation.code).toBe('BCT');
    expect(store.getState().search.toStation.code).toBe('NDLS');
  });

  it('validates LoginPage form inputs before submission', async () => {
    renderWithProviders(<LoginPage />);
    const submitBtn = screen.getByRole('button', { name: /sign in/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/valid email required/i)).toBeInTheDocument();
    expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users via ProtectedRoute', () => {
    renderWithProviders(
      <Routes>
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <div>Private Dashboard</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login Screen</div>} />
      </Routes>,
      {
        route: '/dashboard',
        preloadedState: {
          auth: { user: null, initialized: true, loading: false, error: null },
        },
      }
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('renders StatusBadge properly for railway statuses', () => {
    render(<StatusBadge status="CONFIRMED" />);
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
  });

  it('shows Google Sign-In on customer login & register, and hides it on Admin Portal', () => {
    const spy = vi.spyOn(firebaseSvc, 'isFirebaseGoogleEnabled').mockReturnValue(true);

    const { unmount } = renderWithProviders(<LoginPage />);
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
    unmount();

    const reg = renderWithProviders(<RegisterPage />);
    expect(screen.getByRole('button', { name: /sign up with google/i })).toBeInTheDocument();
    reg.unmount();

    renderWithProviders(<LoginPage isAdminPortal />);
    expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument();

    spy.mockRestore();
  });

  it('renders HomePage hero train background and MobileBottomNav app tabs', () => {
    renderWithProviders(
      <>
        <HomePage />
        <MobileBottomNav />
      </>,
      {
        preloadedState: {
          auth: { user: { _id: 'u1', name: 'Aarav', role: 'customer' }, initialized: true },
        },
      }
    );

    const heroImg = screen.getByAltText(/modern indian high-speed express passenger train/i);
    expect(heroImg).toHaveAttribute('src', '/images/hero-train.jpg');
    expect(screen.getByRole('navigation', { name: /mobile app navigation/i })).toBeInTheDocument();
    expect(screen.getByText('Trips')).toBeInTheDocument();
    expect(screen.getByText('Account')).toBeInTheDocument();
  });

  it('renders PWASettingsCard and reacts to offline event in PWABanners', () => {
    renderWithProviders(
      <PWAProvider>
        <PWABanners />
        <PWASettingsCard />
      </PWAProvider>
    );

    expect(screen.getByText(/app installation & pwa controls/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /install app/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /check for updates/i })).toBeInTheDocument();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
  });

  it('renders Footer social media links and side WhatsApp + Scroll Top/Down controls', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    renderWithProviders(
      <>
        <Footer />
        <FloatingActionWidgets />
      </>
    );

    expect(screen.getByRole('link', { name: /follow railpulse on facebook/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /follow railpulse on instagram/i })).toHaveAttribute(
      'href',
      'https://instagram.com'
    );
    expect(screen.getByRole('link', { name: /follow railpulse on x \(twitter\)/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /follow railpulse on linkedin/i })).toHaveAttribute(
      'href',
      'https://linkedin.com'
    );
    expect(screen.getByRole('link', { name: /follow railpulse on youtube/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /follow railpulse on github/i })).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();

    const waLink = screen.getByRole('link', { name: /chat on whatsapp/i });
    expect(waLink.getAttribute('href')).toContain('https://wa.me/919876543210');

    fireEvent.click(screen.getByRole('button', { name: /scroll to top/i }));
    fireEvent.click(screen.getByRole('button', { name: /scroll to bottom/i }));
    expect(scrollSpy).toHaveBeenCalledTimes(2);

    scrollSpy.mockRestore();
  });

  it('consumes early beforeinstallprompt and opens OS-aware InstallGuideModal when fallback needed', async () => {
    const promptMock = vi.fn().mockResolvedValue(undefined);
    window.__railpulseDeferredInstallPrompt = {
      prompt: promptMock,
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    };

    const { unmount } = renderWithProviders(
      <PWAProvider>
        <PWASettingsCard />
      </PWAProvider>
    );

    expect(screen.getByText(/ready to install/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /install app/i }));
    expect(promptMock).toHaveBeenCalledTimes(1);
    unmount();

    window.__railpulseDeferredInstallPrompt = null;
    renderWithProviders(
      <PWAProvider>
        <PWASettingsCard />
        <InstallGuideModal />
      </PWAProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /install app/i }));
    expect(await screen.findByText(/install railpulse app/i)).toBeInTheDocument();
  });
});
