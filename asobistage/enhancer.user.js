// ==UserScript==
// @name         ASOBI STAGE Enhancer
// @name:en      ASOBI STAGE Enhancer
// @namespace    https://github.com/shsw228/userscripts/
// @version      0.7.0
// @description  ASOBI STAGE のアーカイブ視聴中に、受信したコメントを動画の上に流します。視聴した範囲のコメントの保存（JSON / CSV / XML）と、コメント付きの小窓表示、続きからの再生もできます。非公式のスクリプトです。
// @description:en  Shows comments scrolling over the video on ASOBI STAGE archives. Can also save them as JSON, CSV, or XML, play the video with comments in a floating window, and resume where you left off. Unofficial.
// @author       shsw228
// @match        https://asobistage.asobistore.jp/*
// @homepage     https://github.com/shsw228/userscripts/
// @supportURL   https://github.com/shsw228/userscripts/issues
// @updateURL    https://raw.githubusercontent.com/shsw228/userscripts/main/asobistage/enhancer.user.js
// @downloadURL  https://raw.githubusercontent.com/shsw228/userscripts/main/asobistage/enhancer.user.js
// @run-at       document-start
// @grant        none
// @require      https://cdn.jsdelivr.net/gh/shsw228/userscripts@3fa31a3514268db9794e10097b753e5903a81877/lib/glass-panel.js
// @noframes
// @compatible   chrome
// @license      MIT
// ==/UserScript==

