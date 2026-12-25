import test from 'node:test';
import assert from 'node:assert/strict';
import { trackedFetch, subscribe, isPending } from '../app/request-progress.mjs';

test('progress stays visible until all overlapping requests settle', async t => {
  const states = [];
  const stop = subscribe(() => states.push(isPending()));
  t.after(stop);
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  t.mock.method(globalThis, 'fetch', url => url === 'first' ? first.promise : second.promise);
  const a = trackedFetch('first');
  const b = trackedFetch('second');
  first.resolve(new Response('ok'));
  assert.equal(await (await a).text(), 'ok');
  assert.equal(isPending(), true);
  second.reject(new DOMException('Aborted', 'AbortError'));
  await assert.rejects(b, { name: 'AbortError' });
  assert.deepEqual(states, [true, false]);
});

test('a network failure clears progress', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('offline'); });
  await assert.rejects(trackedFetch('offline'), /offline/);
  assert.equal(isPending(), false);
});
