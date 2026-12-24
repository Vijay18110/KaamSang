import { apiFetch, readJsonResponse } from './auth-client';

export async function checkout(base, token, modal, targetId, payload, pending) {
  const { paymentMode = 'platform_fee_only', paymentMethod = 'upi', paymentAccount = '', ...details } = payload;
  const targetType = modal === 'booking' ? 'listing' : 'work_post';
  const key = JSON.stringify([token, targetType, targetId, paymentMode]);
  if (pending.current?.key !== key) {
    const response = await apiFetch(base + '/payments/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({
        targetType, targetId, paymentMode, paymentMethod, paymentAccount,
        startAt: details.startAt, endAt: details.endAt,
      }),
    });
    let receipt = await readJsonResponse(response, 'Pre-booking payment failed');
    if (receipt.razorpay) receipt = await verifyCheckout(base, token, receipt.razorpay);
    if (!response.ok || !receipt.id) throw Error(receipt.error || 'Pre-booking payment failed');
    pending.current = { key, receipt };
  }
  const { receipt } = pending.current;
  const body = { ...details, paymentId: receipt.id };
  if (modal === 'booking') body.listingId = targetId;
  return { receipt, body };
}

export async function verifyCheckout(base, token, order) {
  if (!window.Razorpay) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = resolve;
      script.onerror = () => reject(Error('Unable to load Razorpay'));
      document.head.append(script);
    });
  }
  const proof = await new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      ...order, name: 'KaamSang', handler: resolve,
      modal: { ondismiss: () => reject(Error('Checkout cancelled')) },
    });
    checkout.open();
  });
  const response = await apiFetch(base + '/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(proof),
  });
  const receipt = await readJsonResponse(response, 'Payment verification failed');
  if (!response.ok) throw Error(receipt.error || 'Payment verification failed');
  return receipt;
}
