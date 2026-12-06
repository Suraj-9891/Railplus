import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Plus, Trash2, Users, Route, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../../services/api';
import { setSearchParams } from '../../store/searchSlice';
import { getTomorrowIso } from '../../utils/formatters';
import { EmptyState } from '../../components/ui/EmptyState';

export function PassengersPage() {
  const [passengers, setPassengers] = useState([]);
  const [form, setForm] = useState({
    fullName: '',
    age: 30,
    gender: 'M',
    berthPreference: 'LB',
    idType: 'AADHAAR_LAST4',
    idNumber: '',
  });
  const [saving, setSaving] = useState(false);

  const load = () => {
    api
      .get('/users/passengers')
      .then((res) => setPassengers(res.data.data.passengers || []))
      .catch((err) => toast.error(extractApiError(err, 'Unable to load passengers')));
  };
  useEffect(load, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/users/passengers', form);
      toast.success('Passenger saved to encrypted vault');
      setForm({ ...form, fullName: '', idNumber: '' });
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/users/passengers/${id}`);
      toast.success('Passenger deleted');
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete passenger'));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Saved Passengers</h1>

      <form onSubmit={handleAdd} className="glass-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <input
          required
          placeholder="Full Name"
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          className="input-field"
        />
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={125}
            required
            value={form.age}
            onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
            className="input-field w-24"
            placeholder="Age"
          />
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input-field">
            <option value="M">Male</option>
            <option value="F">Female</option>
            <option value="T">Transgender</option>
          </select>
        </div>
        <select
          value={form.berthPreference}
          onChange={(e) => setForm({ ...form, berthPreference: e.target.value })}
          className="input-field"
        >
          <option value="NO_PREFERENCE">No Preference</option>
          <option value="LB">Lower Berth</option>
          <option value="MB">Middle Berth</option>
          <option value="UB">Upper Berth</option>
          <option value="SL">Side Lower</option>
        </select>
        <select value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })} className="input-field">
          <option value="NONE">No ID Stored</option>
          <option value="AADHAAR_LAST4">Aadhaar Last 4</option>
          <option value="PAN">PAN</option>
          <option value="PASSPORT">Passport</option>
        </select>
        <input
          placeholder="ID Number (AES-256 Encrypted)"
          value={form.idNumber}
          onChange={(e) => setForm({ ...form, idNumber: e.target.value })}
          className="input-field"
        />
        <button type="submit" disabled={saving} className="btn-primary">
          <Plus className="h-4 w-4" /> Save Passenger
        </button>
      </form>

      {passengers.length === 0 ? (
        <EmptyState icon={Users} title="No saved passengers" description="Add frequent co-travelers for one-click Tatkal checkout." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {passengers.map((p) => (
            <div key={p._id} className="glass-card p-4 flex items-center justify-between">
              <div>
                <div className="font-bold">{p.fullName}</div>
                <div className="text-xs text-slate-500">
                  {p.age} yrs • {p.gender} • Berth: {p.berthPreference}
                  {p.idNumberMasked ? ` • ID: ${p.idNumberMasked}` : ''}
                </div>
              </div>
              <button type="button" onClick={() => handleDelete(p._id)} className="text-rose-500 hover:text-rose-600 p-2" aria-label="Delete passenger">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SavedRoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [form, setForm] = useState({
    label: '',
    fromCode: 'NDLS',
    fromName: 'New Delhi',
    toCode: 'BCT',
    toName: 'Mumbai Central',
    preferredClass: '3A',
    preferredQuota: 'TQ',
  });
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const load = () => {
    api
      .get('/users/saved-routes')
      .then((res) => setRoutes(res.data.data.routes || []))
      .catch((err) => toast.error(extractApiError(err, 'Unable to load saved routes')));
  };
  useEffect(load, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users/saved-routes', {
        label: form.label,
        fromStation: { code: form.fromCode, name: form.fromName },
        toStation: { code: form.toCode, name: form.toName },
        preferredClass: form.preferredClass,
        preferredQuota: form.preferredQuota,
      });
      toast.success('Route saved');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const launchRoute = (r) => {
    const date = getTomorrowIso();
    dispatch(
      setSearchParams({
        fromStation: r.fromStation,
        toStation: r.toStation,
        journeyDate: date,
        travelClass: r.preferredClass,
        quota: r.preferredQuota,
      })
    );
    navigate(
      `/trains?from=${r.fromStation.code}&to=${r.toStation.code}&date=${date}&class=${r.preferredClass}&quota=${r.preferredQuota}`
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Saved Routes</h1>
      <form onSubmit={handleSave} className="glass-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input
          placeholder="Label (e.g. Home)"
          value={form.label}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
          className="input-field"
        />
        <input
          placeholder="From Code"
          value={form.fromCode}
          onChange={(e) => setForm({ ...form, fromCode: e.target.value.toUpperCase(), fromName: e.target.value.toUpperCase() })}
          className="input-field uppercase"
          maxLength={5}
        />
        <input
          placeholder="To Code"
          value={form.toCode}
          onChange={(e) => setForm({ ...form, toCode: e.target.value.toUpperCase(), toName: e.target.value.toUpperCase() })}
          className="input-field uppercase"
          maxLength={5}
        />
        <button type="submit" className="btn-primary">
          <Plus className="h-4 w-4" /> Save Route
        </button>
      </form>

      {routes.length === 0 ? (
        <EmptyState icon={Route} title="No saved routes" description="Save frequent origin-destination pairs for quick Tatkal searches." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {routes.map((r) => (
            <div key={r._id} className="glass-card p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-cyanx-500">{r.label || 'Saved Route'}</div>
                <div className="font-bold">{r.fromStation.code} → {r.toStation.code}</div>
                <div className="text-xs text-slate-500">Class {r.preferredClass} • Quota {r.preferredQuota}</div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => launchRoute(r)} className="btn-primary py-1.5 px-3 text-xs">
                  Search <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.delete(`/users/saved-routes/${r._id}`);
                      toast.success('Saved route deleted');
                      load();
                    } catch (err) {
                      toast.error(extractApiError(err, 'Failed to delete route'));
                    }
                  }}
                  aria-label="Delete saved route"
                  className="text-rose-500 p-2"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
