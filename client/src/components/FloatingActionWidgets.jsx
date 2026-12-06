import { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';

export function FloatingActionWidgets() {
  const [showTop, setShowTop] = useState(false);
  const [atBottom, setAtBottom] = useState(false);

  const whatsappNumber = (import.meta.env.VITE_WHATSAPP_NUMBER || '919876543210').replace(/\D/g, '');
  const whatsappText = encodeURIComponent(
    import.meta.env.VITE_WHATSAPP_MESSAGE ||
      'Hello RailPulse Support, I need assistance with railway Tatkal booking.'
  );
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${whatsappText}`;

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      const docHeight = document.documentElement.scrollHeight || 0;
      const winHeight = window.innerHeight || 0;
      setShowTop(y > 180);
      setAtBottom(y + winHeight >= docHeight - 80);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToBottom = () => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    });
  };

  return (
    <div
      aria-label="Quick navigation and support controls"
      className="fixed right-3 sm:right-5 bottom-20 md:bottom-6 z-40 flex flex-col items-center gap-2.5"
    >
      {/* Scroll To Top */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Scroll to top"
        title="Scroll to top"
        className={`flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/90 bg-white/90 text-navy-900 shadow-lg backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-cyanx-500 hover:text-royal-600 dark:border-slate-700 dark:bg-navy-900/90 dark:text-slate-100 dark:hover:text-cyanx-400 ${
          showTop ? 'opacity-100 scale-100' : 'opacity-65 scale-95'
        }`}
      >
        <ArrowUp className="h-4 w-4" />
      </button>

      {/* Scroll To Down / Bottom */}
      <button
        type="button"
        onClick={scrollToBottom}
        aria-label="Scroll to bottom"
        title="Scroll down"
        className={`flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/90 bg-white/90 text-navy-900 shadow-lg backdrop-blur-xl transition-all hover:translate-y-0.5 hover:border-cyanx-500 hover:text-royal-600 dark:border-slate-700 dark:bg-navy-900/90 dark:text-slate-100 dark:hover:text-cyanx-400 ${
          atBottom ? 'opacity-50' : 'opacity-100'
        }`}
      >
        <ArrowDown className="h-4 w-4" />
      </button>

      {/* Side Floating WhatsApp Support Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        title="Chat with RailPulse Support on WhatsApp"
        className="group relative flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-emerald-600/30 transition-transform hover:scale-110 active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-400"
      >
        <span className="pointer-events-none absolute inset-0 rounded-full bg-[#25D366]/40 animate-ping opacity-40" />
        <FaWhatsapp className="relative h-6 w-6" />
        <span className="pointer-events-none absolute right-14 hidden whitespace-nowrap rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-semibold text-white shadow-lg sm:group-hover:block">
          WhatsApp Support
        </span>
      </a>
    </div>
  );
}
