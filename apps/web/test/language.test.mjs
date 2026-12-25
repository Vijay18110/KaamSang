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
