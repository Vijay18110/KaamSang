import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import {createApp} from '../src/app.js';
import {connectDb} from '../src/db.js';
test('locality search limits jobs and matches worker service areas without leaking other cities',{skip:!process.env.MONGODB_TEST_URI&&'Set MONGODB_TEST_URI'},async t=>{
 const {db,client}=await connectDb(process.env.MONGODB_TEST_URI,'kaamsang_test_'+randomUUID().replaceAll('-',''));t.after(async()=>{await db.dropDatabase();await client.close()});
 const app=createApp(db,client);await db.collection('users').insertOne({id:'u',email:'u@example.com',name:'Worker'});
 await db.collection('posts').insertMany([{id:'near',user_id:'u',city:'Lucknow',locality:'Gomti Nagar',location:{type:'Point',coordinates:[80.994,26.891]},title:'Helper',category:'Care',description:'Help',status:'published'},{id:'other',user_id:'u',city:'Lucknow',locality:'Aliganj',location:{type:'Point',coordinates:[80.94,26.89]},title:'Helper',category:'Care',description:'Help',status:'published'},{id:'legacy',user_id:'u',city:'Lucknow',title:'Helper',category:'Care',description:'Help',status:'published'}]);
 await db.collection('listings').insertMany([{id:'a',user_id:'u',city:'Lucknow',locality:'Aliganj',location:{type:'Point',coordinates:[80.994,26.891]},service_areas:['Gomti Nagar'],title:'Helper',category:'Care',description:'Help',status:'active'},{id:'b',user_id:'u',city:'New Lucknow',locality:'Gomti Nagar',title:'Helper',category:'Care',description:'Help',status:'active'}]);
 let r=await request(app).get('/api/v1/work-posts').query({city:'lucknow',locality:'gomti nagar'}).expect(200);assert.deepEqual(r.body.data.map(x=>x.id),['near']);
 r=await request(app).get('/api/v1/listings').query({city:'lucknow',locality:'gomti nagar'}).expect(200);assert.deepEqual(r.body.data.map(x=>x.id),['a']);
 r=await request(app).get('/api/v1/work-posts').query({lat:'26.891',lng:'80.994',radiusKm:'1'}).expect(200);assert.deepEqual(r.body.data.map(x=>x.id),['near']);assert.equal(r.body.data[0].location,undefined);
 r=await request(app).get('/api/v1/listings').query({lat:'26.891',lng:'80.994',radiusKm:'1'}).expect(200);assert.deepEqual(r.body.data.map(x=>x.id),['a']);assert.equal(r.body.data[0].location,undefined);
 await request(app).get('/api/v1/work-posts').query({lat:'91',lng:'80',radiusKm:'1'}).expect(400);
 await request(app).get('/api/v1/listings').query({lat:'26',radiusKm:'1'}).expect(400);
 await request(app).get('/api/v1/locations/reverse').query({lat:'91',lng:'80'}).expect(400);
 for(const [route,collection,first] of [['listings','listings','a'],['work-posts','posts','near']]){
   await db.collection(collection).insertOne({id:'z',user_id:'u',status:collection==='posts'?'published':'active',
     created_at:new Date().toISOString(),location:{type:'Point',coordinates:[80.995,26.891]}});
   for(const [page,id] of [[1,first],[2,'z']]){
     const response=await request(app).get('/api/v1/'+route).query({lat:26.891,lng:80.994,radiusKm:1,page,limit:1}).expect(200);
     assert.equal(response.body.pagination.total,2);
     assert.equal(response.body.data[0].id,id);
     assert.equal(response.body.data[0]._meters,undefined);
     assert.equal(response.body.data[0].location,undefined);
   }
 }
 if(!process.env.LOCATIONIQ_API_KEY)await request(app).get('/api/v1/locations/reverse').query({lat:'26.891',lng:'80.994'}).expect(503);
});
