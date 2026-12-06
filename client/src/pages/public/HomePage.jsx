import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Zap,
  ShieldCheck,
  Radio,
  CreditCard,
  ArrowRight,
  Clock,
  CheckCircle2,
  SearchCheck,
  TrainFront,
  Lock,
  Sparkles,
} from 'lucide-react';
import { TrainSearchWidget } from '../../components/TrainSearchWidget';
import { TatkalCountdownBanner } from '../../components/TatkalCountdownBanner';
import {
  FadeInUp,
  StaggerContainer,
  StaggerItem,
  InteractiveCard,
} from '../../components/motion/MotionPrimitives';
import { POPULAR_ROUTES, getTomorrowIso } from '../../utils/formatters';
import { setSearchParams } from '../../store/searchSlice';

export function HomePage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const recentSearches = useSelector((s) => s.search.recentSearches);

  const handleQuickRoute = (route) => {
    const date = route.date || getTomorrowIso();
    dispatch(
      setSearchParams({
        fromStation: { code: route.from || route.fromCode, name: route.fromName },
        toStation: { code: route.to || route.toCode, name: route.toName },
        journeyDate: date,
        travelClass: route.travelClass || '3A',
        quota: route.quota || 'TQ',
      })
    );
    navigate(
      `/trains?from=${route.from || route.fromCode}&fromName=${encodeURIComponent(
        route.fromName
      )}&to=${route.to || route.toCode}&toName=${encodeURIComponent(
        route.toName
      )}&date=${date}&class=${route.travelClass || '3A'}&quota=${route.quota || 'TQ'}`
    );
  };

  const guidedSteps = [
    {
      step: '01',
      title: 'Live RailKit Search',
      desc: 'Compare direct express trains, running days, and Tatkal seat availability.',
    },
    {
      step: '02',
      title: 'IST Window Guard',
      desc: 'Automatic 10 AM AC & 11 AM Non-AC eligibility checks before checkout.',
    },
    {
      step: '03',
      title: 'Encrypted Manifest',
      desc: 'Load saved passengers in 1 tap with AES-256 protected ID fields.',
    },
    {
      step: '04',
      title: 'Verified Dispatch',
      desc: 'Razorpay HMAC-verified payment with instant auto-refund on failure.',
    },
  ];

  return (
    <div className="space-y-14 sm:space-y-18 pb-16">
      {/* Cinematic Railway Hero — Fully Responsive & Fitted Train Showcase */}
      <section className="relative overflow-hidden bg-navy-950 pb-20 sm:pb-24 md:min-h-[540px] md:pt-8 md:pb-28 lg:min-h-[580px] lg:pt-10 lg:pb-32 text-white">
        <div className="relative w-full aspect-[16/9] sm:aspect-[2/1] overflow-hidden md:aspect-auto md:absolute md:inset-0 md:h-full">
          <img
            src="/images/hero-train.jpg"
            alt="Modern Indian high-speed express passenger train on electrified tracks at twilight"
            loading="eager"
            decoding="async"
            className="pointer-events-none h-full w-full object-cover object-center md:object-[56%_42%] lg:object-[54%_44%] brightness-110 contrast-105 transition-transform duration-500"
          />
          {/* Seamless edge blend on mobile + calibrated directional scrim on tablet/desktop */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/15 to-navy-950/25 md:bg-gradient-to-r md:from-navy-950/88 md:via-navy-950/42 md:to-navy-950/10" />
          <div className="pointer-events-none hidden md:block md:absolute md:inset-0 bg-gradient-to-t from-navy-950/85 via-transparent to-navy-950/35" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-5 md:mt-0 space-y-5 sm:space-y-6 md:space-y-8">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <TatkalCountdownBanner />
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="lg:col-span-7 space-y-4 sm:space-y-5"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-cyanx-400/40 bg-navy-950/55 px-3.5 py-1 text-xs font-semibold text-cyanx-300 backdrop-blur-md">
                <Radio className="h-3.5 w-3.5 animate-pulse" /> Live RailKit Telemetry &amp; Guided Tatkal
              </span>

              <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-[54px] leading-[1.1] drop-shadow-md">
                Next-Gen Railway &amp;{' '}
                <span className="bg-gradient-to-r from-cyanx-300 via-cyanx-400 to-sky-200 bg-clip-text text-transparent">
                  Tatkal Booking Platform
                </span>
              </h1>

              <p className="max-w-xl text-sm sm:text-base lg:text-lg text-slate-100/95 leading-relaxed drop-shadow">
                Search live trains, verify Tatkal quota availability, prepare encrypted passenger manifests, and execute transparent Razorpay-backed bookings within official Indian Railways rules.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/trains" className="btn-primary shadow-lg shadow-cyanx-500/20">
                  <TrainFront className="h-4 w-4" /> Explore Live Trains
                </Link>
                <Link
                  to="/pnr-status"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/30 bg-navy-950/50 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20 transition"
                >
                  <SearchCheck className="h-4 w-4 text-cyanx-300" /> Track PNR Status
                </Link>
              </div>

              {/* Compact Trust Strip */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {[
                  { label: 'RailKit v6 Live', icon: Radio },
                  { label: 'AES-256 PII Vault', icon: Lock },
                  { label: 'Razorpay Verified', icon: ShieldCheck },
                  { label: 'Real-Time Alerts', icon: Sparkles },
                ].map((item) => (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-navy-950/55 px-3 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur-md"
                  >
                    <item.icon className="h-3 w-3 text-cyanx-300" />
                    {item.label}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Open Right Showcase Stage for Train Background */}
            <div className="hidden lg:flex lg:col-span-5 justify-end items-end pb-2">
              <div className="rounded-2xl border border-white/20 bg-navy-950/55 px-4 py-2.5 backdrop-blur-md text-xs text-slate-100 shadow-lg">
                <div className="flex items-center gap-2 font-semibold text-cyanx-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Indian Railways Live Network
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  10:00 AM AC • 11:00 AM Non-AC IST Tatkal Ready
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Floating Glass Search Dock */}
      <section className="relative z-20 -mt-14 sm:-mt-20 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <TrainSearchWidget dock />
        </motion.div>

        {recentSearches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs px-1">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Recent Searches:</span>
            {recentSearches.map((r, i) => (
              <button
                key={`${r.fromCode}-${r.toCode}-${i}`}
                type="button"
                onClick={() => handleQuickRoute(r)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-sm hover:border-cyanx-500 hover:text-royal-600 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200 transition"
              >
                {r.fromCode} → {r.toCode} ({r.quota})
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Popular Tatkal Corridors */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <FadeInUp className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="section-pill">Express Routes</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
              Popular Tatkal Corridors
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              One-tap live train &amp; Tatkal availability lookup across India&apos;s busiest rail corridors
            </p>
          </div>
          <Link
            to="/pnr-status"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 dark:text-cyanx-400 hover:underline"
          >
            <SearchCheck className="h-4 w-4" /> Check Live PNR Status <ArrowRight className="h-4 w-4" />
          </Link>
        </FadeInUp>

        <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR_ROUTES.map((route) => (
            <StaggerItem key={`${route.from}-${route.to}`}>
              <InteractiveCard
                as="button"
                type="button"
                onClick={() => handleQuickRoute(route)}
                className="glass-card w-full p-5 text-left hover:border-cyanx-500/60 hover:shadow-glow transition-all group"
              >
                <span className="inline-block rounded-full bg-royal-600/10 px-2.5 py-0.5 text-[11px] font-semibold text-royal-600 dark:bg-cyanx-500/15 dark:text-cyanx-300">
                  {route.tag}
                </span>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-lg font-bold text-navy-900 dark:text-white">
                      {route.from}
                    </div>
                    <div className="text-xs text-slate-500 truncate max-w-[95px]">{route.fromName}</div>
                  </div>
                  <div className="flex flex-1 items-center justify-center px-1">
                    <div className="h-px w-full bg-gradient-to-r from-royal-600/30 via-cyanx-500 to-royal-600/30 relative">
                      <ArrowRight className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white dark:bg-navy-900 p-0.5 text-cyanx-500" />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-lg font-bold text-navy-900 dark:text-white">
                      {route.to}
                    </div>
                    <div className="text-xs text-slate-500 truncate max-w-[95px]">{route.toName}</div>
                  </div>
                </div>
              </InteractiveCard>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </section>

      {/* Guided Tatkal Workflow Preview */}
      <section className="bg-slate-100/80 dark:bg-navy-900/40 border-y border-slate-200/70 dark:border-slate-800/80 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <FadeInUp className="text-center max-w-2xl mx-auto space-y-2">
            <span className="section-pill">Guided Workflow</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
              From Search to Confirmed Status in 4 Clear Stages
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Engineered for speed and clarity during high-traffic Tatkal windows.
            </p>
          </FadeInUp>

          <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {guidedSteps.map((item) => (
              <StaggerItem key={item.step}>
                <div className="glass-card h-full p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-cyanx-500">STEP {item.step}</span>
                    <span className="h-2 w-2 rounded-full bg-cyanx-500" />
                  </div>
                  <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* Core Platform Pillars */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <FadeInUp className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
            Built for Reliability, Security &amp; Transparency
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Zero fake data. Every train, fare breakdown, and PNR update is backed by verified server integrations.
          </p>
        </FadeInUp>

        <StaggerContainer className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Zap,
              title: 'Guided 10-Step Tatkal Flow',
              desc: 'Pre-save passengers, enforce official 10 AM AC / 11 AM Non-AC IST windows, and lock idempotent drafts.',
            },
            {
              icon: ShieldCheck,
              title: 'AES-256 Encrypted Vault',
              desc: 'Government ID details are encrypted at rest and masked everywhere across dashboards and receipts.',
            },
            {
              icon: CreditCard,
              title: 'Verified Razorpay Escrow',
              desc: 'Backend HMAC-SHA256 signature & webhook verification with automatic refunds if partner booking fails.',
            },
            {
              icon: Clock,
              title: 'Real-Time Socket.IO Alerts',
              desc: 'Instant browser and email alerts for PNR upgrades (WL → RAC → CNF), payments, and support replies.',
            },
          ].map((feat) => (
            <StaggerItem key={feat.title}>
              <InteractiveCard className="glass-card h-full p-6 space-y-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-royal-600 to-cyanx-500 text-white shadow-md shadow-royal-600/20">
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{feat.desc}</p>
              </InteractiveCard>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </section>

      {/* Compliance Callout */}
      <FadeInUp className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-navy-700 bg-gradient-to-r from-navy-950 via-navy-900 to-royal-700 p-6 sm:p-9 text-white shadow-2xl">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-cyanx-500/20 blur-2xl" />
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-cyanx-300 text-xs font-bold uppercase tracking-wider">
                <CheckCircle2 className="h-4 w-4" /> Transparent Pricing &amp; Rules
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold">
                Never Guarantees Tickets — Always Honest &amp; Authorized
              </h3>
              <p className="text-sm text-slate-200/85">
                Tatkal seat allotment depends strictly on live railway inventory at booking dispatch. Review exact platform service fees before paying.
              </p>
            </div>
            <Link to="/fare-info" className="btn-primary shrink-0">
              View Tatkal Rules &amp; Fees
            </Link>
          </div>
        </div>
      </FadeInUp>
    </div>
  );
}