/* global GlassPanel */
(() => {
  'use strict';

  const VERSION = typeof GM_info === 'object' && GM_info.script ? GM_info.script.version : '?';
  const WINDOW = 5; // 1 回の応答に入っている秒数

  const warn = (message, e) => console.warn(`[ASOBI STAGE Enhancer] ${message}`, e);

  // ==== 表示する文言 ====

  const MESSAGES = {
    ja: {
      settings: 'Enhancer 設定',
      close: '閉じる',
      tabComments: 'コメント',
      tabBar: '操作バー',
      tabSave: '保存',
      tabGeneral: '一般',
      enabled: 'コメントを流す',
      colors: 'ユーザーの色を使う',
      heatmap: 'シークバーにコメントの量を表示',
      barSize: '大きさ',
      barBelow: '動画の下に出す',
      resume: '続きから再生する',
      resumed: (time) => `前回の続き（${time}）から再生しています`,
      restart: '最初から',
      size: '文字の大きさ',
      opacity: '不透明度',
      duration: '流れる時間',
      area: '表示範囲',
      lang: '言語',
      langAuto: '自動',
      percent: '%',
      seconds: '秒',
      note: '保存できるのは視聴した範囲のコメントです。',
      format: '保存形式',
      xml: 'XML（ニコニコ風）',
      save: '保存',
      clear: '消去',
      confirmClear: 'この動画のために貯めたコメントを消去しますか？',
      count: (n) => `${n}件`,
      coverage: (percent) => `・動画の${percent}%を取得済み`,
      saveFailed: '（保存領域が使えないため、ページを閉じると消えます）',
      pipOpen: '小窓で見る',
      pipClose: '小窓を閉じる',
      pipPlaying: '小窓で再生中',
      pipFailed: (reason) => `小窓を開けませんでした: ${reason}`,
    },
    en: {
      settings: 'Enhancer settings',
      close: 'Close',
      tabComments: 'Comments',
      tabBar: 'Controls',
      tabSave: 'Save',
      tabGeneral: 'General',
      enabled: 'Show comments',
      colors: 'Use user colors',
      heatmap: 'Show comment graph on seek bar',
      barSize: 'Size',
      barBelow: 'Show below the video',
      resume: 'Resume where I left off',
      resumed: (time) => `Resumed from ${time}`,
      restart: 'Start over',
      size: 'Text size',
      opacity: 'Opacity',
      duration: 'Duration',
      area: 'Area',
      lang: 'Language',
      langAuto: 'Auto',
      percent: '%',
      seconds: 's',
      note: 'Only comments from the parts you have played can be saved.',
      format: 'File format',
      xml: 'XML (Niconico-style)',
      save: 'Save',
      clear: 'Delete',
      confirmClear: 'Delete the comments stored for this video?',
      count: (n) => `${n} comments`,
      coverage: (percent) => `, ${percent}% of the video`,
      saveFailed: ' (Browser storage is unavailable. They will be lost when you close the page.)',
      pipOpen: 'Floating window',
      pipClose: 'Close floating window',
      pipPlaying: 'Playing in the floating window',
      pipFailed: (reason) => `Could not open the floating window: ${reason}`,
    },
  };

  /** setting が auto や未知の値ならブラウザの言語に合わせる */
  function resolveLanguage(setting, browserLanguage) {
    if (Object.hasOwn(MESSAGES, setting)) return setting;
    return /^ja\b/i.test(browserLanguage) ? 'ja' : 'en';
  }

  // ==== 受信データの解読 ====

  const utf8 = new TextDecoder();

  function decodeMsgpack(input) {
    const b = input instanceof Uint8Array ? input : new Uint8Array(input);
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let p = 0;
    const take = (n) => {
      if (p + n > b.length) throw new RangeError('msgpack: 途中で終わっています');
      p += n;
      return p - n;
    };
    const uint = (n) => {
      const at = take(n);
      let v = 0;
      for (let i = 0; i < n; i++) v = v * 256 + b[at + i];
      return v;
    };
    const str = (n) => { const at = take(n); return utf8.decode(b.subarray(at, at + n)); };
    const bin = (n) => { const at = take(n); return b.slice(at, at + n); };
    const arr = (n) => { const a = []; while (n--) a.push(read()); return a; };
    const map = (n) => {
      const entries = [];
      while (n--) { const k = read(); entries.push([k, read()]); }
      return Object.fromEntries(entries);
    };
    const ext = (n) => { take(1); return bin(n); };
    function read() {
      const c = b[take(1)];
      if (c < 0x80) return c;
      if (c < 0x90) return map(c & 0x0f);
      if (c < 0xa0) return arr(c & 0x0f);
      if (c < 0xc0) return str(c & 0x1f);
      if (c >= 0xe0) return c - 256;
      switch (c) {
        case 0xc0: return null;
        case 0xc2: return false;
        case 0xc3: return true;
        case 0xc4: return bin(uint(1));
        case 0xc5: return bin(uint(2));
        case 0xc6: return bin(uint(4));
        case 0xc7: return ext(uint(1));
        case 0xc8: return ext(uint(2));
        case 0xc9: return ext(uint(4));
        case 0xca: return dv.getFloat32(take(4));
        case 0xcb: return dv.getFloat64(take(8));
        case 0xcc: return uint(1);
        case 0xcd: return uint(2);
        case 0xce: return uint(4);
        case 0xcf: return uint(8);
        case 0xd0: return dv.getInt8(take(1));
        case 0xd1: return dv.getInt16(take(2));
        case 0xd2: return dv.getInt32(take(4));
        case 0xd3: return Number(dv.getBigInt64(take(8)));
        case 0xd4: return ext(1);
        case 0xd5: return ext(2);
        case 0xd6: return ext(4);
        case 0xd7: return ext(8);
        case 0xd8: return ext(16);
        case 0xd9: return str(uint(1));
        case 0xda: return str(uint(2));
        case 0xdb: return str(uint(4));
        case 0xdc: return arr(uint(2));
        case 0xdd: return arr(uint(4));
        case 0xde: return map(uint(2));
        case 0xdf: return map(uint(4));
        default: throw new Error(`msgpack: 未対応の型 0x${c.toString(16)}`);
      }
    }
    return read();
  }

  function decodeFrame(data) {
    try {
      if (typeof data === 'string') return JSON.parse(data);
      if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) {
        return decodeMsgpack(ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : data);
      }
    } catch { /* 公式の別用途のメッセージは読めなくてよい */ }
    return null;
  }

  function parseEntry(raw) {
    const d = raw && raw.data;
    const playtime = Number(raw && raw.playtime);
    if (!d || !Number.isFinite(playtime) || !/^(user|official)\/send-comment$/.test(d.type)) return null;
    const parts = (Array.isArray(d.comment) ? d.comment : [d.comment]).map((x) => String(x ?? ''));
    // 公式の描画と同じく、奇数番目の要素がスタンプ
    const text = parts.map((s, i) => (i % 2 ? '[スタンプ]' : s)).join('').replace(/\s+/g, ' ').trim();
    return {
      id: JSON.stringify([raw.time, d.memberId, parts]),
      playtime,
      time: String(raw.time ?? ''),
      name: String(d.userName ?? ''),
      memberId: d.memberId ?? null,
      color: typeof d.color === 'string' ? d.color : '',
      official: d.type === 'official/send-comment',
      parts,
      text,
    };
  }

  // 応答には要求時刻が入っていないので、中身の時刻と合う要求を探して対応づける
  function matchRequest(pending, entries) {
    if (!entries.length) return pending.length ? pending.shift() : null;
    const i = pending.findIndex((s) => entries.every((e) => e.playtime >= s && e.playtime < s + WINDOW));
    return i < 0 ? null : pending.splice(0, i + 1)[i];
  }

  // ==== レーン割り当て ====

  class LaneAllocator {
    constructor(count, width, duration, gap) {
      Object.assign(this, { width, duration, gap });
      this.lanes = Array(Math.max(1, count)).fill(null);
    }
    // 先行コメントが右端から出きっていて、かつ画面内で追いつかないレーンだけを使う
    allocate(t, w) {
      const { width: W, duration: D, gap } = this;
      const i = this.lanes.findIndex((l) => {
        if (!l || t >= l.t + D) return true;
        const cleared = ((t - l.t) * (W + l.w)) / D >= l.w + gap;
        const noCatchUp = W - ((l.t + D - t) * (W + w)) / D >= 0;
        return cleared && noCatchUp;
      });
      if (i >= 0) this.lanes[i] = { t, w };
      return i;
    }
  }

  // ==== 書き出し ====

  const byPlaytime = (a, b) => a.playtime - b.playtime || (a.time < b.time ? -1 : 1);

  function toJSON(entries, meta) {
    // id にも会員 ID が含まれるので、両方とも書き出さない（undefined の項目は JSON に出ない）
    const comments = entries.map((entry) => ({ ...entry, id: undefined, memberId: undefined }));
    return JSON.stringify({ ...meta, count: comments.length, comments }, null, 1);
  }

  function formatTime(sec) {
    const s = Math.floor(sec);
    return [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
  }

  function csvCell(value) {
    let s = String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // 表計算ソフトに数式として実行させない
    return `"${s.replace(/"/g, '""')}"`;
  }

  function toCSV(entries) {
    const rows = entries.map((e) => [
      formatTime(e.playtime), e.playtime.toFixed(3), e.time, e.official ? '公式' : '', e.name, e.text,
    ].map(csvCell).join(','));
    return `\ufeff${['動画時刻,秒,投稿日時,種別,名前,コメント', ...rows].join('\r\n')}\r\n`;
  }

  const XML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

  function escapeXML(s) {
    return s
      .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
      .replace(/[&<>"]/g, (c) => XML_ENTITIES[c]);
  }

  function toXML(entries) {
    const rows = entries.map((e, i) => {
      const date = Math.floor(Date.parse(`${e.time.slice(0, 19).replace(' ', 'T')}+09:00`) / 1000) || 0;
      const color = /^#[0-9a-f]{6}$/i.test(e.color) ? e.color : '';
      const mail = [e.official ? 'ue' : '', color].filter(Boolean).join(' ');
      return `<chat no="${i + 1}" vpos="${Math.round(e.playtime * 100)}" date="${date}" mail="${mail}">${escapeXML(e.text)}</chat>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<packet>\n${rows.join('\n')}\n</packet>\n`;
  }

  const FORMATS = {
    json: { type: 'application/json', serialize: toJSON },
    csv: { type: 'text/csv', serialize: toCSV },
    xml: { type: 'application/xml', serialize: toXML },
  };

  // ==== 保存 ====

  const DB_NAME = 'asobistage-comments';
  const STORE = 'windows';

  const promisify = (req) => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  /** 受信した 5 秒分を 1 レコードとして IndexedDB に置く */
  class Database {
    #opening = null;

    #open() {
      if (!this.#opening) {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: ['room', 'start'] });
        this.#opening = promisify(req);
        this.#opening.catch(() => { this.#opening = null; });
      }
      return this.#opening;
    }

    async #run(mode, action) {
      const db = await this.#open();
      return promisify(action(db.transaction(STORE, mode).objectStore(STORE)));
    }

    #range(room) {
      return IDBKeyRange.bound([room, -Infinity], [room, Infinity]);
    }

    getAll(room) { return this.#run('readonly', (s) => s.getAll(this.#range(room))); }
    put(record) { return this.#run('readwrite', (s) => s.put(record)); }
    clear(room) { return this.#run('readwrite', (s) => s.delete(this.#range(room))); }
  }

  /** 1 つの動画（チャンネル）で受信したコメントの集まり */
  class Room {
    #db;
    #entries = new Map();
    #bySecond = new Map();
    #covered = new Set();
    revision = 0; // 中身が変わるたびに増える
    saveFailed = false;

    constructor(name, db) {
      this.name = name;
      this.#db = db;
      this.#guard(db.getAll(name).then((rows) => rows.forEach((r) => this.#merge(r.start, r.entries))));
    }

    get size() { return this.#entries.size; }

    #guard(promise) {
      return promise.catch((e) => {
        this.saveFailed = true;
        warn('ブラウザ内の保存領域を使えません', e);
      });
    }

    #merge(start, entries) {
      const fresh = entries.filter((e) => !this.#entries.has(e.id));
      for (const e of fresh) {
        this.#entries.set(e.id, e);
        const sec = Math.floor(e.playtime);
        if (!this.#bySecond.has(sec)) this.#bySecond.set(sec, []);
        this.#bySecond.get(sec).push(e);
      }
      if (start !== null) for (let i = 0; i < WINDOW; i++) this.#covered.add(start + i);
      this.revision++;
      return fresh;
    }

    /** start が null のときは区間が不明なので、記録には残さず画面にだけ使う。戻り値は初めて見たコメント */
    add(start, entries) {
      const fresh = this.#merge(start, entries);
      if (start !== null) this.#guard(this.#db.put({ room: this.name, start, entries }));
      return fresh;
    }

    sorted() { return [...this.#entries.values()].sort(byPlaytime); }

    /** from より後、to 以前のコメント */
    between(from, to) {
      const found = [];
      for (let sec = Math.floor(from); sec <= Math.floor(to); sec++) {
        found.push(...(this.#bySecond.get(sec) || []).filter((e) => e.playtime > from && e.playtime <= to));
      }
      return found.sort((a, b) => a.playtime - b.playtime);
    }

    coverage(duration) {
      const total = Math.ceil(duration);
      if (!(total > 0) || !Number.isFinite(total)) return null;
      return [...this.#covered].filter((sec) => sec < total).length / total;
    }

    /** 取得済みの区間 [開始, 終了) を秒で返す */
    ranges(duration) {
      const ranges = [];
      for (const sec of [...this.#covered].filter((n) => n < duration).sort((a, b) => a - b)) {
        const last = ranges.at(-1);
        const end = Math.min(sec + 1, duration);
        if (last && last[1] === sec) last[1] = end; else ranges.push([sec, end]);
      }
      return ranges;
    }

    /** 動画を count 等分し、取得済みの 1 秒あたりのコメント数を返す。未取得の区間は null */
    density(duration, count) {
      const bins = Array.from({ length: count }, () => ({ seconds: 0, comments: 0 }));
      for (const sec of this.#covered) {
        if (sec >= duration) continue;
        const bin = bins[Math.min(count - 1, Math.floor((sec / duration) * count))];
        bin.seconds++;
        bin.comments += this.#bySecond.get(sec)?.length || 0;
      }
      return bins.map((b) => (b.seconds ? b.comments / b.seconds : null));
    }

    async clear() {
      await this.#guard(this.#db.clear(this.name).then(() => {
        this.#entries.clear();
        this.#bySecond.clear();
        this.#covered.clear();
        this.revision++;
      }));
    }
  }

  const POSITIONS_KEY = 'asobistage-comments:positions';
  const MAX_POSITIONS = 100;
  const HEAD = 30; // 冒頭と終わり際は「続き」として扱わない（秒）
  const TAIL = 60;

  /** 動画ごとの再生位置。storage は localStorage 互換 */
  class Positions {
    #storage;

    constructor(storage) { this.#storage = storage; }

    #read() {
      try { return JSON.parse(this.#storage.getItem(POSITIONS_KEY)) || {}; } catch { return {}; }
    }

    get(name) { return this.#read()[name]?.time ?? null; }

    save(name, time, duration) {
      if (!(time >= HEAD) || !Number.isFinite(duration)) return;
      const { [name]: _, ...others } = this.#read();
      const recent = Object.entries(others).sort(([, a], [, b]) => b.savedAt - a.savedAt).slice(0, MAX_POSITIONS - 1);
      const finished = time > duration - TAIL;
      const next = finished ? recent : [[name, { time: Math.floor(time), savedAt: Date.now() }], ...recent];
      try { this.#storage.setItem(POSITIONS_KEY, JSON.stringify(Object.fromEntries(next))); } catch { /* 次回は最初からになるだけ */ }
    }
  }

  if (typeof document === 'undefined') {
    module.exports = {
      decodeMsgpack, decodeFrame, parseEntry, matchRequest, LaneAllocator, Room, byPlaytime, toJSON, toCSV, toXML,
      MESSAGES, resolveLanguage, Positions,
    };
    return;
  }

  // ==== 設定 ====

  const SETTINGS_KEY = 'asobistage-comments:settings';
  const settings = { enabled: true, size: 5, opacity: 90, duration: 6, area: 100, colors: true, heatmap: true, barSize: 100, barBelow: false, resume: true, lang: 'auto' };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY))); } catch { /* 既定値で動かす */ }

  function changeSetting(key, value) {
    settings[key] = value;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* 今回だけ有効 */ }
  }

  const language = () => resolveLanguage(settings.lang, navigator.language);
  const text = (key) => MESSAGES[language()][key];

  // ==== 公式ページの通信を読む。ここから送信や接続はしない ====

  const ARCHIVE_URL = /^wss:\/\/archive\.cmsv\.asobistore\.jp\/([^/]+)\/archive\/?$/;

  /** onRequest(部屋の名前) は公式がコメントを要求するたびに呼ばれ、応答の受け取り手を返す */
  function watchArchive(onRequest) {
    const channels = new WeakMap();

    function openChannel(ws) {
      const channel = { pending: [], deliver: null };
      ws.addEventListener('message', (ev) => {
        const msg = decodeFrame(ev.data);
        if (!Array.isArray(msg?.archive)) return;
        const entries = msg.archive.map(parseEntry).filter(Boolean);
        channel.deliver(matchRequest(channel.pending, entries), entries);
      });
      channels.set(ws, channel);
      return channel;
    }

    function inspect(ws, data) {
      const match = ARCHIVE_URL.exec(ws.url);
      const msg = match && decodeFrame(data);
      if (msg?.func !== 'archive-get') return;
      const channel = channels.get(ws) || openChannel(ws);
      channel.deliver = onRequest(decodeURIComponent(match[1]));
      const start = Math.floor(Number(msg.time));
      if (Number.isFinite(start)) channel.pending.push(start);
    }

    const nativeSend = WebSocket.prototype.send;
    WebSocket.prototype.send = function send(data) {
      try { inspect(this, data); } catch (e) { warn('コメントを読めません', e); }
      return nativeSend.call(this, data);
    };
  }

  // ==== 動画上の描画 ====

  const JUMP = 1.5; // これより大きく時刻が飛んだらシークとみなす（秒）
  const LINE_HEIGHT = 1.3;
  const isDim = (color) => !color || /^#9{3}(9{3})?$/.test(color);

  class Overlay {
    #canvas = document.createElement('canvas');
    #ctx = this.#canvas.getContext('2d');
    #active = [];
    #lanes = null;
    #cursor = null;
    #layoutKey = '';
    #fontPx = 0;

    constructor() {
      this.#canvas.dataset.asobiComments = '';
      this.#canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    }

    mount(video) {
      if (!video) this.#canvas.remove();
      else if (this.#canvas.previousElementSibling !== video) video.after(this.#canvas);
    }

    reset() {
      this.#clearScreen();
      this.#cursor = null;
    }

    /** 応答は再生位置より少し遅れて届くので、直前の分は右端から流し始める */
    addLate(entries) {
      const now = this.#cursor;
      if (!settings.enabled || now === null || !this.#canvas.isConnected) return;
      this.#layout();
      for (const e of entries) if (e.playtime <= now && e.playtime > now - JUMP) this.#launch(e, now);
    }

    draw(video, room) {
      if (!settings.enabled || !room || !video || !this.#canvas.isConnected || !this.#canvas.clientWidth) {
        this.#suspend();
        return;
      }
      const now = video.currentTime;
      if (this.#cursor === null || now < this.#cursor || now - this.#cursor > JUMP) {
        this.#clearScreen();
        this.#cursor = now;
      }
      const { width, height } = this.#layout();
      for (const e of room.between(this.#cursor, now)) this.#launch(e, e.playtime);
      this.#cursor = now;
      this.#active = this.#active.filter((c) => now < c.start + settings.duration);
      this.#paint(now, width, height);
    }

    #clearScreen() {
      this.#active = [];
      this.#lanes = null;
    }

    #suspend() {
      if (this.#canvas.width) this.#canvas.width = 0;
      this.#layoutKey = '';
      this.#cursor = null;
    }

    #layout() {
      const canvas = this.#canvas;
      const ctx = this.#ctx;
      const { clientWidth: width, clientHeight: height } = canvas;
      const dpr = canvas.ownerDocument.defaultView?.devicePixelRatio || 1;
      const key = [width, height, dpr, settings.size, settings.duration, settings.area].join();
      if (key !== this.#layoutKey) {
        this.#layoutKey = key;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        this.#fontPx = Math.max(12, (height * settings.size) / 100);
        this.#clearScreen();
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `700 ${this.#fontPx}px "Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      if (!this.#lanes) {
        const count = Math.floor((height * settings.area) / 100 / (this.#fontPx * LINE_HEIGHT));
        this.#lanes = new LaneAllocator(count, width, settings.duration, this.#fontPx * 0.5);
      }
      return { width, height };
    }

    #launch(entry, start) {
      if (!entry.text) return;
      const width = this.#ctx.measureText(entry.text).width;
      const lane = this.#lanes.allocate(start, width);
      if (lane >= 0) this.#active.push({ entry, start, width, lane });
    }

    #colorOf(entry) {
      if (entry.official) return '#ffe14d';
      return settings.colors && !isDim(entry.color) ? entry.color : '#fff';
    }

    #paint(now, width, height) {
      const ctx = this.#ctx;
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = settings.opacity / 100;
      ctx.lineWidth = Math.max(2, this.#fontPx * 0.12);
      ctx.strokeStyle = 'rgba(0,0,0,.8)';
      for (const c of this.#active) {
        const x = width - ((now - c.start) * (width + c.width)) / settings.duration;
        const y = (c.lane + 0.5) * this.#fontPx * LINE_HEIGHT;
        ctx.strokeText(c.entry.text, x, y);
        ctx.fillStyle = '#fff'; // 解釈できない色のときに前の色を引き継がせない
        ctx.fillStyle = this.#colorOf(c.entry);
        ctx.fillText(c.entry.text, x, y);
      }
    }
  }

  // ==== 操作バーの大きさ ====

  const barStyle = document.createElement('style');

  /** 操作バーがプレイヤーの下端から占める高さを返す。
      公式の寸法はほとんどが文字の大きさ（10px）基準。px で固定されている所だけ個別に合わせる */
  function styleControlBar(video) {
    const player = video?.closest('.video-js');
    if (!player) { barStyle.remove(); return 0; }
    if (barStyle.parentNode !== player) player.append(barStyle); // 小窓へも一緒に移る
    // 幅 1280px までは公式の大きさ、それより広ければ幅に比例させ、設定の割合を掛ける。
    // 540px は公式の大きさで全部のボタンが収まる幅で、これを超える拡大はしない。
    const width = player.clientWidth;
    const auto = Math.max(1, width / 1280);
    const scale = Math.min(auto * (settings.barSize / 100), Math.max(1, width / 540));
    const below = settings.barBelow && player.dataset.mobile !== 'true';
    const css = (scale === 1 ? '' : scaledBarCss(scale)) + (below ? barBelowCss(scale) : '');
    if (barStyle.textContent !== css) barStyle.textContent = css;
    return below ? stripHeight(scale) : 6 + 60 * scale;
  }

  function scaledBarCss(scale) {
    return `
      .video-js .vjs-control-bar.vjs-control-bar { font-size: ${10 * scale}px; }
      .video-js .vjs-control-bar .vjs-quality-selector.vjs-control { width: 5em; }
      .video-js .vjs-control-bar .vjs-skip-button svg { width: 2.4em; }
      .video-js .vjs-control-bar .vjs-volume-panel .vjs-volume-control.vjs-volume-vertical { width: 3em; height: 13em; }
      .video-js .vjs-control-bar .vjs-progress-control .vjs-progress-holder { height: ${3 * scale}px; }`;
  }

  const stripHeight = (scale) => {
    const seekBarTop = 41 * scale; // 操作バーの下端から
    return Math.ceil(Math.max(46 * scale, settings.heatmap ? seekBarTop + GRAPH.height + 2 : 0)) + 4;
  };

  /** プレイヤーの下端に帯を取り、映像とコメントは残りに収める。帯の中では操作バーを隠さない */
  function barBelowCss(scale) {
    const strip = stripHeight(scale);
    const player = '.video-js.video-js';
    return `
      ${player} :is(.vjs-tech, .vjs-poster, .vjs-play-effect, [data-asobi-comments]) { bottom: auto !important; height: calc(100% - ${strip}px) !important; }
      ${player} .vjs-loading-spinner { top: calc(50% - ${strip / 2}px); }
      ${player}::before, ${player} .vjs-control-bar::before { display: none; }
      ${player} .vjs-control-bar { opacity: 1 !important; transform: none !important; pointer-events: auto !important; }`;
  }

  // ==== シークバー上のグラフ ====

  const GRAPH = { height: 32, band: 3, gap: 2, bin: 4, color: '#3987e5', fill: 'rgba(57,135,229,.7)' };

  /** 山の高さがコメントの量、下の帯が取得済みの範囲 */
  class SeekBarGraph {
    #canvas = document.createElement('canvas');
    #drawnKey = '';

    constructor() {
      this.#canvas.dataset.asobiCommentsGraph = '';
      this.#canvas.style.cssText = `position:absolute;left:0;bottom:100%;width:100%;height:${GRAPH.height}px;pointer-events:none;`;
    }

    update(video, room) {
      const bar = settings.heatmap && room && video?.duration > 0
        ? video.closest('.video-js')?.querySelector('.vjs-progress-holder') : null;
      if (!bar) { this.#canvas.remove(); return; }
      if (this.#canvas.parentNode !== bar) bar.prepend(this.#canvas); // 先頭に置き、時刻の吹き出しを隠さない
      const width = this.#canvas.clientWidth;
      const dpr = bar.ownerDocument.defaultView?.devicePixelRatio || 1;
      const key = [room.name, room.revision, video.duration, width, dpr].join();
      if (!width || key === this.#drawnKey) return;
      this.#drawnKey = key;
      this.#draw(room, video.duration, width, dpr);
    }

    #draw(room, duration, width, dpr) {
      const { height, band, gap, bin, color, fill } = GRAPH;
      this.#canvas.width = Math.round(width * dpr);
      this.#canvas.height = Math.round(height * dpr);
      const ctx = this.#canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      ctx.fillStyle = color;
      for (const [from, to] of room.ranges(duration)) {
        const x = (from / duration) * width;
        ctx.fillRect(x, height - band, Math.max(1, (to / duration) * width - x), band);
      }

      const values = room.density(duration, Math.max(1, Math.floor(Math.min(width / bin, duration / WINDOW))));
      const step = width / values.length;
      const base = height - band - gap;
      const max = Math.max(...values);
      if (!(max > 0)) return;
      ctx.fillStyle = fill;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < values.length; i++) {
        if (values[i] === null) continue;
        const first = i;
        while (i + 1 < values.length && values[i + 1] !== null) i++;
        const y = (n) => base - (values[n] / max) * (base - 1);
        const line = new Path2D();
        line.moveTo(first * step, y(first));
        for (let n = first; n <= i; n++) line.lineTo((n + 0.5) * step, y(n));
        line.lineTo((i + 1) * step, y(i));
        const area = new Path2D(line);
        area.lineTo((i + 1) * step, base);
        area.lineTo(first * step, base);
        ctx.fill(area);
        ctx.stroke(line);
      }
    }
  }

  // ==== コメント付きの小窓（Document Picture-in-Picture） ====

  class PipWindow {
    #win = null;
    #placeholder = null;
    #onMove;

    /** onMove はプレイヤーを移した直後に呼ばれる */
    constructor(onMove) { this.#onMove = onMove; }

    static get supported() { return 'documentPictureInPicture' in window; }

    get isOpen() { return this.#win !== null; }
    get window() { return this.#win || window; }

    close() { this.#win?.close(); }

    /** ページ内遷移で戻し先が無くなったら閉じる */
    closeIfOrphaned() { if (this.isOpen && !this.#placeholder.isConnected) this.close(); }

    async open(video) {
      const player = video.closest('.video-js') || video.parentElement;
      const width = Math.min(640, player.clientWidth || 640);
      const win = await documentPictureInPicture.requestWindow({ width, height: Math.round((width * 9) / 16) });
      const placeholder = document.createElement('div');
      placeholder.textContent = text('pipPlaying');
      placeholder.style.cssText = 'display:grid;place-items:center;width:100%;height:100%;background:#000;color:#aaa;';
      this.#copyStyles(win.document);

      win.addEventListener('pagehide', () => {
        if (this.#win !== win) return;
        this.#move(video, () => {
          this.#win = null;
          this.#placeholder = null;
          if (placeholder.isConnected) placeholder.replaceWith(player);
        });
      });
      this.#move(video, () => {
        this.#win = win;
        this.#placeholder = placeholder;
        player.replaceWith(placeholder);
        win.document.body.append(player);
      });
    }

    // 要素を移すと再生が止まることがあるので、再生中だったら続ける
    #move(video, relocate) {
      const wasPlaying = !video.paused;
      relocate();
      this.#onMove();
      if (wasPlaying) setTimeout(() => { if (video.paused) video.play().catch(() => {}); }, 100);
    }

    #copyStyles(doc) {
      const addStyle = (css) => {
        const style = doc.createElement('style');
        style.textContent = css;
        doc.head.append(style);
      };
      for (const sheet of document.styleSheets) {
        if (sheet === barStyle.sheet) continue; // プレイヤーと一緒に移るので、写すと設定を変えても残る
        try {
          addStyle([...sheet.cssRules].map((rule) => rule.cssText).join('\n'));
        } catch { /* 別ドメインの CSS は読めない */ }
      }
      addStyle(`
        html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: #000; }
        body > * { position: relative !important; width: 100% !important; height: 100% !important; padding: 0 !important; }`);
    }
  }

  // ==== 操作パネル ====

  const PANEL_HTML = `
    <style>
      ${GlassPanel.css}
      /* 最前面に出す透明な土台。位置は place() が操作バーに合わせる。空いている所はページの操作を通す */
      :host { position: fixed; inset: 12px; width: auto; height: auto; margin: 0; padding: 0; border: 0; overflow: visible; background: none; display: flex; flex-direction: column; align-items: flex-end; justify-content: flex-end; gap: 10px; pointer-events: none; font-size: 14px; line-height: 1.5; text-align: left; color: var(--text); }
      :host > * { pointer-events: auto; }
      #panel { display: flex; flex-direction: column; width: 340px; max-width: 100%; min-height: 0; padding: 16px 14px 14px; border-radius: 28px; }
      .head, .tabs { flex: none; }
      .pages { min-height: 0; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; border-radius: 20px; }
      .page > * + * { margin-top: 10px; }
      #notice { display: flex; align-items: center; gap: 10px; flex: none; max-width: 100%; box-sizing: border-box; padding: 6px 6px 6px 16px; border-radius: 999px; font-size: 13px; }
      #notice button { border: 0; background: var(--fill-hover); }
      #panel[hidden], #notice[hidden] { display: none; }
      .slider span { flex: none; width: 6.5em; }
      .field { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; }
      .group > * + .field { border-top: 1px solid var(--line); }
      .group > p { margin: 11px 0; }
      .group > .note { margin: -6px 0 11px; }
    </style>
    <div id="panel" class="glass" hidden>
      <div class="head"><h1 data-i18n="settings"></h1><button id="close" class="close">&#10005;</button></div>
      <div class="seg tabs">
        <button data-tab="comments" data-i18n="tabComments"></button>
        <button data-tab="bar" data-i18n="tabBar"></button>
        <button data-tab="save" data-i18n="tabSave"></button>
        <button data-tab="general" data-i18n="tabGeneral"></button>
      </div>
      <div class="pages">
        <div class="page" data-page="comments">
          <div class="group">
            <label class="row"><input type="checkbox" data-key="enabled"><span data-i18n="enabled"></span></label>
          </div>
          <div class="group">
            <label class="slider"><span data-i18n="size"></span><input type="range" min="3" max="10" step="0.5" data-key="size" data-unit="percent"><output></output></label>
            <label class="slider"><span data-i18n="opacity"></span><input type="range" min="20" max="100" step="5" data-key="opacity" data-unit="percent"><output></output></label>
            <label class="row"><input type="checkbox" data-key="colors"><span data-i18n="colors"></span></label>
          </div>
          <div class="group">
            <label class="slider"><span data-i18n="duration"></span><input type="range" min="3" max="12" step="0.5" data-key="duration" data-unit="seconds"><output></output></label>
            <label class="slider"><span data-i18n="area"></span><input type="range" min="25" max="100" step="5" data-key="area" data-unit="percent"><output></output></label>
          </div>
        </div>
        <div class="page" data-page="bar">
          <div class="group">
            <label class="row"><input type="checkbox" data-key="barBelow"><span data-i18n="barBelow"></span></label>
            <label class="slider"><span data-i18n="barSize"></span><input type="range" min="70" max="200" step="10" data-key="barSize" data-unit="percent"><output></output></label>
          </div>
          <div class="group">
            <label class="row"><input type="checkbox" data-key="heatmap"><span data-i18n="heatmap"></span></label>
          </div>
        </div>
        <div class="page" data-page="save">
          <div class="group">
            <p id="stat"></p>
            <p class="note" data-i18n="note"></p>
          </div>
          <div class="group">
            <label class="field"><span data-i18n="format"></span><select id="format"><option value="json">JSON</option><option value="csv">CSV</option><option value="xml" data-i18n="xml"></option></select></label>
            <div class="acts field"><button id="save" data-i18n="save"></button><button id="clear" data-i18n="clear"></button></div>
          </div>
        </div>
        <div class="page" data-page="general">
          <div class="group">
            <label class="row"><input type="checkbox" data-key="resume"><span data-i18n="resume"></span></label>
          </div>
          <div class="group">
            <label class="field"><span data-i18n="lang"></span><select data-key="lang"><option value="auto" data-i18n="langAuto"></option><option value="ja">日本語</option><option value="en">English</option></select></label>
          </div>
          <footer>v${VERSION}</footer>
        </div>
      </div>
    </div>
    <div id="notice" class="glass" role="status" hidden><span id="resumed"></span><button id="restart" class="pill" data-i18n="restart"></button></div>`;

  const icon = (paths) => `<svg viewBox="0 0 24 24" style="display:block;width:1.9em;height:1.9em;margin:auto" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    settings: icon('<path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-4 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M7.5 8.7h9M7.5 12.3h6"/>'),
    pip: icon('<path d="M21 10V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h4"/><rect x="12" y="13" width="10" height="7.5" rx="1.5"/><path d="M6.5 8.2h8M6.5 11.4h3"/>'),
  };

  /** 公式の操作バーに並べるボタン。見た目は video.js のクラスに任せる */
  function controlButton(name, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'vjs-control vjs-button';
    button.dataset.asobiCommentsButton = name;
    button.style.cursor = 'pointer';
    button.innerHTML = ICONS[name];
    button.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
    button.addEventListener('keydown', (ev) => ev.stopPropagation());
    return button;
  }

  function setLabel(button, label) {
    button.title = label;
    button.ariaLabel = label;
  }

  class Panel {
    #host = document.createElement('div');
    #root = this.#host.attachShadow({ mode: 'open' });
    #settingsButton = controlButton('settings', () => this.#toggle());
    #pipButton;
    #getStat;
    #pipOpen = false;
    #noticeTimer = 0;
    #barHeight = 0;
    #raisedOver = null;

    /** getStat は { size, coverage, saveFailed } を、動画がなければ null を返す */
    constructor({ getStat, onChange, onSave, onClear, onPip, onRestart }) {
      this.#getStat = getStat;
      this.#host.dataset.asobiCommentsPanel = '';
      this.#host.popover = 'manual';
      // プレイヤーの子になるので、再生切替やショートカットに伝えない
      for (const type of ['click', 'dblclick', 'keydown']) this.#host.addEventListener(type, (ev) => ev.stopPropagation());

      this.#root.innerHTML = PANEL_HTML;
      for (const input of this.#root.querySelectorAll('[data-key]')) {
        this.#bindSetting(input);
        input.addEventListener('input', onChange);
      }
      GlassPanel.bindTabs(this.#root, 'comments');
      this.#$('close').onclick = () => { this.#toggle(); this.#settingsButton.focus(); };
      this.#$('save').onclick = () => onSave(this.#$('format').value);
      this.#$('clear').onclick = onClear;
      this.#$('restart').onclick = () => { this.#$('notice').hidden = true; onRestart(); };
      this.#pipButton = controlButton('pip', onPip);
      this.#pipButton.hidden = !PipWindow.supported;
      this.#settingsButton.ariaExpanded = 'false';
      this.#showTexts();
    }

    #$(id) { return this.#root.getElementById(id); }

    mount(video, barHeight) {
      this.#barHeight = barHeight;
      const player = video.closest('.video-js');
      const bar = player?.querySelector('.vjs-control-bar');
      if (!bar) { this.unmount(); return; }
      if (this.#host.parentNode !== player) player.append(this.#host);
      this.#raise();
      this.place();
      if (this.#settingsButton.parentNode === bar) return;
      const fullscreen = bar.querySelector(':scope > .vjs-fullscreen-control');
      for (const button of [this.#settingsButton, this.#pipButton]) bar.insertBefore(button, fullscreen);
    }

    // プレイヤーの外側にはみ出した分は公式の枠に切り取られるので、popover で最前面に出す。
    // 全画面になると後から全画面側が上に来るので、出し直す。
    #raise() {
      const { fullscreenElement } = this.#host.ownerDocument;
      const isOpen = this.#host.matches(':popover-open');
      if (isOpen && fullscreenElement === this.#raisedOver) return;
      if (isOpen) this.#host.hidePopover();
      this.#host.showPopover();
      this.#raisedOver = fullscreenElement;
    }

    /** 操作バーの上に合わせる。ページのスクロールにも付いていくよう、描画のたびに呼ばれる */
    place() {
      // 操作バーに被せてよいのは、これだけの高さも取れないときだけ
      const needed = (this.#$('panel').hidden ? 0 : 220) + (this.#$('notice').hidden ? 0 : 60);
      if (!this.#host.isConnected || !needed) return;
      const { clientWidth, clientHeight } = this.#host.ownerDocument.documentElement;
      const player = this.#host.parentNode.getBoundingClientRect();
      const right = Math.max(12, clientWidth - player.right + 12);
      const above = clientHeight - player.bottom + this.#barHeight + 10;
      const bottom = Math.max(12, Math.min(above, clientHeight - 12 - needed));
      const inset = `12px ${Math.round(right)}px ${Math.round(bottom)}px 12px`;
      if (this.#host.style.inset !== inset) this.#host.style.inset = inset;
    }

    unmount() {
      for (const el of [this.#host, this.#settingsButton, this.#pipButton]) el.remove();
    }

    refresh({ pipOpen }) {
      this.#pipOpen = pipOpen;
      this.#showPipLabel();
      if (!this.#$('panel').hidden) this.refreshStat();
    }

    showResumed(time) {
      this.#$('resumed').textContent = text('resumed')(formatTime(time));
      this.#$('notice').hidden = false;
      this.place();
      clearTimeout(this.#noticeTimer);
      this.#noticeTimer = setTimeout(() => { this.#$('notice').hidden = true; }, 10000);
    }

    refreshStat() {
      const stat = this.#getStat();
      if (!stat) return;
      this.#$('stat').textContent = text('count')(stat.size.toLocaleString())
        + (stat.coverage === null ? '' : text('coverage')((stat.coverage * 100).toFixed(1)))
        + (stat.saveFailed ? text('saveFailed') : '');
      this.#$('save').disabled = stat.size === 0;
    }

    #toggle() {
      const panel = this.#$('panel');
      panel.hidden = !panel.hidden;
      this.#settingsButton.ariaExpanded = String(!panel.hidden);
      this.place();
      this.refreshStat();
    }

    #showPipLabel() { setLabel(this.#pipButton, text(this.#pipOpen ? 'pipClose' : 'pipOpen')); }

    #showTexts() {
      this.#host.lang = language();
      for (const el of this.#root.querySelectorAll('[data-i18n]')) el.textContent = text(el.dataset.i18n);
      for (const input of this.#root.querySelectorAll('[data-unit]')) this.#showValue(input);
      this.#$('close').ariaLabel = text('close');
      setLabel(this.#settingsButton, text('settings'));
      this.#showPipLabel();
      this.refreshStat();
    }

    #showValue(input) {
      const value = settings[input.dataset.key];
      input.nextElementSibling.textContent = value + text(input.dataset.unit);
      input.style.setProperty('--pos', `${((value - input.min) / (input.max - input.min)) * 100}%`);
    }

    #bindSetting(input) {
      const { key } = input.dataset;
      if (input.type === 'checkbox') {
        input.checked = settings[key];
        input.oninput = () => changeSetting(key, input.checked);
      } else if (input.type === 'range') {
        input.value = settings[key];
        input.oninput = () => { changeSetting(key, Number(input.value)); this.#showValue(input); };
      } else {
        input.value = settings[key];
        input.oninput = () => { changeSetting(key, input.value); this.#showTexts(); };
      }
    }
  }

  // ==== 全体のつなぎ。状態を書き換えるのはここだけ ====

  let room = null;
  let roomPath = '';
  let video = null;
  let loopId = 0;
  let resumeAt = null; // まだ反映していない前回の位置

  const db = new Database();
  const positions = new Positions(localStorage);
  const overlay = new Overlay();
  const graph = new SeekBarGraph();
  const pip = new PipWindow(() => { sync(); startLoop(); });
  const panel = new Panel({ getStat: currentStat, onChange: () => sync(), onSave: save, onClear: clear, onPip: togglePip, onRestart: () => seek(0) });

  function enterRoom(name) {
    if (room?.name !== name) {
      room = new Room(name, db);
      overlay.reset();
      resumeAt = settings.resume ? positions.get(name) : null;
      setTimeout(resume, 0); // 公式の再生処理が終わってから動かす
    }
    roomPath = location.pathname;
    const target = room;
    return (start, entries) => {
      const fresh = target.add(start, entries);
      if (target === room) overlay.addLate(fresh);
    };
  }

  /** 公式のシークバーと同じく、止めてから動かす。再生し直すことで公式側もコメントを取り直す */
  function seek(time) {
    const wasPlaying = !video.paused;
    if (wasPlaying) video.pause();
    video.currentTime = time;
    if (wasPlaying) video.play().catch(() => {});
  }

  function resume() {
    if (resumeAt === null || !room || !video || !(video.duration > 0)) return;
    const time = resumeAt;
    resumeAt = null;
    // 自分でシークしてから再生したときは邪魔しない
    if (video.currentTime > 10 || time > video.duration - TAIL) return;
    seek(time);
    panel.showResumed(time);
  }

  function savePosition() {
    if (room && video && !video.paused && resumeAt === null) positions.save(room.name, video.currentTime, video.duration);
  }

  function findVideo(doc) {
    const area = (v) => v.clientWidth * v.clientHeight;
    const inPlayer = doc.querySelectorAll('.video-js video');
    const candidates = inPlayer.length ? inPlayer : doc.querySelectorAll('video');
    return [...candidates].sort((a, b) => area(b) - area(a))[0] || null;
  }

  /** ページ内遷移やプレイヤーの作り直しに追従する */
  function sync() {
    if (room && roomPath !== location.pathname) {
      room = null;
      resumeAt = null;
      overlay.reset();
    }
    pip.closeIfOrphaned();
    const found = findVideo(pip.window.document);
    if (found !== video) {
      video = found;
      overlay.reset();
    }
    overlay.mount(video);
    const barHeight = styleControlBar(room && video);
    graph.update(video, room);
    resume();
    savePosition();
    if (room && video) panel.mount(video, barHeight); else panel.unmount();
    panel.refresh({ pipOpen: pip.isOpen });
  }

  /** 裏に回ったタブでは requestAnimationFrame が止まるので、見えている側のウィンドウで回す */
  function startLoop() {
    const id = ++loopId;
    const win = pip.window;
    const tick = () => {
      if (id !== loopId) return;
      try {
        overlay.draw(video, room);
        panel.place();
      } catch (e) { warn('描画エラー', e); }
      win.requestAnimationFrame(tick);
    };
    win.requestAnimationFrame(tick);
  }

  function currentStat() {
    return room && { size: room.size, coverage: room.coverage(video?.duration), saveFailed: room.saveFailed };
  }

  function save(format) {
    const { type, serialize } = FORMATS[format];
    const meta = { room: room.name, exportedAt: new Date().toISOString(), coverage: room.coverage(video?.duration) };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([serialize(room.sorted(), meta)], { type: `${type};charset=utf-8` }));
    link.download = `${room.name}_comments.${format}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  async function clear() {
    if (!confirm(text('confirmClear'))) return;
    await room.clear();
    overlay.reset();
    panel.refreshStat();
  }

  async function togglePip() {
    if (pip.isOpen) { pip.close(); return; }
    if (!video) return;
    try {
      await pip.open(video);
    } catch (e) {
      warn('小窓を開けません', e);
      alert(text('pipFailed')(e.message));
    }
  }

  watchArchive(enterRoom);
  setInterval(sync, 1000);
  document.addEventListener('fullscreenchange', sync);
  window.addEventListener('pagehide', savePosition);
  startLoop();
})();
