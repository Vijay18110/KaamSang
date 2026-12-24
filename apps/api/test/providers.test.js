import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { connectDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { providers } from '../src/providers.js';
import { deliverPush } from '../src/push.js';

test('missing or partial production keys cannot activate simulated payments', () => {
  assert.equal(providers({ NODE_ENV:'production' }).demo,false);
  assert.equal(providers({ RAZORPAY_KEY_ID:'key' }).demo,false);
});

test('payment proof, Twilio phone verification and Firebase device lifecycle',
  { skip: !process.env.MONGODB_TEST_URI && 'Set MONGODB_TEST_URI' }, async t => {
    const {db,client} = await connectDb(process.env.MONGODB_TEST_URI,'kaamsang_test_'+randomUUID().replaceAll('-',''));
    t.after(async()=>{await db.dropDatabase();await client.close();});
    const env = {RAZORPAY_KEY_ID:'test',RAZORPAY_KEY_SECRET:'secret',SMS_TWILIO_ACCOUNT_SID:'account',
      SMS_TWILIO_AUTH_TOKEN:'token',TWILIO_VERIFY_SERVICE_SID:'VA'+'0'.repeat(32)};
    let amount;
    let captured=false;
    const gateway=providers(env,async(url,{body})=>{
      if(url.endsWith('/orders')){
        amount=JSON.parse(body).amount;
        return Response.json({id:'order_test',amount,currency:'INR'});
      }
      if(url.endsWith('/payments/pay_test'))return Response.json({id:'pay_test',order_id:'order_test',
        currency:'INR',amount,status:captured?'captured':'authorized'});
      assert.ok(url.startsWith('https://verify.twilio.com/'));
      return Response.json({to:body.get('To'),status:body.get('Code')==='123456'?'approved':'pending'});
    });
    const app=createApp(db,client,{gateway});
    const login={email:'example@example.com',password:'password123'};
    await request(app).post('/api/v1/auth/register').send({...login,name:'Example'}).expect(201);
    const {token}=(await request(app).post('/api/v1/auth/login').send(login)).body;
    const call=(method,path)=>request(app)[method]('/api/v1/'+path).auth(token,{type:'bearer'});
    const {id}=(await call('patch','me').send({phone:'+919999999999'}).expect(200)).body;
    await call('post','me/verification').send({}).expect(200);
    await call('post','me/verification').send({code:'123123'}).expect(400);
    await call('post','me/verification').send({code:'123456'}).expect(200);
    assert.equal((await call('get','me/verification')).body.verified,true);
    await call('patch','me').send({phone:'+919999999998'}).expect(200);
    assert.equal((await call('get','me/verification')).body.verified,false);

    await db.collection('users').insertOne({id:'owner',name:'Owner',email:'owner@example.com'});
    await db.collection('listings').insertOne({id:'skill',title:'Helper',user_id:'owner',rate:300,status:'active'});
    const result=await call('post','payments/checkout').send({targetId:'skill',targetType:'listing',
      paymentMode:'full_advance',amount:1}).expect(201);
    assert.equal(result.body.razorpay.amount,32900);
    const proof={razorpay_order_id:'order_test',razorpay_payment_id:'pay_test',
      razorpay_signature:createHmac('sha256','secret').update('order_test|pay_test').digest('hex')};
    const verify=data=>call('post','payments/verify').send(data);
    await verify({...proof,razorpay_signature:'0'.repeat(64)}).expect(402);
    await verify(proof).expect(402);
    assert.equal(await db.collection('payments').countDocuments(),0);
    captured=true;
    const receipt=(await verify(proof).expect(200)).body;
    assert.equal(receipt.provider,'razorpay');
    assert.equal((await verify(proof).expect(200)).body.id,receipt.id);
    assert.equal(await db.collection('payments').countDocuments(),1);

    const devices=db.collection('push_devices');
    assert.ok(id);
    await devices.insertOne({_id:'inactive',userId:id,expires:new Date(Date.now()+10000)});
    await deliverPush(db,id,{sendEachForMulticast:async({tokens})=>{
      assert.deepEqual(tokens,['inactive']);
      return {responses:[{error:{code:'messaging/registration-token-not-registered'}}]};
    }});
    assert.equal(await devices.countDocuments(),0);
  });
