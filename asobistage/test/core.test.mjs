import test from 'node:test';
import assert from 'node:assert/strict';
import A from '../enhancer.user.js';
import { encode } from './msgpack.mjs';
const raw = (playtime, comment = ['あ'], type = 'user/send-comment') => ({
  time: '2026-12-19 18:01:35.399071552', playtime, status: '0',
  data: { type, userName: '名前', memberId: 'm1', color: '#FFC500', comment, option: {}, area: null } });

test('msgpack を往復できる', () => {
  const v = { archive: Array.from({ length: 50 }, (_, i) => raw(i + 0.5, ['長い'.repeat(200)])), n: -5, b: [true, false, null, 70000] };
  assert.deepEqual(A.decodeMsgpack(encode(v)), v);
  assert.equal(A.decodeFrame(new Uint8Array([0xda, 0xff]).buffer), null);
});
test('スタンプと対象外メッセージ', () => {
  assert.equal(A.parseEntry(raw(1, ['a', 'x/0', 'b'])).text, 'a[スタンプ]b');
  assert.equal(A.parseEntry(raw(1, ['a'], 'other')), null);
});
test('応答を要求に対応づける', () => {
  const e = (...p) => p.map((playtime) => ({ playtime }));
  const pending = [0, 100];
  assert.equal(A.matchRequest(pending, e(100.2, 104.9)), 100);
  assert.deepEqual(pending, []);
  assert.equal(A.matchRequest([10], e(3)), null);
  assert.equal(A.matchRequest([10], []), 10);
});
test('同じレーンのコメントは重ならない', () => {
  const W = 1000, D = 6, L = new A.LaneAllocator(4, W, D, 10), items = [];
  for (let i = 0; i < 300; i++) {
    const t = i * 0.13, w = 40 + (i * 97) % 700, lane = L.allocate(t, w);
    if (lane >= 0) items.push({ t, w, lane });
  }
  assert.ok(items.length > 30);
  const x = (c, t) => W - ((t - c.t) * (W + c.w)) / D;
  for (const a of items) for (const b of items) if (a.lane === b.lane && a.t < b.t)
    for (let t = b.t; t < a.t + D; t += 0.05) assert.ok(x(a, t) + a.w <= x(b, t) + 0.01);
});
test('書き出し', () => {
  const es = [A.parseEntry(raw(3661.5, ['=1+1 "<&'])), A.parseEntry(raw(2))].sort(A.byPlaytime);
  assert.match(A.toCSV(es), /^\ufeff.*\r\n"00:00:02".*\r\n"01:01:01".*"'=1\+1 ""<&"\r\n$/);
  assert.match(A.toXML(es), /vpos="366150" date="1797670895" mail="#FFC500">=1\+1 &quot;&lt;&amp;<\/chat>/);
  assert.equal(JSON.parse(A.toJSON(es, { room: 'r' })).comments[0].playtime, 2);
  for (const out of [A.toJSON(es, {}), A.toCSV(es), A.toXML(es)]) assert.ok(!out.includes('m1'), '会員 ID を書き出さない');
});

const fakeDb = (rows = []) => ({ rows, getAll: async () => rows, put: async (r) => { rows.push(r); }, clear: async () => { rows.length = 0; } });
const entries = (...times) => times.map((t) => A.parseEntry(raw(t, [`c${t}`])));

test('Room は重複を除き、区間と取得率を返す', async () => {
  const room = new A.Room('r', fakeDb([{ room: 'r', start: 0, entries: entries(1, 2) }]));
  await new Promise(setImmediate);
  assert.deepEqual(room.add(2, entries(2, 6.5)).map((e) => e.playtime), [6.5]);
  assert.equal(room.size, 3);
  assert.deepEqual(room.between(1, 6.5).map((e) => e.playtime), [2, 6.5]);
  assert.equal(room.coverage(14), 0.5);
  assert.equal(room.coverage(undefined), null);
});
test('Room は区間不明の応答を保存しない', () => {
  const db = fakeDb();
  const room = new A.Room('r', db);
  assert.equal(room.add(null, entries(3)).length, 1);
  assert.equal(db.rows.length, 0);
  assert.equal(room.coverage(10), 0);
});
test('Room は消去に失敗したらコメントを残す', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const room = new A.Room('r', { ...fakeDb(), clear: async () => { throw new Error('x'); } });
  room.add(0, entries(1));
  await room.clear();
  assert.equal(room.size, 1);
  assert.equal(room.saveFailed, true);
});

test('文言は全言語で同じ項目がそろっている', () => {
  const shape = (m) => Object.entries(m).map(([k, v]) => `${k}:${typeof v}`);
  assert.deepEqual(shape(A.MESSAGES.en), shape(A.MESSAGES.ja));
});
test('表示言語の決定', () => {
  assert.equal(A.resolveLanguage('en', 'ja-JP'), 'en');
  assert.equal(A.resolveLanguage('auto', 'ja'), 'ja');
  assert.equal(A.resolveLanguage('auto', 'fr-FR'), 'en');
  assert.equal(A.resolveLanguage(undefined, 'ja-JP'), 'ja');
});

test('再生位置は冒頭と終わり際を除いて覚える', () => {
  const data = new Map();
  const p = new A.Positions({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) });
  p.save('a', 10, 600);
  assert.equal(p.get('a'), null);
  p.save('a', 123.9, 600);
  p.save('b', 50, 600);
  assert.equal(p.get('a'), 123);
  p.save('a', 5, 600);
  assert.equal(p.get('a'), 123, '冒頭の再生では上書きしない');
  p.save('a', 200, NaN);
  assert.equal(p.get('a'), 123);
  p.save('a', 550, 600);
  assert.equal(p.get('a'), null, '見終わったら消す');
  assert.equal(p.get('b'), 50);
  data.set([...data.keys()][0], '壊れた値');
  assert.equal(p.get('b'), null);
});

test('Room は取得済み区間と密度を返す', () => {
  const room = new A.Room('r', fakeDb());
  room.add(0, entries(0.5, 1, 1.5, 4));
  room.add(5, []);
  room.add(18, entries(18.5));
  assert.deepEqual(room.ranges(20), [[0, 10], [18, 20]]);
  assert.deepEqual(room.density(20, 4), [0.8, 0, null, 0.5]);
});
