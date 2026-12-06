import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Shield, MonitorSmartphone, LogOut, Send, LifeBuoy } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../../services/api';
import { setUser, logoutUser } from '../../store/authSlice';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { PWASettingsCard } from '../../components/pwa/PWASettingsCard';
import { formatDateTimeDisplay } from '../../utils/formatters';

export function ProfileSettingsPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const [profile, setProfile] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    if (user) {
      setProfile({ name: user.name || '', phone: user.phone || '' });
    }
  }, [user]);

  const loadSessions = () => {
    api.get('/auth/sessions').then((res) => setSessions(res.data.data.sessions || [])).catch(() => {});
  };
  useEffect(loadSessions, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/users/profile', profile);
      dispatch(setUser(res.data.data.user));
      toast.success('Profile updated');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/change-password', passwords);
      toast.success('Password changed');
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const revokeSession = async (sid) => {
    try {
      await api.delete(`/auth/sessions/${sid}`);
      toast.success('Device signed out');
      loadSessions();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to sign out device'));
    }
  };

  const revokeAll = async () => {
    try {
      await api.delete('/auth/sessions');
      dispatch(logoutUser());
      toast.success('Signed out from all devices');
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to sign out all devices'));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Profile &amp; Security Settings</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveProfile} className="glass-card p-5 space-y-4">
          <h2 className="font-display font-bold">Personal Details</h2>
          <div>
            <label className="text-xs font-semibold text-slate-500">Full Name</label>
            <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Mobile Number</label>
            <input value={profile.phone} maxLength={10} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="input-field mt-1" />
          </div>
          <button type="submit" className="btn-primary">Save Changes</button>
        </form>

        <form onSubmit={handleChangePassword} className="glass-card p-5 space-y-4">
          <h2 className="flex items-center gap-2 font-display font-bold">
            <Shield className="h-4 w-4 text-cyanx-500" /> Change Password
          </h2>
          <input
            type="password"
            required
            placeholder="Current Password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            className="input-field"
          />
          <input
            type="password"
            required
            placeholder="New Strong Password"
            value={passwords.newPassword}
            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            className="input-field"
          />
          <button type="submit" className="btn-secondary">Update Password</button>
        </form>
      </div>

      {/* Session Management */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display font-bold">
            <MonitorSmartphone className="h-4 w-4 text-cyanx-500" /> Active Device Sessions
          </h2>
          <button type="button" onClick={revokeAll} className="text-xs font-semibold text-rose-600 hover:underline">
            Sign Out All Devices
          </button>
        </div>

        <div className="space-y-2">
          {sessions.map((s) => (
            <div key={s._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-xs">
              <div>
                <div className="font-semibold">
                  {s.deviceName} {s.isCurrent && <span className="text-emerald-600">(Current Device)</span>}
                </div>
                <div className="text-slate-500">IP: {s.ipAddress || 'Unknown'} • Last active: {formatDateTimeDisplay(s.lastUsedAt)}</div>
              </div>
              <button type="button" onClick={() => revokeSession(s._id)} className="btn-secondary py-1 px-2.5 text-xs">
                <LogOut className="h-3.5 w-3.5" /> Logout
              </button>
            </div>
          ))}
        </div>
      </div>

      <PWASettingsCard />
    </div>
  );
}

export function SupportTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState({ subject: '', category: 'BOOKING', priority: 'MEDIUM', message: '' });
  const [replyText, setReplyText] = useState({});

  const load = () => {
    api.get('/support/tickets').then((res) => setTickets(res.data.data.items || [])).catch(() => {});
  };
  useEffect(load, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/support/tickets', form);
      toast.success('Support ticket created');
      setForm({ subject: '', category: 'BOOKING', priority: 'MEDIUM', message: '' });
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const sendReply = async (id) => {
    const msg = replyText[id];
    if (!msg?.trim()) return;
    try {
      await api.post(`/support/tickets/${id}/reply`, { message: msg });
      setReplyText((prev) => ({ ...prev, [id]: '' }));
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to send reply'));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold flex items-center gap-2">
        <LifeBuoy className="h-6 w-6 text-cyanx-500" /> Help &amp; Support Tickets
      </h1>

      <form onSubmit={create} className="glass-card p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Ticket Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="input-field sm:col-span-2"
          />
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input-field">
            <option value="LOW">Low Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="HIGH">High Priority</option>
            <option value="URGENT">Urgent</option>
          </select>
        </div>
        <textarea
          required
          rows={3}
          placeholder="Describe your booking, PNR, or refund query..."
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className="input-field"
        />
        <button type="submit" className="btn-primary text-xs">
          <Send className="h-3.5 w-3.5" /> Open Support Ticket
        </button>
      </form>

      <div className="space-y-4">
        {tickets.map((t) => (
          <div key={t._id} className="glass-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-xs text-cyanx-500">{t.ticketNumber}</span>
                <h3 className="font-bold">{t.subject}</h3>
              </div>
              <StatusBadge status={t.status} />
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {t.messages.map((m, i) => (
                <div key={i} className="rounded-lg bg-slate-50 dark:bg-navy-800/70 p-2.5 text-xs">
                  <div className="font-semibold text-royal-600 dark:text-cyanx-400">
                    {m.senderName} ({m.senderRole})
                  </div>
                  <p className="mt-0.5 text-slate-700 dark:text-slate-200">{m.body}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                placeholder="Write a follow-up reply..."
                value={replyText[t._id] || ''}
                onChange={(e) => setReplyText({ ...replyText, [t._id]: e.target.value })}
                className="input-field text-xs"
              />
              <button type="button" onClick={() => sendReply(t._id)} className="btn-secondary text-xs shrink-0">
                Reply
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
