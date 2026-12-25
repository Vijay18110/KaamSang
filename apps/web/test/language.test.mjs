import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../app/', import.meta.url));
const hindi = JSON.parse(readFileSync(join(root,'hi.json'),'utf8'));

test('Hindi translations cover literal UI messages and keep English keys intact', () => {
  for (const file of readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.js'))) {
    const src = readFileSync(join(root,file),'utf8');
    for (const [, literal] of src.matchAll(/\btr\(("(?:[^"\\]|\\.)*")\)/g)) {
      const key = JSON.parse(literal);
      assert.ok(hindi[key]?.trim(),file+' missing translation for '+key);
    }
  }
});

test('navigation, categories, work types and week days have Hindi labels', () => {
  for (const key of ['Explore','Workers','Activity','My Posts','Business','Profile','Agriculture',
    'Daily','Hourly','Project','Part-time','Full-time','Sunday','Monday','Tuesday',
    'Wednesday','Thursday','Friday','Saturday']) {
    assert.match(hindi[key],/\p{Script=Devanagari}/u,key);
  }
});

import { localize, relativeTime } from '../app/localize.mjs';

test('Marathi covers every Hindi UI key', () => {
  const mr = JSON.parse(readFileSync(join(root,'mr.json'),'utf8'));
  for (const key of Object.keys(hindi)) assert.ok(mr[key]?.trim(),key);
});

test('listing translations keep pin codes, team sizes and custom text', () => {
  const title = 'Two-Wheeler Delivery Rider · Hazratganj';
  assert.equal(localize(title,'en'),title);
  assert.match(localize(title,'hi'),/^दोपहिया.*हज़रतगंज$/);
  assert.match(localize(title,'mr'),/^दुचाकी.*हज़रतगंज$/);
  for (const lang of ['hi','mr']) {
    assert.equal(localize('Custom service for AC-34',lang),'Custom service for AC-34');
    const service = 'Same-day grocery, pharmacy, and parcel deliveries within local pincode wards. Serving Hazratganj (Pin 226001), Gomti Nagar and nearby Lucknow areas.';
    assert.match(localize(service,lang),/हज़रतगंज .*226001.*गोमती नगर.*लखनऊ/);
    const job = 'Clean milking, fodder chopping, cattle shed hygiene, and milk chilling unit support. Location: Gomti Nagar, Lucknow - 226010. Team of 3 needed. Direct local work.';
    assert.match(localize(job,lang),/गोमती नगर.*लखनऊ.*226010.*3/);
  }
});

test('all catalog entries and relative timestamps support both translations', () => {
  const catalog = JSON.parse(readFileSync(join(root,'marketplace.json'),'utf8'));
  const twoWeeksAgo = new Date(Date.now() - 14 * 86400000).toISOString();
  for (const lang of ['hi','mr']) {
    for (const key of Object.keys(catalog)) {
      assert.match(localize(key,lang),/\p{Script=Devanagari}/u,key);
    }
    assert.match(relativeTime(twoWeeksAgo,lang),/\p{Script=Devanagari}/u);
    assert.equal(relativeTime('invalid',lang),'');
  }
});
