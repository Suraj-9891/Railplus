import { Link } from 'react-router-dom';
import {
  TrainFront,
  ShieldCheck,
  Lock,
  Radio,
  ArrowUpRight,
  Mail,
  Headphones,
  Phone,
} from 'lucide-react';
import {
  FaFacebookF,
  FaInstagram,
  FaXTwitter,
  FaLinkedinIn,
  FaYoutube,
  FaGithub,
  FaWhatsapp,
} from 'react-icons/fa6';
import { getWhatsAppSupport } from '../utils/whatsapp';

export function Footer() {
  const { display: whatsappDisplay, telHref, waUrl } = getWhatsAppSupport();
  const socialLinks = [
    {
      name: 'Facebook',
      href: import.meta.env.VITE_SOCIAL_FACEBOOK || 'https://facebook.com',
      icon: FaFacebookF,
      hoverClass: 'hover:border-blue-500/60 hover:bg-blue-600/20 hover:text-blue-400',
    },
    {
      name: 'Instagram',
      href:
        import.meta.env.VITE_SOCIAL_INSTAGRAM ||
        'https://www.instagram.com/surajstm_01?exln=NHQxeWxqNmc3cjVj',
      icon: FaInstagram,
      hoverClass: 'hover:border-pink-500/60 hover:bg-pink-600/20 hover:text-pink-400',
    },
    {
      name: 'X (Twitter)',
      href: import.meta.env.VITE_SOCIAL_TWITTER || 'https://x.com',
      icon: FaXTwitter,
      hoverClass: 'hover:border-cyanx-400/60 hover:bg-cyanx-500/20 hover:text-cyanx-300',
    },
    {
      name: 'LinkedIn',
      href:
        import.meta.env.VITE_SOCIAL_LINKEDIN ||
        'https://www.linkedin.com/in/suraj-kumar-905827293/',
      icon: FaLinkedinIn,
      hoverClass: 'hover:border-sky-500/60 hover:bg-sky-600/20 hover:text-sky-400',
    },
    {
      name: 'GitHub',
      href: import.meta.env.VITE_SOCIAL_GITHUB || 'https://github.com/Suraj-9891',
      icon: FaGithub,
      hoverClass: 'hover:border-slate-400/60 hover:bg-slate-600/25 hover:text-white',
    },
    {
      name: 'YouTube',
      href: import.meta.env.VITE_SOCIAL_YOUTUBE || 'https://youtube.com',
      icon: FaYoutube,
      hoverClass: 'hover:border-rose-500/60 hover:bg-rose-600/20 hover:text-rose-400',
    },
  ];

  return (
    <footer className="relative overflow-hidden border-t border-slate-800/80 bg-gradient-to-b from-navy-950 via-navy-950 to-[#030712] text-slate-300 pb-24 md:pb-6">
      {/* Subtle top cyan glow line */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyanx-500/60 to-transparent" />

      <div className="mx-auto max-w-7xl px-4 pt-10 pb-6 sm:px-6 lg:px-8 space-y-10">
        {/* Top Quick-Assistance Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-slate-800/90 bg-navy-900/70 p-4 sm:p-5 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-royal-600 to-cyanx-500 text-white shadow-md">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-white">
                Need Instant Tatkal or PNR Assistance?
              </h3>
              <p className="text-xs text-slate-400">
                Track live train schedules, check PNR upgrades, or open a tracked support ticket anytime.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <Link to="/trains" className="btn-primary min-h-[38px] py-2 px-4 text-xs flex-1 sm:flex-initial">
              Search Trains
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-navy-800/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyanx-500/50 hover:text-white transition flex-1 sm:flex-initial"
            >
              Contact Desk <ArrowUpRight className="h-3.5 w-3.5 text-cyanx-400" />
            </Link>
          </div>
        </div>

        {/* Main 4-Column Footer Grid */}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-royal-600 to-cyanx-500 text-white shadow">
                <TrainFront className="h-4.5 w-4.5" />
              </div>
              <div>
                <span className="font-display text-lg font-extrabold tracking-tight">
                  Rail<span className="text-cyanx-400">Pulse</span>
                </span>
                <span className="ml-1.5 rounded bg-cyanx-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyanx-300">
                  Tatkal
                </span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-400">
              Next-generation Tatkal booking assistance powered by live RailKit railway intelligence and backend-verified Razorpay escrow. Strictly compliant with Indian Railways policies.
            </p>

            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-navy-900 px-2.5 py-1 text-[11px] text-cyanx-300">
                <ShieldCheck className="h-3.5 w-3.5" /> Razorpay Verified
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-navy-900 px-2.5 py-1 text-[11px] text-emerald-300">
                <Lock className="h-3.5 w-3.5" /> AES-256 PII Vault
              </span>
            </div>

            {/* Social Media Buttons */}
            <div className="pt-1">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Connect With Us
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {socialLinks.map((social) => (
                  <a
                    key={social.name}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Follow RailPulse on ${social.name}`}
                    title={social.name}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-navy-900/90 text-slate-300 transition-all hover:-translate-y-0.5 ${social.hoverClass}`}
                  >
                    <social.icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h4 className="mb-3.5 text-xs font-bold uppercase tracking-wider text-white">
              Railway Tools
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link to="/trains" className="hover:text-cyanx-400 transition-colors">
                  Train Search &amp; Seats
                </Link>
              </li>
              <li>
                <Link to="/pnr-status" className="hover:text-cyanx-400 transition-colors">
                  Live PNR Tracker
                </Link>
              </li>
              <li>
                <Link to="/fare-info" className="hover:text-cyanx-400 transition-colors">
                  Tatkal Rules &amp; Fares
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-cyanx-400 transition-colors">
                  How Guided Tatkal Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3.5 text-xs font-bold uppercase tracking-wider text-white">
              Support &amp; Portal
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link to="/about" className="hover:text-cyanx-400 transition-colors">
                  About RailPulse
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-cyanx-400 transition-colors">
                  Help &amp; FAQ
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cyanx-400 transition-colors">
                  Contact Support
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-cyanx-400 transition-colors">
                  Admin Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3.5 text-xs font-bold uppercase tracking-wider text-white">
              Legal &amp; Compliance
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link to="/terms" className="hover:text-cyanx-400 transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-cyanx-400 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/refund-policy" className="hover:text-cyanx-400 transition-colors">
                  Cancellation &amp; Refund Policy
                </Link>
              </li>
            </ul>

            <div className="mt-5 space-y-2 rounded-xl border border-slate-800/80 bg-navy-900/60 p-3 text-xs">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                <Radio className="h-3.5 w-3.5 animate-pulse" /> 99.9% Telemetry Uptime
              </div>
              <Link
                to="/contact"
                className="flex items-center gap-1.5 text-slate-400 hover:text-cyanx-300 transition-colors"
              >
                <Mail className="h-3.5 w-3.5 text-cyanx-400" /> Support Desk Available 24/7
              </Link>
              <a
                href={telHref}
                className="flex items-center gap-1.5 text-slate-300 hover:text-cyanx-300 transition-colors font-mono"
              >
                <Phone className="h-3.5 w-3.5 text-emerald-400" /> {whatsappDisplay}
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 font-semibold text-[#25D366] hover:text-emerald-300 transition-colors"
              >
                <FaWhatsapp className="h-3.5 w-3.5 shrink-0" /> WhatsApp Support ({whatsappDisplay})
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} RailPulse Tatkal Platform. Independent Railway Assistance Service.</p>
          <p className="font-semibold text-cyanx-400">Made By Mr. Suraj Kumar</p>
          <p>Not affiliated with IRCTC or CRIS. Never guarantees Tatkal confirmation.</p>
        </div>
      </div>
    </footer>
  );
}
