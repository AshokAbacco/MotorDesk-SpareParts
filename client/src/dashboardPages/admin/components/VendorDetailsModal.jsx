// client/src/dashboardPages/admin/components/VendorDetailsModal.jsx
import useFetch from '../../../shared/hooks/useFetch.js';
import Button from '../../../shared/ui/Button.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import Modal from '../../../shared/ui/Modal.jsx';
import Spinner from '../../../shared/ui/Spinner.jsx';
import { formatCurrency } from '../../../shared/utils/formatCurrency.js';
import { formatDate } from '../../../shared/utils/formatDate.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import { getVendor } from '../vendors.api.js';

const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

function Section({ title, badge, children }) {
  return (
    <section className="rounded-xl border border-slate-200">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
        {badge && <StatusBadge status={badge} />}
      </div>
      <dl className="grid gap-x-6 gap-y-3 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>
    </section>
  );
}

function Field({ label, children, wide = false, mono = false }) {
  return (
    <div className={`min-w-0 ${wide ? 'sm:col-span-2' : ''}`}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`mt-0.5 break-words text-slate-800 ${mono ? 'font-mono text-xs leading-5' : 'text-sm font-medium'}`}>{children || '—'}</dd>
    </div>
  );
}

/** Amount / status / reference of one plan payment. noPayment = text when the plan has no payment record. */
function PaymentFields({ payment, noPayment }) {
  return (
    <>
      <Field label="Payment amount">{payment ? formatCurrency(payment.amount) : '—'}</Field>
      <Field label="Payment status">{payment ? <StatusBadge status={payment.status} /> : noPayment}</Field>
      <Field label="Transaction ID / reference" mono={Boolean(payment)}>{payment && (payment.transactionId || payment.orderId)}</Field>
    </>
  );
}

function Details({ v }) {
  const { current, trial, paid } = v;
  const [latest, ...earlier] = paid;
  const onTrial = current.planType === 'Free Trial';

  return (
    <div className="space-y-4">
      <Section title="Personal details">
        <Field label="Owner name">{v.user.name}</Field>
        <Field label="Email address">{v.user.email}</Field>
        <Field label="Contact number">{v.user.phone || v.phone}</Field>
      </Section>

      <Section title="Shop details" badge={v.status}>
        <Field label="Shop name">{v.shopName}</Field>
        <Field label="Shop address" wide>{v.addressLine}</Field>
        <Field label="City">{v.city}</Field>
        <Field label="State">{v.state}</Field>
        <Field label="Pincode">{v.pincode}</Field>
        <Field label="GSTIN">{v.gstin || 'Not provided'}</Field>
        <Field label="Registered on">{formatDate(v.createdAt)}</Field>
        {v.phone && v.user.phone && v.phone !== v.user.phone && <Field label="Shop phone">{v.phone}</Field>}
      </Section>

      <Section title="Plan & subscription">
        <Field label="Current plan">{current.planName}</Field>
        <Field label="Plan type">{current.planType}</Field>
        <Field label="Subscription status">{current.status ? <StatusBadge status={current.status} /> : 'No trial or paid plan'}</Field>
        <Field label="Activated on">{formatDate(current.startDate)}</Field>
        <Field label="Expires on">{formatDate(current.endDate)}</Field>
        <PaymentFields payment={current.payment} noPayment={onTrial ? 'Not required (free trial)' : 'No payment recorded'} />
      </Section>

      {trial && (
        <Section title={paid.length ? 'Free trial history' : 'Free trial'} badge={trial.status}>
          <Field label="Trial start date">{formatDate(trial.startDate)}</Field>
          <Field label="Trial expiry date">{formatDate(trial.endDate)}</Field>
          <Field label="Total trial duration">{days(trial.totalDays)}</Field>
          <Field label="Remaining trial days">{days(trial.remainingDays)}</Field>
          {trial.upgradedAt && <Field label="Upgraded to a paid plan on">{formatDate(trial.upgradedAt)}</Field>}
        </Section>
      )}

      {latest && (
        <Section title="Paid subscription" badge={latest.status}>
          <Field label="Purchased plan">{latest.planName}</Field>
          {/* The plan's price may have been changed since this shop bought it */}
          <Field label={latest.payment && latest.payment.amount !== latest.planPrice ? 'Plan price (today)' : 'Plan price'}>
            {formatCurrency(latest.planPrice)} / {days(latest.durationDays)}
          </Field>
          <Field label="Purchase date">{formatDate(latest.payment?.paidAt)}</Field>
          <Field label="Subscription start date">{formatDate(latest.startDate)}</Field>
          <Field label="Subscription expiry date">{formatDate(latest.endDate)}</Field>
          <PaymentFields payment={latest.payment} noPayment="No payment recorded" />
        </Section>
      )}

      {earlier.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200">
          <h4 className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800">Earlier paid plans</h4>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs text-slate-700">
              <thead className="text-slate-500">
                <tr>{['Plan', 'Start', 'Expiry', 'Amount', 'Payment', 'Transaction ID', 'Status'].map((h) => <th key={h} className="whitespace-nowrap px-4 py-2 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100 border-t border-slate-100">
                {earlier.map((s) => (
                  <tr key={s.id} className="whitespace-nowrap">
                    <td className="px-4 py-2 font-medium">{s.planName}</td>
                    <td className="px-4 py-2">{formatDate(s.startDate)}</td>
                    <td className="px-4 py-2">{formatDate(s.endDate)}</td>
                    <td className="px-4 py-2">{s.payment ? formatCurrency(s.payment.amount) : '—'}</td>
                    <td className="px-4 py-2">{s.payment ? <StatusBadge status={s.payment.status} /> : '—'}</td>
                    <td className="px-4 py-2 font-mono">{s.payment?.transactionId || s.payment?.orderId || '—'}</td>
                    <td className="px-4 py-2"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/** Admin → Vendors → View. Loads the shop fresh from the server every time it opens. */
export default function VendorDetailsModal({ vendor, onClose }) {
  const { data, loading, error, reload } = useFetch(() => getVendor(vendor.id), [vendor.id]);

  return (
    <Modal open onClose={onClose} title={vendor.shopName} size="xl" footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      {loading && <div className="py-16"><Spinner label="Loading vendor details…" /></div>}
      {!loading && error && <EmptyState title="Could not load vendor details" description={error} action={<Button size="sm" onClick={reload}>Try again</Button>} />}
      {!loading && !error && data && <Details v={data} />}
    </Modal>
  );
}