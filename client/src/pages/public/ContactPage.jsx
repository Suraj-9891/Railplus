import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Send, LifeBuoy } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../../services/api';
import { PageTransition } from '../../components/motion/MotionPrimitives';
import { getWhatsAppSupport } from '../../utils/whatsapp';

export function ContactPage() {
  const { user } = useSelector((s) => s.auth);
  const [form, setForm] = useState({
    guestName: user?.name || '',
    guestEmail: user?.email || '',
    subject: '',
    category: 'GENERAL',
    priority: 'MEDIUM',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/support/tickets', form);
      setCreatedTicket(res.data.data.ticket);
      toast.success('Support ticket submitted!');
      setForm({ ...form, subject: '', message: '' });
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to submit support request'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <span className="section-pill">
            <LifeBuoy className="h-3.5 w-3.5" /> 24/7 Passenger Support
          </span>
          <h1 className="font-display text-3xl font-bold text-navy-900 dark:text-white">Contact Support</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Need help with a booking, PNR discrepancy, or refund? Create a tracked support ticket below.
          </p>
        </div>
        <a
          href={getWhatsAppSupport().waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/25 hover:bg-[#20bd5a] transition"
        >
          <FaWhatsapp className="h-4 w-4" />
          WhatsApp Support ({getWhatsAppSupport().display})
        </a>
      </div>

      {createdTicket && (
        <div className="glass-card border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-sm text-emerald-700 dark:text-emerald-300">
          Ticket <strong>{createdTicket.ticketNumber}</strong> created! Our team will respond via email and dashboard notifications.
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-card p-6 sm:p-7 space-y-4">
        {!user && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Your Name</label>
              <input
                required
                value={form.guestName}
                onChange={(e) => setForm({ ...form, guestName: e.target.value })}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Email Address</label>
              <input
                type="email"
                required
                value={form.guestEmail}
                onChange={(e) => setForm({ ...form, guestEmail: e.target.value })}
                className="input-field mt-1"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="input-field mt-1"
            >
              <option value="GENERAL">General Query</option>
              <option value="BOOKING">Booking Assistance</option>
              <option value="PAYMENT">Payment Issue</option>
              <option value="REFUND">Refund Status</option>
              <option value="PNR_DISCREPANCY">PNR Discrepancy</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="input-field mt-1"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent (Journey Today)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Subject</label>
          <input
            required
            minLength={4}
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="input-field mt-1"
            placeholder="Brief summary of your issue"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Message</label>
          <textarea
            required
            minLength={5}
            rows={4}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="input-field mt-1"
            placeholder="Include booking reference or PNR if applicable..."
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-primary">
          <Send className="h-4 w-4" />
          {submitting ? 'Submitting...' : 'Submit Ticket'}
        </button>
      </form>
    </PageTransition>
  );
}
