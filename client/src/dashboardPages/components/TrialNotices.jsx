// client/src/dashboardPages/components/TrialNotices.jsx
import { AlarmClock, Lock, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Last 5 days of the free trial: shown at the top of every dashboard page until the trial ends */
export function TrialReminderBanner({ daysLeft }) {
  const days = `${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
  return (
    <div role="status" className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2">
        <AlarmClock className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Your free trial will expire in <b>{days}</b>. Please upgrade your plan to continue using MotorDesk without interruption.</span>
      </p>
      <Link to="/pricing" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
        <Sparkles className="h-4 w-4" /> Upgrade Plan
      </Link>
    </div>
  );
}

/** Trial (or the plan bought after it) has run out: replaces every dashboard page until a plan is bought */
export function PlanExpiredScreen({ message }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="mb-3 rounded-full bg-amber-50 p-3 ring-1 ring-amber-200"><Lock className="h-6 w-6 text-amber-600" /></div>
      <p className="font-medium text-slate-700">Choose a plan to continue</p>
      <p className="mt-1 max-w-md text-sm text-slate-500">{message}</p>
      <p className="mt-1 max-w-md text-xs text-slate-400">Your shop details, stock, customers, bills and orders are kept safe and come back as soon as your plan is active.</p>
      <Link to="/pricing" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
        <Sparkles className="h-4 w-4" /> Choose Plan / Upgrade Plan
      </Link>
    </div>
  );
}