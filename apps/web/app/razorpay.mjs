import { trackedFetch } from './request-progress.mjs';
const pending = new Map();
const running = new Map();
let script;

export async function paymentConfig(base) {
  const res = await trackedFetch(base + '/payments/razorpay/config', { cache: 'no-store' });
  if (res.status === 404 && (base === '/api/v1' || /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(base))) {
    const local = await trackedFetch(base + '/payments/config');
    if (local.ok) return { ...(await local.json()), local: true };
  }
  if (!res.ok) throw Error('Payment service unavailable');
  const config = await res.json();
  if (!config.configured || !config.keyId || config.currency !== 'INR') throw Error('Razorpay is unavailable');
  return config;
}

async function loadCheckout() {
  if (window.Razorpay) return;
  if (!script) script = new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://checkout.razorpay.com/v1/checkout.js';
    tag.onload = resolve;
    tag.onerror = () => { script = null; reject(Error('Unable to load Razorpay')); };
    document.head.append(tag);
  });
  await script;
}

export async function openCheckout(options, onFailure = () => {}) {
  await loadCheckout();
  return new Promise((resolve, reject) => {
    let finished = false;
    const fail = (cancelled, error = {}) => {
      if (finished) return;
      finished = true;
      onFailure({ cancelled, code: error.code, reason: error.reason, step: error.step });
      reject(Error(cancelled ? 'Checkout cancelled' : 'Payment failed. Check Activity before retrying.'));
    };
    const checkout = new window.Razorpay({
      ...options, name: 'KaamSang', retry: {enabled:false},
      handler: proof => { if (!finished) { finished = true; resolve(proof); } },
      modal: { ondismiss: () => fail(true) },
    });
    checkout.on('payment.failed', event => fail(false, event.error));
    checkout.open();
  });
}

// Keep proof until the server confirms payment. A retry must not open another
// checkout when capture succeeded but the verification response was lost.
export function payOrder({ key, config, request, expected, post, open = openCheckout }) {
  if (running.has(key)) return running.get(key);
  async function run() {
    if (!pending.has(key)) {
      const result = await post('order', request);
      const order = result.order || result.razorpayOrder || result.razorpay || result;
      const paymentId = result.paymentId || result.payment?.id || result.payment_id;
      const orderId = order.order_id || order.orderId || order.razorpayOrderId || order.razorpay_order_id || order.id;
      const amount = Number(order.amountInPaise ?? order.amountPaise ?? order.amount);
      if (!paymentId || !/^order_[a-zA-Z0-9]+$/.test(orderId) || order.currency !== 'INR' ||
          !Number.isSafeInteger(amount) || amount <= 0 || amount !== Math.round(expected * 100)) {
        throw Error('Order details or amount changed. Refresh before paying.');
      }
      const ids = {paymentId, razorpay_order_id:orderId};
      const proof = await open({key:config.keyId,order_id:orderId,amount,currency:'INR'}, failure => {
        post('fail', {...ids,...failure}).catch(() => {});
      });
      if (proof.razorpay_order_id !== orderId || !proof.razorpay_signature || !proof.razorpay_payment_id)
        throw Error('Payment response incomplete. Check Activity before paying again.');
      pending.set(key,{...ids,razorpay_payment_id:proof.razorpay_payment_id,razorpay_signature:proof.razorpay_signature});
    }
    const proof = pending.get(key);
    let data;
    try { data = await post('verify', proof); }
    catch { throw Error('Verification pending. Retry here to verify the existing payment without paying again.'); }
    const receipt = data.payment || data.receipt || data;
    if (data.success === false || data.verified === false || data.ok === false ||
        (receipt.status && !['paid','captured','settled','settled_full','verified','success'].includes(receipt.status)) ||
        !(data.verified || data.success || data.ok || receipt.id || data.paymentId || data.payment_status || receipt.status)) {
      throw Error('Payment not confirmed. Check Activity before paying again.');
    }
    pending.delete(key);
    return {...receipt,id:proof.paymentId};
  }
  const job = run().finally(()=>running.delete(key));
  running.set(key,job);
  return job;
}
