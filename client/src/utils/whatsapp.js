const DEFAULT_WHATSAPP = '919876543210';

/**
 * Normalizes and builds generic WhatsApp Support links for RailPulse.
 */
export const getWhatsAppSupport = () => {
  const rawInput = (import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/\D/g, '');
  const cleanDigits = rawInput || DEFAULT_WHATSAPP;
  const digits = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
  const display =
    digits.startsWith('91') && digits.length === 12 ? `+91 ${digits.slice(2)}` : `+${digits}`;
  const message = encodeURIComponent(
    import.meta.env.VITE_WHATSAPP_MESSAGE ||
      'Hello RailPulse Support, I need assistance with railway Tatkal booking.'
  );

  return {
    digits,
    display,
    telHref: `tel:+${digits}`,
    waUrl: `https://wa.me/${digits}?text=${message}`,
  };
};
