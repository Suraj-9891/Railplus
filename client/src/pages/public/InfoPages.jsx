import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { PageTransition } from '../../components/motion/MotionPrimitives';

export function AboutPage() {
  return (
    <PageTransition className="mx-auto max-w-4xl px-4 py-12 space-y-6">
      <span className="section-pill">About Platform</span>
      <h1 className="font-display text-3xl font-bold text-navy-900 dark:text-white">About RailPulse Tatkal</h1>
      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
        RailPulse is a next-generation railway travel assistance platform engineered on the MERN stack with RailKit railway telemetry, Redis caching, Socket.IO real-time updates, and Razorpay backend-verified payments.
      </p>
      <div className="glass-card p-6 sm:p-8 space-y-3">
        <h2 className="font-display text-lg font-bold">Our Ethical &amp; Security Commitment</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          We strictly adhere to Indian Railways policies. RailPulse never automates unauthorized IRCTC logins, never bypasses CAPTCHAs or queues, and never promises guaranteed Tatkal tickets. All bookings are dispatched solely through authorized provider adapters with transparent service charges.
        </p>
      </div>
    </PageTransition>
  );
}

export function HowItWorksPage() {
  const steps = [
    'Search direct trains via live RailKit station & schedule APIs.',
    'Check real-time class & Tatkal quota availability and official IST window eligibility.',
    'Load pre-saved, AES-256 encrypted passenger profiles in seconds.',
    'Review transparent ticket fare, GST, and platform service charges.',
    'Pay securely via Razorpay Checkout with backend HMAC signature verification.',
    'Dispatch booking to the authorized railway partner and track live PNR status.',
  ];
  return (
    <PageTransition className="mx-auto max-w-4xl px-4 py-12 space-y-8">
      <div className="space-y-2">
        <span className="section-pill">6-Step Assistance</span>
        <h1 className="font-display text-3xl font-bold text-navy-900 dark:text-white">How Guided Tatkal Works</h1>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {steps.map((text, idx) => (
          <div key={text} className="glass-card p-5 flex items-start gap-3.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-royal-600 to-cyanx-500 text-xs font-bold text-white shadow">
              {idx + 1}
            </span>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{text}</p>
          </div>
        ))}
      </div>
    </PageTransition>
  );
}

export function FaqPage() {
  const faqs = [
    {
      q: 'Does RailPulse guarantee confirmed Tatkal tickets?',
      a: 'No. No legitimate platform can guarantee Tatkal confirmation. Allotment depends strictly on live railway inventory at the moment the authorized booking request is processed.',
    },
    {
      q: 'When do Tatkal booking windows open?',
      a: 'AC classes (1A, 2A, 3A, 3E, CC, EC) open at 10:00 AM IST and Non-AC classes (SL, 2S) open at 11:00 AM IST, one day before the train departs its originating station.',
    },
    {
      q: 'What happens if my payment succeeds but the railway booking fails?',
      a: 'RailPulse automatically initiates a 100% refund back to your original payment method via Razorpay and sends instant email and in-app notifications.',
    },
    {
      q: 'How are passenger government IDs protected?',
      a: 'ID numbers are encrypted using AES-256-GCM before storage and masked across all dashboards and API responses.',
    },
  ];
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <PageTransition className="mx-auto max-w-4xl px-4 py-12 space-y-6">
      <div className="space-y-2">
        <span className="section-pill">Help Center</span>
        <h1 className="font-display text-3xl font-bold text-navy-900 dark:text-white">Frequently Asked Questions</h1>
      </div>
      <div className="space-y-3">
        {faqs.map((item, idx) => (
          <div key={item.q} className="glass-card overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === idx ? -1 : idx)}
              className="flex min-h-[54px] w-full items-center justify-between px-5 sm:px-6 py-4 text-left font-semibold text-navy-900 dark:text-white"
            >
              <span className="pr-4 text-sm sm:text-base">{item.q}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-cyanx-500 transition-transform ${openIdx === idx ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence initial={false}>
              {openIdx === idx && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-t border-slate-100 dark:border-slate-800"
                >
                  <div className="px-5 sm:px-6 py-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </PageTransition>
  );
}

export function LegalPage({ title, sections }) {
  return (
    <PageTransition className="mx-auto max-w-4xl px-4 py-12 space-y-6">
      <div className="flex items-center gap-2 text-cyanx-500 text-xs font-bold uppercase tracking-wider">
        <ShieldCheck className="h-4 w-4" /> Official Policy Document
      </div>
      <h1 className="font-display text-3xl font-bold text-navy-900 dark:text-white">{title}</h1>
      <div className="glass-card p-6 sm:p-8 space-y-6">
        {sections.map((s) => (
          <div key={s.heading} className="space-y-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900 dark:text-white">
              <CheckCircle2 className="h-4 w-4 text-cyanx-500" /> {s.heading}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>
    </PageTransition>
  );
}
