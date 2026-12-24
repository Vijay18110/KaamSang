import { createHmac, timingSafeEqual } from 'node:crypto';

async function send(url, user, password, body, fetchImpl) {
  const response = await fetchImpl(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Basic ' + Buffer.from(user + ':' + password).toString('base64'),
      'Content-Type': body instanceof URLSearchParams ? 'application/x-www-form-urlencoded' : 'application/json',
    },
    body,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Provider request failed');
  return response.json();
}

export function providers(env = process.env, fetchImpl = fetch) {
  const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret,
    SMS_TWILIO_ACCOUNT_SID: account, SMS_TWILIO_AUTH_TOKEN: token, TWILIO_VERIFY_SERVICE_SID: service } = env;
  const razorpay = (path, body) => send('https://api.razorpay.com/v1/' + path, key, secret, body, fetchImpl);
  return {
    demo: !key && !secret && env.NODE_ENV !== 'production',
    payments: Boolean(key && secret),
    live: key?.startsWith('rzp_live_'),
    otp: Boolean(account && token && /^VA[a-f0-9]{32}$/i.test(service)),
    async order(payment) {
      const amount = Math.round(payment.amount_paid_now * 100);
      const order = await razorpay('orders', JSON.stringify({ amount, currency: 'INR', receipt: payment.id }));
      if (!order.id || order.amount !== amount || order.currency !== 'INR') throw new Error('Invalid order');
      return { key, amount, currency: 'INR', order_id: order.id };
    },
    async captured(order, proof) {
      const { razorpay_payment_id: id, razorpay_signature: signature } = proof;
      if (typeof id !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(id) ||
          typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) return false;
      const expected = createHmac('sha256', secret).update(order.order_id + '|' + id).digest();
      if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return false;
      const payment = await razorpay('payments/' + id);
      return payment.id === id && payment.order_id === order.order_id && payment.status === 'captured' &&
        payment.amount === order.amount && payment.currency === order.currency;
    },
    async verify(phone, code) {
      const path = code ? 'VerificationCheck' : 'Verifications';
      const body = new URLSearchParams({ To: phone, ...(code ? { Code: code } : { Channel: 'sms' }) });
      const result = await send('https://verify.twilio.com/v2/Services/' + service + '/' + path, account, token, body, fetchImpl);
      return result.status === (code ? 'approved' : 'pending') && result.to === phone;
    },
  };
}

export function installProviders({ app, db, client, gateway, auth, limit, wrap, fail, normalizePhone }) {
  const orders = db.collection('payment_orders');
  const payments = db.collection('payments');
  const users = db.collection('users');

  async function start(res, payment) {
    if (!gateway.payments) return fail(res, 'Payment gateway is not configured', 503);
    let order;
    try { order = await gateway.order(payment); }
    catch { return fail(res, 'Unable to create payment order', 502); }
    await orders.insertOne({ _id: order.order_id, order, payment: { ...payment, status: 'pending' } });
    res.status(201).json({ razorpay: order });
  }

  app.post('/api/v1/payments/verify', auth, wrap(async (req, res) => {
    const proof = req.body || {};
    if (!gateway.payments || typeof proof.razorpay_order_id !== 'string') return fail(res, 'Invalid order');
    const record = await orders.findOne({ _id: proof.razorpay_order_id, 'payment.payer_id': req.userId });
    if (!record) return fail(res, 'Order not found', 404);
    let valid;
    try { valid = await gateway.captured(record.order, proof); }
    catch { return fail(res, 'Could not verify payment. Retry verification.', 502); }
    if (!valid) return fail(res, 'Payment capture not verified', 402);
    const payment = { ...record.payment, status: 'paid', provider: 'razorpay', provider_live: Boolean(gateway.live),
      order_id: record._id, provider_payment_id: proof.razorpay_payment_id };
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const acquired = await orders.updateOne({ _id: record._id, paid: { $ne: true } },
          { $set: { paid: true } }, { session });
        if (!acquired.modifiedCount) return;
        if (payment.target_type === 'booking_balance') {
          const result = await db.collection('bookings').updateOne({
            id: payment.booking_id, balance_due: payment.amount_paid_now,
            status: { $in: ['requested','negotiating','confirmed','in_progress','completed'] },
          }, {
            $set: { balance_due: 0, payment_status: 'settled_full', settlement_receipt_no: payment.receipt_no },
            $inc: { amount_paid: payment.amount_paid_now },
            $push: { events: { id: payment.id, type: 'balance_settled', actor_id: req.userId,
              amount: payment.amount_paid_now, created_at: new Date().toISOString() } },
          }, { session });
          if (!result.modifiedCount) throw new Error('Balance changed');
          await db.collection('notifications').insertOne({id:payment.id,user_id:payment.payee_id,
            type:'booking_balance_settled',reference_id:payment.booking_id,read:false,created_at:new Date().toISOString()}, {session});
        }
        await payments.insertOne(payment, { session });
      });
    } finally { await session.endSession(); }
    res.json(await payments.findOne({id:payment.id},{projection:{_id:0}}));
  }));

  app.get('/api/v1/me/verification', auth, wrap(async (req, res) => {
    const user = await users.findOne({id:req.userId});
    const phone = normalizePhone(user?.phone);
    const verified = !!phone && !!await db.collection('verified_phones').findOne({_id:req.userId,phone});
    res.json({ enabled: gateway.otp, verified });
  }));
  app.post('/api/v1/me/verification', auth, limit(10, 600000), wrap(async (req, res) => {
    if (!gateway.otp) return fail(res, 'Twilio Verify is not configured', 503);
    const phone = normalizePhone((await users.findOne({id:req.userId}))?.phone);
    if (!phone) return fail(res, 'Save your mobile number first');
    const code = req.body?.code;
    if (code !== undefined && (typeof code !== 'string' || !/^\d{4,10}$/.test(code))) return fail(res,'Invalid code');
    const attempts = db.collection('phone_attempts');
    const key = { _id: phone, user: req.userId };
    if (!code) {
      try {
        await attempts.updateOne({_id:phone,$or:[{sent:{$lt:Date.now()-60000}},{sent:{$exists:false}}]},
          {$set:{sent:Date.now(),user:req.userId}}, {upsert:true});
      } catch (e) {
        if (e.code === 11000) return fail(res,'Wait a minute before requesting another code',429);
        throw e;
      }
    } else if (!await attempts.findOne({...key,sent:{$gte:Date.now()-600000}})) return fail(res,'Request a new code');
    try {
      if (!await gateway.verify(phone,code)) return fail(res,'Code could not be verified');
    } catch { return fail(res,'Verification unavailable or code expired',502); }
    if (code) {
      await db.collection('verified_phones').updateOne({_id:req.userId},{$set:{phone}},{upsert:true});
      await attempts.deleteOne(key);
    }
    res.json({verified:!!code});
  }));
  return start;
}
