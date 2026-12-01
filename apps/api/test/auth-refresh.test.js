import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import {createApp} from '../src/app.js';
import {connectDb} from '../src/db.js';
test('access expires, refresh rotates once and logout revokes the session',{skip:!process.env.MONGODB_TEST_URI&&'Set MONGODB_TEST_URI'},async t=>{
 const {db,client}=await connectDb(process.env.MONGODB_TEST_URI,'kaamsang_test_'+randomUUID().replaceAll('-',''));t.after(async()=>{await db.dropDatabase();await client.close()});const app=createApp(db,client);
 await request(app).post('/api/v1/auth/register').send({name:'Test user',email:'test@example.com',password:'password123'}).expect(201);
 const login=await request(app).post('/api/v1/auth/login').send({email:'test@example.com',password:'password123'}).expect(200);assert.equal(login.body.expiresIn,900);assert.ok(login.body.accessToken);assert.ok(login.body.refreshToken);
 const session=await db.collection('sessions').findOne({});assert.notEqual(session.refresh_token,login.body.refreshToken);assert.notEqual(session.token,login.body.accessToken);
 await db.collection('sessions').updateOne({_id:session._id},{$set:{access_expires_at:new Date(0)}});
 await request(app).get('/api/v1/me').auth(login.body.accessToken,{type:'bearer'}).expect(401);
 const rotated=await request(app).post('/api/v1/auth/refresh').send({refreshToken:login.body.refreshToken}).expect(200);assert.notEqual(rotated.body.refreshToken,login.body.refreshToken);assert.notEqual(rotated.body.accessToken,login.body.accessToken);
 await request(app).post('/api/v1/auth/refresh').send({refreshToken:login.body.refreshToken}).expect(401);
 await request(app).get('/api/v1/me').auth(rotated.body.accessToken,{type:'bearer'}).expect(200);
 await request(app).post('/api/v1/auth/logout').auth(rotated.body.accessToken,{type:'bearer'}).expect(204);
 await request(app).post('/api/v1/auth/refresh').send({refreshToken:rotated.body.refreshToken}).expect(401);
});
