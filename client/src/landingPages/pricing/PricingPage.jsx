// client/src/landingPages/pricing/PricingPage.jsx
import { AlarmClock, Building2, CheckCircle2, CreditCard, Gift, Loader2, Lock, ShieldCheck, ShoppingBag, Store, Trees, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../shared/hooks/useAuth.js';
import Spinner from '../../shared/ui/Spinner.jsx';
import { formatCurrency } from '../../shared/utils/formatCurrency.js';
import { trialState } from '../../shared/utils/planAccess.js';
import { openRazorpayCheckout } from '../../shared/utils/razorpay.js';
import { useAuthStore } from '../store/authStore.js';
import SignupPaymentModal from './components/SignupPaymentModal.jsx';
import { cancelUpgrade, getSignupPlans, startUpgrade, verifyUpgrade } from './pricing.api.js';

// Which plan fits which shop location
const AREAS = {
  URBAN: { label: 'City / town shop', icon: Building2, blurb: 'Your shop is in a city, town or its suburbs.' },
  RURAL: { label: 'Village / rural shop', icon: Trees, blurb: 'Your shop is in a village or rural area.' },
};

const STEPS = [
  { icon: CreditCard, title: 'Start free or buy your plan', text: 'Try MotorDesk free for 30 days, or pick the plan for your shop’s location and pay securely with Razorpay.' },
  { icon: UserPlus, title: 'Create your shop account', text: 'Add your shop details, a password and what you sell — paid plans come with the details filled in.' },
  { icon: ShieldCheck, title: 'Start selling', text: 'Add stock and take orders from customers nearby. Upgrade any time — your data stays as it is.' },
];

/**
 * Pricing page for shop owners.
 *  - Visitors: Free Trial → register (no payment) · Urban / Rural → Buy → payment form → Razorpay → register
 *  - Logged-in shop (on the free trial, or after it expired): Urban / Rural → Razorpay → same shop, back to the dashboard
 */
export default function PricingPage() {
  const [data, setData] = useState(null);
  const [area, setArea] = useState('URBAN');
  const [buying, setBuying] = useState(null);
  const [upgrading, setUpgrading] = useState('');
  const { isVendor, vendor } = useAuth();
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const navigate = useNavigate();
  const trial = trialState(vendor?.access);

  useEffect(() => { getSignupPlans().then((r) => setData(r.data)).catch(() => setData({ plans: [], trialPlan: null, paymentsEnabled: false })); }, []);
  useEffect(() => { if (isVendor) refreshMe(); }, [isVendor, refreshMe]); // latest trial / plan status

  /** Existing shop buys a paid plan — activates only after Razorpay confirms the payment */
  const upgrade = async (plan) => {
    setUpgrading(plan.id);
    try {
      const { data: res } = await startUpgrade(plan.id);
      if (res.payment) {
        const result = await openRazorpayCheckout(res.payment);
        if (result.status !== 'success') {
          await cancelUpgrade(res.payment.paymentId).catch(() => {});
          toast(result.error ? `Payment failed: ${result.error}. Your plan was not changed.` : 'Payment cancelled — your plan was not changed.', { icon: 'ℹ️', duration: 5000 });
          return;
        }
        await verifyUpgrade(result.response);
      }
      await refreshMe();
      toast.success(`Payment successful! You are now on the ${plan.name} plan.`, { duration: 5000 });
      navigate('/vendor/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpgrading('');
    }
  };

  const showTrialCard = Boolean(data?.trialPlan);

  return (
    <>
      <section className="relative overflow-hidden bg-[#0B1F4B] text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(115deg,#fff_0_2px,transparent_2px_46px)]" />
        <div className="relative mx-auto max-w-5xl px-4 pb-28 pt-14 text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-brand-100 ring-1 ring-white/15">
            <Store className="h-4 w-4 text-amberline" /> For spare parts shops
          </p>
          <h1 className="mx-auto mt-4 max-w-3xl font-display text-5xl font-bold leading-[0.95] sm:text-6xl">One simple plan to run your shop on MotorDesk</h1>
          <p className="mx-auto mt-4 max-w-xl text-brand-100/90">Counter billing with GST invoices, car & bike inventory, and online orders from customers near you.</p>

          {/* Where is the shop? → highlights the matching plan */}
          <div className="mt-8 inline-flex rounded-xl bg-white/10 p-1 ring-1 ring-white/15" role="radiogroup" aria-label="Where is your shop?">
            {Object.entries(AREAS).map(([key, a]) => (
              <button key={key} type="button" role="radio" aria-checked={area === key} onClick={() => setArea(key)}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${area === key ? 'bg-amberline text-slate-900' : 'text-white/80 hover:text-white'}`}>
                <a.icon className="h-4 w-4" /> {a.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className={`relative mx-auto -mt-20 px-4 ${showTrialCard ? 'max-w-6xl' : 'max-w-4xl'}`}>
        {/* Logged-in shop: where its trial stands */}
        {isVendor && (trial.expired || trial.onTrial) && (
          <div role="status" className={`mb-5 flex items-start gap-2 rounded-2xl p-4 text-sm shadow-xl ${trial.expired ? 'bg-white text-red-700 ring-1 ring-red-200' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>
            {trial.expired ? <Lock className="mt-0.5 h-4 w-4 shrink-0" /> : <AlarmClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
            <p>
              {trial.expired
                ? trial.message
                : <>You’re on the <b>Free Trial</b> — {trial.daysLeft} day{trial.daysLeft === 1 ? '' : 's'} left. Choose a plan below to keep using MotorDesk without interruption.</>}
              {' '}Your shop and all its data stay exactly as they are.
            </p>
          </div>
        )}

        {!data ? <div className="rounded-3xl bg-white py-16 shadow-xl"><Spinner /></div> : (
          <div className={`grid gap-5 md:grid-cols-2 ${showTrialCard ? 'lg:grid-cols-3' : ''}`}>
            {showTrialCard && <TrialCard plan={data.trialPlan} isVendor={isVendor} />}

            {data.plans.map((p) => {
              const a = AREAS[p.area];
              const picked = p.area === area;
              const busy = upgrading === p.id;
              return (
                <article key={p.id}
                  className={`relative flex flex-col rounded-3xl bg-white p-7 shadow-xl transition duration-300 ${picked ? 'ring-4 ring-amberline md:-translate-y-2' : 'ring-1 ring-slate-200'}`}>
                  {picked && <span className="absolute -top-3 left-7 rounded-full bg-amberline px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-900">Your plan</span>}
                  <div className="flex items-center gap-3">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${picked ? 'bg-amberline-soft text-amberline-ink' : 'bg-slate-100 text-slate-600'}`}><a.icon className="h-5 w-5" /></span>
                    <div>
                      <h2 className="font-display text-2xl font-bold text-slate-900">{p.name}</h2>
                      <p className="text-xs text-slate-500">{a.blurb}</p>
                    </div>
                  </div>
                  <p className="mt-6 flex items-end gap-1">
                    <span className="font-display text-6xl font-bold leading-none text-slate-900">{formatCurrency(p.price).replace(/\.00$/, '')}</span>
                    <span className="pb-1 text-sm text-slate-500">/ {p.durationDays === 30 ? 'month' : `${p.durationDays} days`}</span>
                  </p>
                  <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-700">
                    {p.features.map((f) => <li key={f} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {f}</li>)}
                  </ul>
                  <button type="button" onClick={() => (isVendor ? upgrade(p) : setBuying(p))} disabled={!data.paymentsEnabled || Boolean(upgrading)}
                    className={`mt-7 flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold transition focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${picked ? 'bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-200' : 'bg-slate-900 text-white hover:bg-slate-800 focus-visible:ring-slate-300'}`}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isVendor ? `${busy ? 'Opening payment…' : `Upgrade to ${p.name}`}` : `Buy ${p.name}`}
                  </button>
                </article>
              );
            })}
            {data.plans.length === 0 && !showTrialCard && <p className="rounded-3xl bg-white p-10 text-center text-slate-500 shadow-xl md:col-span-2">Plans are being set up — please check back soon.</p>}
          </div>
        )}
        {data && !data.paymentsEnabled && data.plans.length > 0 && (
          <p className="mt-4 text-center text-sm text-amber-700">Online payment isn’t available right now. Please try again later.</p>
        )}
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16">
        <h2 className="text-center font-display text-3xl font-bold text-slate-900">How it works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amberline font-display text-xl font-bold text-slate-900">{i + 1}</span>
              <h3 className="mt-4 flex items-center gap-2 font-semibold text-slate-900"><Icon className="h-4 w-4 text-brand-600" /> {title}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 flex flex-wrap items-center justify-center gap-2 text-center text-sm text-slate-600">
          <ShoppingBag className="h-4 w-4 text-brand-600" /> Just buying parts? Customer accounts are free —
          <Link to="/register" className="font-medium text-brand-700 hover:underline">create one here</Link>.
        </p>
      </section>

      <SignupPaymentModal plan={buying} onClose={() => setBuying(null)} />
    </>
  );
}

/** 30 Days Free Trial — no payment; opens the shop registration form */
function TrialCard({ plan, isVendor }) {
  return (
    <article className="relative flex flex-col rounded-3xl bg-white p-7 shadow-xl ring-1 ring-slate-200 md:col-span-2 lg:col-span-1">
      <span className="absolute -top-3 left-7 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">No payment needed</span>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Gift className="h-5 w-5" /></span>
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Free Trial</h2>
          <p className="text-xs text-slate-500">Try every feature before you pay.</p>
        </div>
      </div>
      <p className="mt-6 flex items-end gap-1">
        <span className="font-display text-6xl font-bold leading-none text-slate-900">{formatCurrency(0).replace(/\.00$/, '')}</span>
        <span className="pb-1 text-sm text-slate-500">/ 30 days</span>
      </p>
      <p className="mt-2 inline-flex w-fit rounded-lg bg-emerald-50 px-2.5 py-1 text-sm font-semibold text-emerald-700">30 Days Free Trial</p>
      <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-700">
        {plan.features.map((f) => <li key={f} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {f}</li>)}
      </ul>
      {isVendor ? (
        <p className="mt-7 w-full rounded-xl bg-slate-100 py-3 text-center text-sm font-medium text-slate-500">Free trial is for new shops</p>
      ) : (
        <Link to="/register?plan=trial"
          className="mt-7 w-full rounded-xl bg-emerald-600 py-3 text-center font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200">
          Start 30-day free trial
        </Link>
      )}
    </article>
  );
}