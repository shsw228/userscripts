const head = (n, fix, max, c8, c16) => {
  if (n <= max) return Buffer.from([fix | n]);
  if (c8 && n < 256) return Buffer.from([c8, n]);
  const b = Buffer.alloc(3); b[0] = c16; b.writeUInt16BE(n, 1); return b;
};
export function encode(v) {
  if (v === null || v === undefined) return Buffer.from([0xc0]);
  if (typeof v === 'boolean') return Buffer.from([v ? 0xc3 : 0xc2]);
  if (typeof v === 'number') {
    if (Number.isInteger(v) && v >= 0 && v < 128) return Buffer.from([v]);
    if (Number.isInteger(v) && v < 0 && v >= -32) return Buffer.from([v + 256]);
    const b = Buffer.alloc(9); b[0] = 0xcb; b.writeDoubleBE(v, 1); return b;
  }
  if (typeof v === 'string') { const s = Buffer.from(v); return Buffer.concat([head(s.length, 0xa0, 31, 0xd9, 0xda), s]); }
  if (Array.isArray(v)) return Buffer.concat([head(v.length, 0x90, 15, 0, 0xdc), ...v.map(encode)]);
  const e = Object.entries(v);
  return Buffer.concat([head(e.length, 0x80, 15, 0, 0xde), ...e.flatMap(([k, x]) => [encode(k), encode(x)])]);
}
