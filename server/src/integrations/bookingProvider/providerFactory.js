import { env } from '../../config/env.js';
import { AuthorizedPartnerAdapter } from './AuthorizedPartnerAdapter.js';
import { SandboxBookingAdapter } from './SandboxBookingAdapter.js';

let cachedAdapter = null;

export const getBookingProvider = () => {
  if (cachedAdapter) return cachedAdapter;
  cachedAdapter =
    env.bookingProviderMode === 'authorized_partner'
      ? new AuthorizedPartnerAdapter()
      : new SandboxBookingAdapter();
  return cachedAdapter;
};

export const resetBookingProvider = () => {
  cachedAdapter = null;
};
