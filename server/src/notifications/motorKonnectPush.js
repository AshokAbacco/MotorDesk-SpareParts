// server/src/notifications/motorKonnectPush.js
// Orders placed from the Motor Konnect app: when the SHOP changes the order, the customer also gets a
// phone notification (with the app's tune). Sent to the Motor Konnect server, which finds the app user
// by phone. Off unless MOTOR_KONNECT_API_URL and MOTOR_KONNECT_NOTIFY_KEY are set. Never throws.
import { env } from '../config/env.js';

// Changes the customer made themselves (placing, paying, cancelling) don't need a phone alert
const PUSH_EVENTS = ['ACCEPTED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED_BY_SHOP', 'UPI_CONFIRMED', 'UPI_REJECTED', 'UPI_EXPIRED'];

export function pushToMotorKonnect(order, event, message) {
  const url = String(env.MOTOR_KONNECT_API_URL || '').replace(/\/+$/, '');
  if (!url || !env.MOTOR_KONNECT_NOTIFY_KEY) return;
  if (order.source !== 'MOTOR_KONNECT' || !PUSH_EVENTS.includes(event) || !order.customer?.phone) return;
  fetch(`${url}/api/notify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Notify-Key': env.MOTOR_KONNECT_NOTIFY_KEY },
    body: JSON.stringify({ phone: order.customer.phone, title: message.title, body: message.body, screen: 'parts-order', orderId: order.id }),
    signal: AbortSignal.timeout(60000), // the Motor Konnect server may be waking up
  })
    .then((r) => { if (!r.ok && r.status !== 202) console.error('Motor Konnect push failed:', r.status); })
    .catch((err) => console.error('Motor Konnect push failed:', err.message));
}
