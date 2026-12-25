import test from 'node:test';
import assert from 'node:assert/strict';
import {openCheckout,payOrder,paymentConfig} from '../app/razorpay.mjs';

const order = {paymentId:'internal',orderId:'order_ABC',amount:3500,currency:'INR'};
const proof = {razorpay_order_id:'order_ABC',razorpay_payment_id:'pay_ABC',razorpay_signature:'proof'};
const params = {
  key:'booking',config:{keyId:'public'},expected:35,
  request:{purpose:'booking_checkout',targetType:'listing',targetId:'skill',paymentMode:'platform_fee_only'},
  open:async options=>{assert.equal(options.amount,3500);assert.equal(options.order_id,order.orderId);return proof;},
};

test('live configuration uses the dedicated route and never downgrades to simulated checkout',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'https://example.org/api/v1/payments/razorpay/config');
    return new Response('',{status:404});
  });
  await assert.rejects(paymentConfig('https://example.org/api/v1'),/unavailable/);
});

test('double click and verification retry use one booking order',async()=>{
  const actions=[];
  const post=async(action,body)=>{
    actions.push(action);
    if(action==='order'){assert.deepEqual(body,params.request);return order;}
    assert.deepEqual(body,{paymentId:'internal',...proof});
    if(actions.length===2)throw Error('offline');
    return {payment:{id:'internal',status:'paid'}};
  };
  const run=()=>payOrder({...params,post});
  const first=run();
  assert.equal(run(),first);
  await assert.rejects(first,/Verification pending/);
  assert.equal((await run()).id,'internal');
  assert.deepEqual(actions,['order','verify','verify']);
});

test('balance settlement verifies the order with the internal payment ID',async()=>{
  const request={purpose:'balance_settlement',bookingId:'b'};
  const post=async(action,body)=>{
    if(action==='order'){assert.deepEqual(body,request);return {paymentId:'internal',order:{id:'order_ABC',amount:3500,currency:'INR'}};}
    assert.equal(action,'verify');
    assert.deepEqual(body,{paymentId:'internal',...proof});
    return {payment_status:'settled_full'};
  };
  assert.equal((await payOrder({...params,key:'balance',request,post})).payment_status,'settled_full');
});

test('mismatched quote prevents opening Razorpay', async()=>{
  await assert.rejects(payOrder({...params,post:async()=>({...order,amount:3510}),open:()=>assert.fail()}),/amount changed/);
});

for(const cancelled of [true,false])test(cancelled?'cancelled checkout':'failed checkout',async t=>{
  const events=[];
  globalThis.window={Razorpay:class {
    constructor(opts){this.opts=opts;}
    on(name,cb){this.failed=cb;}
    open(){
      if(!cancelled)this.failed({error:{code:'BAD_REQUEST_ERROR'}});
      this.opts.modal.ondismiss();
    }
  }};
  t.after(()=>delete globalThis.window);
  await assert.rejects(payOrder({...params,open:openCheckout,post:async(action,body)=>{
    events.push([action,body]);return order;
  }}),cancelled?/cancelled/:/failed/);
  assert.deepEqual(events.map(x=>x[0]),['order','fail']);
  assert.equal(events[1][1].cancelled,cancelled);
  assert.equal(events[1][1].paymentId,order.paymentId);
});
