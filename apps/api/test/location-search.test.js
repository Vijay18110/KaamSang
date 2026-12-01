import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import {createApp} from '../src/app.js';
import {connectDb} from '../src/db.js';
test('locality search limits jobs and matches worker service areas without leaking other cities',{skip:!process.env.MONGODB_TEST_URI&&'Set MONGODB_TEST_URI'},async t=>{
 const {db,client}=await connectDb(process.env.MONGODB_TEST_URI,'kaamsang_test_'+randomUUID().replaceAll('-',''));t.after(async()=>{await db.dropDatabase();await client.close()});
 const app=createApp(db,client);await db.collection('users').insertOne({id:'u',email:'u@example.com',name:'Worker'});
 await db.collection('posts').insertMany([{id:'near',user_id:'u',city:'Lucknow',locality:'Gomti Nagar',title:'Helper',category:'Care',description:'Help',status:'published'},{id:'other',user_id:'u',city:'Lucknow',locality:'Aliganj',title:'Helper',category:'Care',description:'Help',status:'published'},{id:'legacy',user_id:'u',city:'Lucknow',title:'Helper',category:'Care',description:'Help',status:'published'}]);
 await db.collection('listings').insertMany([{id:'a',user_id:'u',city:'Lucknow',locality:'Aliganj',service_areas:['Gomti Nagar'],title:'Helper',category:'Care',description:'Help',status:'active'},{id:'b',user_id:'u',city:'New Lucknow',locality:'Gomti Nagar',title:'Helper',category:'Care',description:'Help',status:'active'}]);
 let r=await request(app).get('/api/v1/work-posts').query({city:'lucknow',locality:'gomti nagar'}).expect(200);assert.deepEqual(r.body.data.map(x=>x.id),['near']);
 r=await request(app).get('/api/v1/listings').query({city:'lucknow',locality:'gomti nagar'}).expect(200);assert.deepEqual(r.body.data.map(x=>x.id),['a']);
});
