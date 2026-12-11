import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import {createApp} from '../src/app.js';
import {connectDb} from '../src/db.js';

test('public profile exposes only the safe projection with availability, listings and review summary', {skip: !process.env.MONGODB_TEST_URI && 'Set MONGODB_TEST_URI to a MongoDB replica set'}, async t=>{
 const {db,client}=await connectDb(process.env.MONGODB_TEST_URI,'kaamsang_test_'+randomUUID().replaceAll('-',''));
 t.after(async()=>{await db.dropDatabase();await client.close()});
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 if(parts.hour==='23'&&parts.minute==='59'){t.skip('Test schedule excludes the final minute of the day');return}
 const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(parts.weekday);
 await db.collection('users').insertMany([
  {id:'p1',email:'private@example.com',name:'Private Number',city:'Pune',bio:'Local electrician',avatar_url:'https://cdn.example.com/avatar.png',phone:'+919999999999',phone_public:false,created_at:'2025-01-10T00:00:00.000Z'},
  {id:'p2',email:'public@example.com',name:'Public Number',phone:'+918888888888',phone_public:true,created_at:'2025-02-10T00:00:00.000Z'}
 ]);
 await db.collection('availability').insertOne({user_id:'p1',slots:[{day,start:'00:00',end:'23:59'}]});
 await db.collection('listings').insertMany([
  {id:'l1',user_id:'p1',title:'Wiring repair',category:'Electrical',description:'Home wiring',city:'Pune',rate:500,rate_type:'day',status:'active',created_at:'2025-03-01T00:00:00.000Z'},
  {id:'l2',user_id:'p1',title:'Old paused skill',category:'Electrical',description:'Paused listing',city:'Pune',rate:400,rate_type:'day',status:'paused',created_at:'2025-03-02T00:00:00.000Z'}
 ]);
 await db.collection('reviews').insertMany([
  {id:'r1',booking_id:'b1',reviewer_id:'p2',reviewee_id:'p1',rating:5,review_text:'Great work',created_at:'2025-04-01T00:00:00.000Z'},
  {id:'r2',booking_id:'b2',reviewer_id:'p2',reviewee_id:'p1',rating:4,review_text:'Good',created_at:'2025-04-02T00:00:00.000Z'}
 ]);
 const app=createApp(db,client);

 const profile=await request(app).get('/api/v1/users/p1');
 assert.equal(profile.status,200);
 assert.equal(profile.body.name,'Private Number');
 assert.equal(profile.body.avatar_url,'https://cdn.example.com/avatar.png');
 assert.equal(profile.body.member_since,'2025-01-10T00:00:00.000Z');
 assert.equal(profile.body.email,undefined);
 assert.equal(profile.body.phone,undefined);
 assert.equal(profile.body.availability.status,'available_now');
 assert.equal(profile.body.availability.slots.length,1);
 assert.equal(profile.body.listings.length,1);
 assert.equal(profile.body.listings[0].id,'l1');
 assert.equal(profile.body.review_summary.count,2);
 assert.equal(profile.body.review_summary.average,4.5);

 const publicPhone=await request(app).get('/api/v1/users/p2');
 assert.equal(publicPhone.status,200);
 assert.equal(publicPhone.body.phone,'+918888888888');
 assert.equal(publicPhone.body.availability.status,'schedule_not_set');
 assert.equal(publicPhone.body.listings.length,0);

 const reviews=await request(app).get('/api/v1/users/p1/reviews');
 assert.equal(reviews.status,200);
 assert.equal(reviews.body.data[0].reviewer_name,'Public Number');
 assert.equal(reviews.body.data[0].reviewer_id,'p2');

 assert.equal((await request(app).get('/api/v1/users/'+randomUUID())).status,404);
});

test('avatar_url is validated and editable through PATCH /me', {skip: !process.env.MONGODB_TEST_URI && 'Set MONGODB_TEST_URI to a MongoDB replica set'}, async t=>{
 const {db,client}=await connectDb(process.env.MONGODB_TEST_URI,'kaamsang_test_'+randomUUID().replaceAll('-',''));
 t.after(async()=>{await db.dropDatabase();await client.close()});
 const app=createApp(db,client);
 const registered=await request(app).post('/api/v1/auth/register').send({name:'Asha',email:'asha@example.com',password:'KaamSangPass123!'});
 assert.equal(registered.status,201);
 const login=await request(app).post('/api/v1/auth/login').send({email:'asha@example.com',password:'KaamSangPass123!'});
 assert.equal(login.status,200);
 const token=login.body.accessToken;
 const auth={Authorization:'Bearer '+token};
 const initial=await request(app).get('/api/v1/me').set(auth);
 assert.equal(initial.status,200);
 assert.equal(initial.body.avatar_url,null);
 assert.equal((await request(app).patch('/api/v1/me').set(auth).send({avatarUrl:'javascript:alert(1)'})).status,400);
 assert.equal((await request(app).patch('/api/v1/me').set(auth).send({avatarUrl:'ftp://example.com/a.png'})).status,400);
 const saved=await request(app).patch('/api/v1/me').set(auth).send({avatarUrl:' https://cdn.example.com/me.jpg '});
 assert.equal(saved.status,200);
 assert.equal(saved.body.avatar_url,'https://cdn.example.com/me.jpg');
 assert.equal((await request(app).get('/api/v1/me').set(auth)).body.avatar_url,'https://cdn.example.com/me.jpg');
 const cleared=await request(app).patch('/api/v1/me').set(auth).send({avatarUrl:''});
 assert.equal(cleared.status,200);
 assert.equal(cleared.body.avatar_url,null);
 assert.equal((await request(app).patch('/api/v1/me').set(auth).send({avatarUrl:null})).status,200);
});
