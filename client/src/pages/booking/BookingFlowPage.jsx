import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Plus,
  Trash2,
  CreditCard,
  ShieldAlert,
  Users,
  AlertTriangle,
  TrainFront,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { api, extractApiError } from '../../services/api';
import { formatINR, QUOTAS } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { PageTransition } from '../../components/motion/MotionPrimitives';

const emptyPassenger = () => ({
  fullName: '',
  age: 28,
  gender: 'M',
  berthPreference: 'NO_PREFERENCE',
  foodPreference: 'NONE',
  idType: 'NONE',
  idNumber: '',
});

export function BookingFlowPage() {
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const { selectedTrainForBooking, fromStation, toStation, journeyDate, travelClass, quota } =
    useSelector((s) => s.search);
  const { publicConfig } = useSelector((s) => s.ui);

  const train = selectedTrainForBooking?.train;
  const activeClass = selectedTrainForBooking?.travelClass || travelClass || '3A';
  const activeQuota = selectedTrainForBooking?.quota || quota || 'TQ';
  const activeDate = selectedTrainForBooking?.journeyDate || journeyDate;

  const [step, setStep] = useState(1);
  const [availData, setAvailData] = useState(selectedTrainForBooking?.availability || null);
  const [tatkalWindow, setTatkalWindow] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);

  const [savedPassengers, setSavedPassengers] = useState([]);
  const [passengers, setPassengers] = useState([emptyPassenger()]);
  const [contactDetails, setContactDetails] = useState({
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [allowPreDraft, setAllowPreDraft] = useState(true);
  const [draftBooking, setDraftBooking] = useState(null);
  const [finalResult, setFinalResult] = useState(null);
  const [processing, setProcessing] = useState(false);
  const draftIdempotencyRef = useRef('');
  const initialAvailRef = useRef(selectedTrainForBooking?.availability || null);

  useEffect(() => {
    draftIdempotencyRef.current = '';
  }, [train?.trainNumber, activeDate, activeClass, activeQuota]);

  useEffect(() => {
    api
      .get('/users/passengers')
      .then((res) => setSavedPassengers(res.data?.data?.passengers || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!train) return;
    setLoadingAvail(true);
    Promise.allSettled([
      api.get('/rail/tatkal-window', {
        params: { journeyDate: activeDate, travelClass: activeClass, quota: activeQuota },
      }),
      initialAvailRef.current
        ? Promise.resolve({ data: { data: initialAvailRef.current } })
        : api.get('/rail/availability', {
            params: {
              trainNo: train.trainNumber,
              from: train.fromStationCode || fromStation.code,
              to: train.toStationCode || toStation.code,
              date: activeDate,
              coach: activeClass,
              quota: activeQuota,
            },
          }),
    ])
      .then(([winRes, avRes]) => {
        if (winRes.status === 'fulfilled') setTatkalWindow(winRes.value.data.data);
        if (avRes.status === 'fulfilled') setAvailData(avRes.value.data.data);
      })
      .finally(() => setLoadingAvail(false));
  }, [train, activeDate, activeClass, activeQuota, fromStation.code, toStation.code]);

  if (!train) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <TrainFront className="mx-auto h-12 w-12 text-cyanx-500" />
        <h1 className="font-display text-2xl font-bold">Select a Train First</h1>
        <p className="text-sm text-slate-500">
          Search trains and select a class to launch the guided 10-step Tatkal booking workflow.
        </p>
        <Link to="/trains" className="btn-primary">
          Search Trains
        </Link>
      </div>
    );
  }

  const maxPax = activeQuota === 'TQ' || activeQuota === 'PT' ? publicConfig.maxTatkalPassengers || 4 : 6;
  const unitTicketFare = availData?.fare?.totalFare || 1500;

  const addSavedPassenger = (sp) => {
    if (passengers.length >= maxPax) {
      toast.error(`Maximum ${maxPax} passengers allowed for ${activeQuota} quota`);
      return;
    }
    const next = {
      fullName: sp.fullName,
      age: sp.age,
      gender: sp.gender,
      berthPreference: sp.berthPreference || 'NO_PREFERENCE',
      foodPreference: sp.foodPreference || 'NONE',
      idType: sp.idType || 'NONE',
      idNumber: '',
    };
    setPassengers((prev) =>
      prev.length === 1 && !prev[0].fullName ? [next] : [...prev, next]
    );
  };

  const handleCreateDraft = async () => {
    for (const p of passengers) {
      if (!p.fullName.trim() || p.fullName.trim().length < 2) {
        toast.error('Please enter valid full names for all passengers');
        return;
      }
      if (p.age < 1 || p.age > 125) {
        toast.error('Passenger age must be between 1 and 125');
        return;
      }
    }
    if (!/^[6-9]\d{9}$/.test(contactDetails.phone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number');
      return;
    }

    setProcessing(true);
    try {
      if (!draftIdempotencyRef.current) {
        draftIdempotencyRef.current = `draft-${user._id}-${train.trainNumber}-${activeDate}-${Date.now()}`;
      }
      const idempotencyKey = draftIdempotencyRef.current;
      const res = await api.post(
        '/bookings/draft',
        {
          trainNumber: train.trainNumber,
          trainName: train.trainName,
          fromStation: {
            code: train.fromStationCode || fromStation.code,
            name: train.fromStationName || fromStation.name,
          },
          toStation: {
            code: train.toStationCode || toStation.code,
            name: train.toStationName || toStation.name,
          },
          journeyDate: activeDate,
          departureTime: train.departureTime,
          arrivalTime: train.arrivalTime,
          travelDuration: train.travelTime,
          travelClass: activeClass,
          quota: activeQuota,
          passengers,
          contactDetails,
          availabilityText: availData?.availability?.[0]?.availabilityText || 'CHECKED',
          allowPreDraft,
          fallbackUnitFare: unitTicketFare,
        },
        { headers: { 'Idempotency-Key': idempotencyKey } }
      );
      setDraftBooking(res.data.data.booking);
      setStep(3);
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to lock booking draft'));
    } finally {
      setProcessing(false);
    }
  };

  const handlePaymentAndBook = async () => {
    if (!draftBooking) return;
    setProcessing(true);
    try {
      const orderRes = await api.post(
        '/payments/order',
        { bookingId: draftBooking._id },
        { headers: { 'Idempotency-Key': `order-${draftBooking._id}` } }
      );
      const { payment, razorpayKeyId, isSandboxOrder } = orderRes.data.data;

      if (isSandboxOrder || !window.Razorpay) {
        try {
          const confirm = await Swal.fire({
            title: 'Sandbox Checkout Simulation',
            html: `<p style="font-size:14px">Order <b>${payment.razorpayOrderId}</b> for <b>${formatINR(
              draftBooking.fareBreakdown.totalPayable
            )}</b>.<br/><br/>Razorpay live checkout is in sandbox QA mode. Simulate verified payment?</p>`,
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Simulate Verified Payment',
            cancelButtonText: 'Simulate Payment Failure',
          });

          if (confirm.isConfirmed) {
            const fakePaymentId = `pay_sbx_${Date.now()}`;
            const msgUint8 = new TextEncoder().encode(`${payment.razorpayOrderId}|${fakePaymentId}`);
            const keyUint8 = new TextEncoder().encode('sandbox_razorpay_secret');
            const cryptoKey = await window.crypto.subtle.importKey(
              'raw',
              keyUint8,
              { name: 'HMAC', hash: 'SHA-256' },
              false,
              ['sign']
            );
            const sigBuffer = await window.crypto.subtle.sign('HMAC', cryptoKey, msgUint8);
            const sigHex = Array.from(new Uint8Array(sigBuffer))
              .map((b) => b.toString(16).padStart(2, '0'))
              .join('');

            const verifyRes = await api.post('/payments/verify', {
              razorpayOrderId: payment.razorpayOrderId,
              razorpayPaymentId: fakePaymentId,
              razorpaySignature: sigHex,
            });
            setFinalResult(verifyRes.data.data);
            setStep(4);
            toast.success('Booking workflow completed!');
          } else {
            await api.post('/payments/fail', {
              razorpayOrderId: payment.razorpayOrderId,
              code: 'USER_CANCELLED',
              description: 'User cancelled sandbox checkout',
            });
            toast.error('Payment cancelled');
          }
        } finally {
          setProcessing(false);
        }
        return;
      }

      const options = {
        key: razorpayKeyId,
        amount: payment.amountPaise,
        currency: 'INR',
        name: 'RailPulse Tatkal',
        description: `${draftBooking.trainNumber} (${draftBooking.fromStation.code} → ${draftBooking.toStation.code})`,
        order_id: payment.razorpayOrderId,
        prefill: {
          name: user.name,
          email: contactDetails.email,
          contact: contactDetails.phone,
        },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/payments/verify', {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setFinalResult(verifyRes.data.data);
            setStep(4);
            toast.success('Payment verified and booking processed!');
          } catch (err) {
            toast.error(extractApiError(err, 'Payment verification failed'));
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await api
              .post('/payments/fail', {
                razorpayOrderId: payment.razorpayOrderId,
                description: 'Razorpay checkout closed before completion',
              })
              .catch(() => {});
            setProcessing(false);
            toast.error('Payment modal closed');
          },
        },
        theme: { color: '#1D4ED8' },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (resp) => {
        await api
          .post('/payments/fail', {
            razorpayOrderId: payment.razorpayOrderId,
            code: resp?.error?.code || 'RAZORPAY_FAILED',
            description: resp?.error?.description || 'Payment authorization failed',
          })
          .catch(() => {});
        setProcessing(false);
        toast.error(resp?.error?.description || 'Payment authorization failed');
      });
      rzp.open();
    } catch (err) {
      setProcessing(false);
      toast.error(extractApiError(err, 'Failed to initiate payment'));
    }
  };

  return (
    <PageTransition className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      {/* Stepper Header */}
      <div className="glass-card p-4 overflow-x-auto no-scrollbar">
        <div className="flex min-w-[520px] items-center justify-between gap-2">
          {[
            { n: 1, title: 'Availability & Rules' },
            { n: 2, title: 'Passenger Details' },
            { n: 3, title: 'Summary & Razorpay' },
            { n: 4, title: 'Confirmation / Status' },
          ].map((item) => (
            <div
              key={item.n}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold ${
                step >= item.n ? 'text-royal-600 dark:text-cyanx-400' : 'text-slate-400'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  step >= item.n
                    ? 'bg-gradient-to-br from-royal-600 to-cyanx-500 text-white shadow'
                    : 'bg-slate-200 text-slate-500 dark:bg-navy-800'
                }`}
              >
                {step > item.n ? <CheckCircle2 className="h-4 w-4" /> : item.n}
              </span>
              <span>{item.title}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Selected Train Banner */}
      <div className="rounded-2xl border border-navy-700 bg-gradient-to-r from-navy-950 via-navy-900 to-royal-700 p-5 text-white shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-cyanx-300">
            {train.trainNumber} • {activeClass} • {QUOTAS.find((q) => q.code === activeQuota)?.label || activeQuota}
          </div>
          <h1 className="font-display text-xl font-bold">{train.trainName}</h1>
          <p className="text-xs text-slate-200/85">
            {train.fromStationCode || fromStation.code} ({train.departureTime}) →{' '}
            {train.toStationCode || toStation.code} ({train.arrivalTime}) • Date: {activeDate}
          </p>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-slate-300">Provider Mode</div>
          <span className="inline-block rounded-full border border-cyanx-400/30 bg-cyanx-500/20 px-3 py-1 text-xs font-bold text-cyanx-200 uppercase">
            {publicConfig.bookingProviderMode}
          </span>
        </div>
      </div>

      {step === 1 && (
        <div className="glass-card p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-lg font-bold">Live Availability &amp; Official Tatkal Rules</h2>
          {loadingAvail ? (
            <p className="text-sm text-slate-500">Checking live availability and Tatkal window...</p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-navy-800/50 p-4 flex flex-wrap justify-between gap-4">
                <div>
                  <span className="text-xs text-slate-500 block">Live Status</span>
                  <strong className="text-base text-emerald-600 dark:text-emerald-400">
                    {availData?.availability?.[0]?.availabilityText || 'Live lookup requires configured RailKit key'}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Unit Ticket Fare</span>
                  <strong className="text-base font-mono">{formatINR(unitTicketFare)}</strong>
                </div>
              </div>

              {tatkalWindow && (
                <div
                  className={`rounded-2xl border p-4 text-sm flex items-start gap-3 ${
                    tatkalWindow.eligible
                      ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800'
                      : 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800'
                  }`}
                >
                  <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <div className="font-semibold">{tatkalWindow.windowStatus.replaceAll('_', ' ')}</div>
                    <p className="text-xs mt-1">{tatkalWindow.ruleSummary}</p>
                    {!tatkalWindow.eligible && publicConfig.bookingProviderMode === 'sandbox' && (
                      <label className="mt-2 flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowPreDraft}
                          onChange={(e) => setAllowPreDraft(e.target.checked)}
                        />
                        Proceed in Sandbox QA mode (outside live Tatkal window)
                      </label>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button type="button" onClick={() => setStep(2)} className="btn-primary w-full sm:w-auto">
                  Continue to Passenger Details →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="glass-card p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">Passenger Manifest</h2>
              <p className="text-xs text-slate-500">
                Maximum {maxPax} passengers allowed for {activeQuota} quota. Government ID numbers are AES-256 encrypted.
              </p>
            </div>
            <button
              type="button"
              disabled={passengers.length >= maxPax}
              onClick={() => setPassengers([...passengers, emptyPassenger()])}
              className="btn-secondary text-xs"
            >
              <Plus className="h-4 w-4" /> Add Passenger
            </button>
          </div>

          {savedPassengers.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-cyanx-500" /> Quick-Add Saved Passengers:
              </div>
              <div className="flex flex-wrap gap-2">
                {savedPassengers.map((sp) => (
                  <button
                    key={sp._id}
                    type="button"
                    onClick={() => addSavedPassenger(sp)}
                    className="rounded-full border border-royal-600/30 bg-royal-600/10 px-3 py-1.5 text-xs font-semibold text-royal-600 dark:text-cyanx-300 hover:bg-royal-600 hover:text-white transition"
                  >
                    + {sp.fullName} ({sp.age}/{sp.gender})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            {passengers.map((p, idx) => (
              <div key={idx} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-royal-600 dark:text-cyanx-400">
                    Passenger {idx + 1}
                  </span>
                  {passengers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPassengers(passengers.filter((_, i) => i !== idx))}
                      className="text-rose-500 hover:text-rose-600 text-xs inline-flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    placeholder="Full Name (as on Govt ID)"
                    value={p.fullName}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].fullName = e.target.value;
                      setPassengers(next);
                    }}
                    className="input-field sm:col-span-2"
                  />
                  <input
                    type="number"
                    min={1}
                    max={125}
                    placeholder="Age"
                    value={p.age}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].age = Number(e.target.value);
                      setPassengers(next);
                    }}
                    className="input-field"
                  />
                  <select
                    value={p.gender}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].gender = e.target.value;
                      setPassengers(next);
                    }}
                    className="input-field"
                  >
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="T">Transgender</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={p.berthPreference}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].berthPreference = e.target.value;
                      setPassengers(next);
                    }}
                    className="input-field"
                  >
                    <option value="NO_PREFERENCE">No Berth Preference</option>
                    <option value="LB">Lower Berth</option>
                    <option value="MB">Middle Berth</option>
                    <option value="UB">Upper Berth</option>
                    <option value="SL">Side Lower</option>
                    <option value="SU">Side Upper</option>
                  </select>
                  <select
                    value={p.idType}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].idType = e.target.value;
                      setPassengers(next);
                    }}
                    className="input-field"
                  >
                    <option value="NONE">ID Optional (Carry Original)</option>
                    <option value="AADHAAR_LAST4">Aadhaar (Last 4)</option>
                    <option value="PAN">PAN Card</option>
                    <option value="PASSPORT">Passport</option>
                    <option value="DRIVING_LICENSE">Driving License</option>
                  </select>
                  <input
                    placeholder="ID Number (Encrypted)"
                    value={p.idNumber}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].idNumber = e.target.value;
                      setPassengers(next);
                    }}
                    className="input-field"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="text-xs font-semibold text-slate-500">Ticket Email</label>
              <input
                type="email"
                value={contactDetails.email}
                onChange={(e) => setContactDetails({ ...contactDetails, email: e.target.value })}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">10-Digit Mobile for SMS/Updates</label>
              <input
                value={contactDetails.phone}
                maxLength={10}
                onChange={(e) => setContactDetails({ ...contactDetails, phone: e.target.value })}
                className="input-field mt-1"
                placeholder="9876543210"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-between gap-3">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary">
              ← Back
            </button>
            <button type="button" disabled={processing} onClick={handleCreateDraft} className="btn-primary">
              {processing ? 'Locking Fare & Draft...' : 'Review Summary & Fare →'}
            </button>
          </div>
        </div>
      )}

      {step === 3 && draftBooking && (
        <div className="glass-card p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">Booking Summary &amp; Fee Disclosure</h2>
            <span className="font-mono text-xs text-slate-500">Ref: {draftBooking.bookingReference}</span>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-navy-800/50 p-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                Railway Ticket Fare ({draftBooking.passengers.length} pax × {formatINR(draftBooking.fareBreakdown.perPassengerTicketFare)})
              </span>
              <strong className="font-mono">{formatINR(draftBooking.fareBreakdown.totalTicketFare)}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">Platform Assistance Service Fee</span>
              <strong className="font-mono">{formatINR(draftBooking.fareBreakdown.platformServiceFee)}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">GST on Platform Fee (18%)</span>
              <strong className="font-mono">{formatINR(draftBooking.fareBreakdown.platformFeeGst)}</strong>
            </div>
            <div className="border-t border-slate-200 dark:border-slate-700 pt-2.5 flex justify-between text-base font-bold text-royal-600 dark:text-cyanx-400">
              <span>Total Payable</span>
              <span className="font-mono">{formatINR(draftBooking.fareBreakdown.totalPayable)}</span>
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 p-4 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Notice: Payment authorizes submission to the railway booking provider. Tatkal confirmation is subject to live seat availability. Full refund is initiated automatically if booking fails.
            </span>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-between gap-3">
            <button type="button" onClick={() => setStep(2)} className="btn-secondary">
              ← Edit Passengers
            </button>
            <button type="button" disabled={processing} onClick={handlePaymentAndBook} className="btn-primary">
              <CreditCard className="h-4 w-4" />
              {processing ? 'Processing...' : `Pay ${formatINR(draftBooking.fareBreakdown.totalPayable)} via Razorpay`}
            </button>
          </div>
        </div>
      )}

      {step === 4 && finalResult?.booking && (
        <div className="glass-card p-6 sm:p-8 space-y-6">
          {finalResult.booking.providerMode === 'sandbox' && (
            <div className="rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs font-bold text-amber-800 dark:text-amber-200">
              SANDBOX TEST MODE — NOT AN OFFICIAL IRCTC RAILWAY TICKET
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-slate-500">
                Booking Reference: {finalResult.booking.bookingReference}
              </span>
              <h2 className="font-display text-2xl font-bold mt-1">
                {finalResult.booking.pnr ? `PNR: ${finalResult.booking.pnr}` : 'Booking Status Update'}
              </h2>
            </div>
            <StatusBadge status={finalResult.booking.status} />
          </div>

          {finalResult.booking.failureReason && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 p-4 text-sm text-rose-700 dark:text-rose-300">
              {finalResult.booking.failureReason}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Age / Gender</th>
                  <th className="px-4 py-2.5">Booking Status</th>
                  <th className="px-4 py-2.5">Current Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {finalResult.booking.passengers.map((p, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 font-medium">{p.fullName}</td>
                    <td className="px-4 py-3">{p.age} / {p.gender}</td>
                    <td className="px-4 py-3 font-mono">{p.bookingStatus}</td>
                    <td className="px-4 py-3 font-mono font-bold text-royal-600 dark:text-cyanx-400">
                      {p.currentStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate(`/dashboard/bookings/${finalResult.booking._id}`)}
              className="btn-primary"
            >
              View Ticket &amp; Receipt
            </button>
            <button type="button" onClick={() => navigate('/dashboard/bookings')} className="btn-secondary">
              Go to My Bookings
            </button>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
