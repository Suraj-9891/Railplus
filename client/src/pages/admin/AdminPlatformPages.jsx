import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Activity, Send } from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDateTimeDisplay } from '../../utils/formatters';

export function AdminApiHealthPage() {
  const [health, setHealth] = useState(null);
  useEffect(() => {
    api.get('/admin/api-health').then((res) => setHealth(res.data.data)).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold flex items-center gap-2">
        <Activity className="h-6 w-6 text-cyanx-500" /> API Health &amp; RailKit Telemetry
      </h1>

      {health && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="glass-card p-5 space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">RailKit SDK</div>
              <div className="font-bold">
                Configured: {health.railkitCapabilities?.configured ? 'Yes (Live)' : 'Missing Key'}
              </div>
              <div className="text-xs text-slate-500">
                Supported: {health.railkitCapabilities?.supportedModules?.join(', ')}
              </div>
            </div>
            <div className="glass-card p-5 space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">Booking Provider Adapter</div>
              <div className="font-bold uppercase">{health.bookingProvider?.mode}</div>
              <div className="text-xs text-slate-500">{health.bookingProvider?.note}</div>
            </div>
          </div>

          <div className="glass-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Endpoint</th>
                  <th className="px-4 py-3">Calls (24h)</th>
                  <th className="px-4 py-3">Success Rate</th>
                  <th className="px-4 py-3">Cache Hits</th>
                  <th className="px-4 py-3">Avg Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(health.endpointStats || []).map((s, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 font-mono text-xs">{s.provider}</td>
                    <td className="px-4 py-3 font-semibold">{s.endpoint}</td>
                    <td className="px-4 py-3">{s.totalCalls}</td>
                    <td className="px-4 py-3 font-mono">{s.successRate}%</td>
                    <td className="px-4 py-3">{s.cacheHits}</td>
                    <td className="px-4 py-3 font-mono">{s.avgLatencyMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function AdminSupportPage() {
  const [tickets, setTickets] = useState([]);
  const [replyMap, setReplyMap] = useState({});

  const load = () => {
    api
      .get('/admin/support/tickets')
      .then((res) => setTickets(res.data.data.items || []))
      .catch((err) => toast.error(extractApiError(err, 'Unable to load support tickets')));
  };
  useEffect(load, []);

  const reply = async (id) => {
    const message = replyMap[id];
    if (!message?.trim()) return;
    try {
      await api.post(`/support/tickets/${id}/reply`, { message });
      toast.success('Reply dispatched to customer');
      setReplyMap((prev) => ({ ...prev, [id]: '' }));
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to send reply'));
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/admin/support/tickets/${id}`, { status });
      toast.success('Ticket status updated');
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update ticket status'));
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Customer Support Desk</h1>
      <div className="space-y-4">
        {tickets.map((t) => (
          <div key={t._id} className="glass-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-xs text-cyanx-500">{t.ticketNumber} • {t.priority}</span>
                <h3 className="font-bold">{t.subject}</h3>
                <div className="text-xs text-slate-500">{t.userId?.email || t.guestEmail}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={t.status} />
                <select
                  value={t.status}
                  onChange={(e) => handleStatusChange(t._id, e.target.value)}
                  className="input-field py-1 text-xs w-40"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="WAITING_ON_CUSTOMER">WAITING_ON_CUSTOMER</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 max-h-40 overflow-y-auto">
              {t.messages.map((m, idx) => (
                <div key={idx} className="rounded-lg bg-slate-50 dark:bg-navy-800/70 p-2.5 text-xs">
                  <strong>{m.senderName} ({m.senderRole}):</strong> {m.body}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                placeholder="Type official admin reply..."
                value={replyMap[t._id] || ''}
                onChange={(e) => setReplyMap({ ...replyMap, [t._id]: e.target.value })}
                className="input-field text-xs"
              />
              <button type="button" onClick={() => reply(t._id)} className="btn-primary text-xs shrink-0">
                Send Reply
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const [settings, setSettings] = useState(null);
  const [broadcast, setBroadcast] = useState({ title: '', message: '' });
  const [auditLogs, setAuditLogs] = useState([]);

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((res) => setSettings(res.data.data.settings))
      .catch((err) => toast.error(extractApiError(err, 'Unable to load platform settings')));
    api
      .get('/admin/audit-logs')
      .then((res) => setAuditLogs(res.data.data.items || []))
      .catch(() => {});
  }, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        platformServiceFeeFlat: settings.platformServiceFeeFlat,
        platformServiceFeePercent: settings.platformServiceFeePercent,
        maxTatkalPassengers: settings.maxTatkalPassengers,
        maintenanceMode: Boolean(settings.maintenanceMode),
        bannerAnnouncement: settings.bannerAnnouncement || '',
        allowNewRegistrations: settings.allowNewRegistrations !== false,
      };
      const res = await api.put('/admin/settings', payload);
      setSettings(res.data.data.settings);
      toast.success('Platform settings saved');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const sendBroadcast = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/admin/notifications/broadcast', broadcast);
      toast.success(`Notification sent to ${res.data.data.count} users`);
      setBroadcast({ title: '', message: '' });
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Service Fees, Settings &amp; Audit Logs</h1>

      {settings && (
        <form onSubmit={saveSettings} className="glass-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="text-xs font-semibold text-slate-500">Flat Service Fee (INR)</label>
            <input
              type="number"
              value={settings.platformServiceFeeFlat}
              onChange={(e) => setSettings({ ...settings, platformServiceFeeFlat: Number(e.target.value) })}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Service Fee (%)</label>
            <input
              type="number"
              step="0.1"
              value={settings.platformServiceFeePercent}
              onChange={(e) => setSettings({ ...settings, platformServiceFeePercent: Number(e.target.value) })}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Max Tatkal Passengers</label>
            <input
              type="number"
              min={1}
              max={6}
              value={settings.maxTatkalPassengers}
              onChange={(e) => setSettings({ ...settings, maxTatkalPassengers: Number(e.target.value) })}
              className="input-field mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-500">Platform Banner Announcement</label>
            <input
              maxLength={300}
              placeholder="Optional public banner text..."
              value={settings.bannerAnnouncement || ''}
              onChange={(e) => setSettings({ ...settings, bannerAnnouncement: e.target.value })}
              className="input-field mt-1"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer py-2">
            <input
              type="checkbox"
              checked={Boolean(settings.maintenanceMode)}
              onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
            />
            Maintenance Mode
          </label>
          <button type="submit" className="btn-primary">Save Settings</button>
        </form>
      )}

      <form onSubmit={sendBroadcast} className="glass-card p-5 space-y-3">
        <h2 className="font-display font-bold text-sm">Broadcast System Notification</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Alert Title"
            value={broadcast.title}
            onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="Announcement Message"
            value={broadcast.message}
            onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
            className="input-field sm:col-span-2"
          />
        </div>
        <button type="submit" className="btn-secondary text-xs">
          <Send className="h-3.5 w-3.5" /> Broadcast to All Users
        </button>
      </form>

      <div className="glass-card overflow-x-auto">
        <div className="px-4 py-3 font-display font-bold text-sm border-b border-slate-100 dark:border-slate-800">
          Security Audit Logs
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-navy-800 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Actor</th>
              <th className="px-4 py-2.5">Resource</th>
              <th className="px-4 py-2.5">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {auditLogs.map((log) => (
              <tr key={log._id}>
                <td className="px-4 py-2.5 font-mono font-bold">{log.action}</td>
                <td className="px-4 py-2.5">{log.actorId?.email || log.actorRole}</td>
                <td className="px-4 py-2.5">{log.resourceType} ({log.resourceId})</td>
                <td className="px-4 py-2.5 text-slate-500">{formatDateTimeDisplay(log.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
