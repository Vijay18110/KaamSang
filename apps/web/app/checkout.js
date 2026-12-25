import { apiFetch, readJsonResponse } from './auth-client';
import { paymentConfig, openCheckout, payOrder } from './razorpay.mjs';

async function pay(base, token, request, expected, localPath, localBody) {
  const config = await paymentConfig(base);
  async function post(path, body) {
    const response = await apiFetch(base + path, {
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer ' + token},
      body:JSON.stringify(body),
    });
    const data = await readJsonResponse(response,'Payment request failed');
    if (!response.ok) throw Error(data.error || 'Payment request failed');
    return data;
  }
  if (config.local) {
    const result = await post(localPath,localBody);
    return result.razorpay ? post('/payments/verify',await openCheckout(result.razorpay)) : result;
  }
  return payOrder({
    key:JSON.stringify([base,token,request]), config,request,expected,
    post:(action,body)=>post('/payments/razorpay/'+action,body),
  });
}

export async function checkout(base, token, modal, targetId, payload, pending) {
  const { paymentMode, expectedAmount, ...details } = payload;
  const targetType = modal === 'booking' ? 'listing' : 'work_post';
  const key = JSON.stringify([token, targetType, targetId, paymentMode]);
  if (pending.current?.key !== key) {
    const target = {targetType,targetId,paymentMode};
    const receipt = await pay(base,token,{purpose:'booking_checkout',...target},expectedAmount,
      '/payments/checkout',{...target,startAt:details.startAt,endAt:details.endAt});
    if (!receipt.id) throw Error('Payment receipt missing');
    pending.current = { key, receipt };
  }
  const { receipt } = pending.current;
  const body = { ...details, paymentId: receipt.id };
  if (modal === 'booking') body.listingId = targetId;
  return { receipt, body };
}

export function settleBalance(base,token,booking) {
  return pay(base,token,{purpose:'balance_settlement',bookingId:booking.id},Number(booking.balance_due),
    '/bookings/'+booking.id+'/settle-balance',{});
}
