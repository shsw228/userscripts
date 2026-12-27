// ==UserScript==
// @name         X Enhancer
// @name:en      X Enhancer
// @namespace    https://github.com/shsw228/userscripts/
// @version      1.6.0
// @description  x.com のツイート画像・動画サムネイルを自動でマスクし、ワンタップで個別に表示する。TL ではサムネイルごと畳むかを設定で選べ、個別ツイートでは常にサムネイルを表示する。非公式のスクリプト。
// @description:en Auto-mask photo/video thumbnails on x.com; tap once to reveal each one. Unofficial.
// @author       shsw228
// @match        https://x.com/*
// @match        https://mobile.x.com/*
// @match        https://twitter.com/*
// @match        https://mobile.twitter.com/*
// @run-at       document-start
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @homepageURL  https://github.com/shsw228/userscripts/
// @downloadURL  https://raw.githubusercontent.com/shsw228/userscripts/main/x/enhancer.user.js
// @updateURL    https://raw.githubusercontent.com/shsw228/userscripts/main/x/enhancer.user.js
// @noframes
// @license      MIT
// ==/UserScript==

/* eslint-disable no-empty */
(() => {
  'use strict';

  const VERSION = typeof GM_info === 'object' && GM_info.script ? GM_info.script.version : '?';
  const CFG_KEY = 'xImageMask.config.v1';

  /* ------------------------------------------------------------------ *
   * 設定
   * ------------------------------------------------------------------ */

  const DEFAULTS = {
    enabled: true,          // マスク全体の ON/OFF
    hideThumbTL: true,      // TL ではサムネイル自体を畳む
    badgeSize: 'xs',        // 畳んだときの印の大きさ: 'dot' | 'xs' | 'sm' | 'md'
    statusReveal: false,    // 個別ツイートでは最初からマスクしない
    expandReveals: false,   // 畳んだバーのタップで画像まで一気に表示
    revealWholeTweet: false,// 1 枚タップでそのツイートの画像を全部表示
    maskVideo: true,        // 動画・GIF のサムネイルもマスク
    maskCard: true,         // リンクカードの画像もマスク
    maskStyle: 'blur',      // 'blur' | 'solid'
    blur: 24,               // ぼかし強度 (px)
    showFab: true,          // 画面上の丸ボタンを表示
  };

  const BADGE_SIZES = ['dot', 'xs', 'sm', 'md'];

  const hasGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';

  function loadCfg() {
    let raw = null;
    try { raw = hasGM ? GM_getValue(CFG_KEY, null) : localStorage.getItem(CFG_KEY); } catch (e) {}
    let saved = {};
    if (raw) { try { saved = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) {} }
    const cfg = Object.assign({}, DEFAULTS, saved && typeof saved === 'object' ? saved : {});
    cfg.blur = Math.min(60, Math.max(4, Number(cfg.blur) || DEFAULTS.blur));
    if (cfg.maskStyle !== 'solid') cfg.maskStyle = 'blur';
    if (BADGE_SIZES.indexOf(cfg.badgeSize) < 0) cfg.badgeSize = DEFAULTS.badgeSize;
    return cfg;
  }

  function saveCfg() {
    const json = JSON.stringify(cfg);
    try {
      if (hasGM) GM_setValue(CFG_KEY, json);
      else localStorage.setItem(CFG_KEY, json);
    } catch (e) {}
  }

  let cfg = loadCfg();

  /* ------------------------------------------------------------------ *
   * i18n
   * ------------------------------------------------------------------ */

  const I18N = {
    ja: {
      tapToShow: 'タップで表示',
      barPhoto: n => (n > 1 ? `画像 ${n}` : '画像'),
      barVideo: '動画',
      barCard: 'リンク画像',
      barMedia: n => `メディア ${n}`,
      title: 'X Enhancer',
      sectionMask: 'マスク',
      sectionTl: 'タイムライン',
      sectionTap: 'タップの挙動',
      sectionUi: '表示',
      enabled: 'マスクを有効にする',
      maskVideo: '動画・GIF もマスクする',
      maskCard: 'リンクカードの画像もマスクする',
      maskStyle: 'マスクの見え方',
      styleBlur: 'ぼかし',
      styleSolid: '塗りつぶし',
      blur: 'ぼかしの強さ',
      hideThumbTL: 'TL ではサムネイルごと畳む',
      hideThumbTLNote: '個別ツイートを開いたときは常にサムネイルを表示します。',
      badgeSize: '畳んだときの印',
      badgeDot: '点',
      badgeXs: '極小',
      badgeSm: '小',
      badgeMd: '標準',
      statusReveal: '個別ツイートでは最初から画像を表示',
      expandReveals: '畳んだバーのタップで画像まで表示',
      expandRevealsNote: 'オフのときはバーをタップするとマスクしたサムネイルが開き、もう一度タップで画像が出ます。',
      revealWholeTweet: '1 枚タップでツイート内の画像を全部表示',
      showFab: '画面の丸ボタンを表示する',
      showFabNote: '隠した場合はブラウザ拡張のメニューから開けます。',
      revealAll: 'いま画面にある画像をすべて表示',
      resetReveal: 'マスクし直す',
      close: '閉じる',
      menuOpen: '設定を開く',
      menuToggle: 'マスクの ON/OFF',
      menuReset: 'マスクし直す',
      footer: v => `v${v} · 設定はこの端末にだけ保存されます`,
    },
    en: {
      tapToShow: 'Tap to show',
      barPhoto: n => (n > 1 ? `${n} photos` : 'Photo'),
      barVideo: 'Video',
      barCard: 'Link image',
      barMedia: n => `${n} media`,
      title: 'X Enhancer',
      sectionMask: 'Mask',
      sectionTl: 'Timeline',
      sectionTap: 'Tap behaviour',
      sectionUi: 'Interface',
      enabled: 'Enable masking',
      maskVideo: 'Mask video / GIF thumbnails',
      maskCard: 'Mask link card images',
      maskStyle: 'Mask appearance',
      styleBlur: 'Blur',
      styleSolid: 'Solid',
      blur: 'Blur strength',
      hideThumbTL: 'Collapse thumbnails on the timeline',
      hideThumbTLNote: 'Thumbnails are always shown once you open a single tweet.',
      badgeSize: 'Collapsed marker',
      badgeDot: 'Dot',
      badgeXs: 'XS',
      badgeSm: 'S',
      badgeMd: 'M',
      statusReveal: 'Show images unmasked on single tweets',
      expandReveals: 'Tapping the bar also reveals the images',
      expandRevealsNote: 'When off, the bar opens the masked thumbnails and a second tap reveals the image.',
      revealWholeTweet: 'One tap reveals every image in that tweet',
      showFab: 'Show the on-screen button',
      showFabNote: 'If hidden, open it from the userscript manager menu.',
      revealAll: 'Reveal everything on screen',
      resetReveal: 'Mask everything again',
      close: 'Close',
      menuOpen: 'Open settings',
      menuToggle: 'Toggle masking',
      menuReset: 'Mask everything again',
      footer: v => `v${v} · settings stay on this device`,
    },
  };

  function langKey() {
    const l = (document.documentElement.getAttribute('lang') || navigator.language || 'ja').toLowerCase();
    return l.startsWith('ja') ? 'ja' : 'en';
  }
  let LANG = 'ja';
  function t(key, ...args) {
    const table = I18N[LANG] || I18N.ja;
    const v = table[key] != null ? table[key] : I18N.ja[key];
    return typeof v === 'function' ? v(...args) : v;
  }

  /* ------------------------------------------------------------------ *
   * セレクタ
   * ------------------------------------------------------------------ */

  // 動画も GIF も tweetPhoto の中に入る（videoPlayer は現行の x.com には無い）ので、
  // 種別は DOM を見て data-xim-kind に焼く。
  const SEL_PHOTO = '[data-testid="tweetPhoto"]';
  const SEL_VIDEO = '[data-testid="videoPlayer"]';
  const SEL_CARD  = '[data-testid="card.layoutLarge.media"], [data-testid="card.layoutSmall.media"]';
  const SEL_SCAN  = SEL_PHOTO + ', ' + SEL_VIDEO + ', ' + SEL_CARD;
  const SEL_VIDEO_HINT = '[data-testid="previewInterstitial"], [data-testid="playButton"], img[src*="video_thumb"], div[style*="video_thumb"]';

  // 「マスクしない」領域。写真ビューアや投稿画面は自分で開いたものなので触らない。
  const SEL_EXEMPT = '[aria-modal="true"], [data-testid="attachments"], [data-testid="DMDrawer"]';

  // メディアの外枠を探すとき、ここに挙げた要素を含む親までは登らない。
  const SEL_STOP = [
    '[data-testid="tweetText"]',
    '[data-testid="User-Name"]',
    '[data-testid="socialContext"]',
    '[data-testid="birdwatch-pivot"]',
    '[role="group"]',
    'time',
  ].join(', ');

  // 動画マスクを切ったときだけ tweetPhoto から動画を除く。
  // 打ち消し規則を足すより、はじめから当てない方が元のレイアウトを壊さない。
  const MEDIA_GROUPS = [
    { html: '[data-xim-video="1"]', sel: SEL_PHOTO, extra: '' },
    { html: '[data-xim-video="0"]', sel: SEL_PHOTO, extra: ':not([data-xim-kind="video"])' },
    { html: '[data-xim-video="1"]', sel: SEL_VIDEO, extra: '' },
    { html: '[data-xim-card="1"]',  sel: SEL_CARD,  extra: '' },
  ];

  function kindOf(el) {
    if (el.matches(SEL_CARD)) return 'card';
    if (el.matches(SEL_VIDEO) || el.querySelector(SEL_VIDEO_HINT)) return 'video';
    return 'photo';
  }

  function isMaskTarget(el) {
    const kind = el.getAttribute('data-xim-kind') || kindOf(el);
    if (kind === 'card') return cfg.maskCard;
    if (kind === 'video') return cfg.maskVideo;
    return true;
  }

  /* ------------------------------------------------------------------ *
   * CSS
   * ------------------------------------------------------------------ */

  // html 側の属性で ON/OFF を切り替えるので、設定変更で CSS を組み直す必要はない。
  function rules(htmlExtra, tail, body) {
    const out = [];
    for (const g of MEDIA_GROUPS) {
      const head = `html[data-xim="1"]${g.html}${htmlExtra}`;
      for (const s of g.sel.split(',')) {
        out.push(`${head} ${s.trim()}${g.extra}:not([data-xim-ok])${tail}`);
      }
    }
    return `${out.join(',\n')} {\n${body}\n}`;
  }

  const INNER = ' :is(img, video, canvas, div[style*="background-image"])';
  const EXEMPT_HEAD = 'html[data-xim][data-xim-page][data-xim-style][data-xim-collapse]';

  function buildCss() {
    return [
      ':root { --xim-blur: 24px; --xim-hint: "タップで表示"; }',

      // 畳んだ印の寸法。html[data-xim-badge] で丸ごと差し替える。
      [
        // 印が小さいほど上下の余白を厚くして、押せる高さは 22〜28px に揃える。
        ':root { --xim-badge-fs: 9px; --xim-badge-py: 1px; --xim-badge-px: 6px; --xim-badge-tap: 4px; --xim-badge-dot: 0px; }',
        'html[data-xim-badge="dot"] { --xim-badge-fs: 0px; --xim-badge-py: 0px; --xim-badge-px: 0px; --xim-badge-tap: 8px; --xim-badge-dot: 6px; }',
        'html[data-xim-badge="xs"]  { --xim-badge-fs: 9px;  --xim-badge-py: 1px; --xim-badge-px: 6px;  --xim-badge-tap: 4px; --xim-badge-dot: 0px; }',
        'html[data-xim-badge="sm"]  { --xim-badge-fs: 10px; --xim-badge-py: 2px; --xim-badge-px: 8px;  --xim-badge-tap: 3px; --xim-badge-dot: 0px; }',
        'html[data-xim-badge="md"]  { --xim-badge-fs: 11px; --xim-badge-py: 3px; --xim-badge-px: 10px; --xim-badge-tap: 2px; --xim-badge-dot: 0px; }',
      ].join('\n'),

      // マスク対象のコンテナ
      // position は絶対に触らない。x.com の tweetPhoto は position:absolute で
      // 中身も absolute なので、relative を強制すると高さが 0 に潰れて画像が消える。
      rules('', '', [
        '  overflow: hidden !important;',
        '  background-color: #16181c !important;',
      ].join('\n')),

      // ::after の基準が要るのは元が static のときだけ。JS が判定して印を付ける。
      'html[data-xim="1"] [data-xim-rel] { position: relative !important; }',

      // 中身をぼかす
      rules('', INNER, [
        '  filter: blur(var(--xim-blur)) saturate(.5) contrast(.9) !important;',
        '  transform: scale(1.15) !important;',
      ].join('\n')),

      // かぶせるヒント
      rules('', '::after', [
        '  content: var(--xim-hint);',
        '  position: absolute; inset: 0; z-index: 3;',
        '  display: flex; align-items: center; justify-content: center;',
        '  box-sizing: border-box; padding: 0 8px; text-align: center;',
        '  background: rgba(0,0,0,.30);',
        '  color: #fff; font: 600 12px/1.3 -apple-system, BlinkMacSystemFont, "Hiragino Sans", system-ui, sans-serif;',
        '  letter-spacing: .02em; text-shadow: 0 1px 3px rgba(0,0,0,.75);',
        '  pointer-events: none;',
      ].join('\n')),

      // 塗りつぶしモード
      rules('[data-xim-style="solid"]', INNER, '  opacity: 0 !important;'),
      rules('[data-xim-style="solid"]', '::after', '  background: #1c1f23 !important;'),

      // TL でサムネイルごと畳む。
      // 中身を display:none にして高さ・幅の指定を外すと、箱はラベルの大きさまで縮む。
      // 帯を敷くより、あることだけ分かる小さなバッジのほうが邪魔にならない。
      [
        // 外側は見た目を持たず、上下の余白でタップ領域だけ確保する。
        // 見える丸は ::after 側。こうすると印を小さくしても押せる範囲が残る。
        'html[data-xim="1"][data-xim-collapse="1"] [data-xim-root]:not([data-xim-open]) {',
        '  display: block !important;',
        '  width: -moz-max-content !important; width: max-content !important;',
        '  max-width: 100% !important;',
        '  height: auto !important; min-height: 0 !important; max-height: none !important;',
        '  padding: var(--xim-badge-tap) 8px var(--xim-badge-tap) 0 !important;',
        '  margin: 2px 0 0 !important;',
        '  overflow: visible !important;',
        '  box-sizing: content-box !important;',
        '  border: 0 !important;',
        '  background: transparent !important;',
        '  cursor: pointer;',
        '}',
      ].join('\n'),
      [
        'html[data-xim="1"][data-xim-collapse="1"] [data-xim-root]:not([data-xim-open]) > * {',
        '  display: none !important;',
        '}',
      ].join('\n'),
      [
        'html[data-xim="1"][data-xim-collapse="1"] [data-xim-root]:not([data-xim-open])::after {',
        '  content: attr(data-xim-label) !important;',
        // 外枠がメディア要素そのものになることがある。その場合はマスク側の
        // ::after（position:absolute; inset:0）が残って箱が潰れるので明示的に戻す。
        '  position: static !important; inset: auto !important; z-index: auto !important;',
        '  display: block !important;',
        '  padding: var(--xim-badge-py) var(--xim-badge-px) !important;',
        '  border: 1px solid rgba(120,132,145,.4) !important;',
        '  border-radius: 999px !important;',
        '  background: transparent !important;',
        '  text-shadow: none !important;',
        '  white-space: nowrap;',
        '  color: rgba(180,192,205,.85) !important;',
        '  font: 500 var(--xim-badge-fs)/1.45 -apple-system, BlinkMacSystemFont, "Hiragino Sans", system-ui, sans-serif !important;',
        '  pointer-events: none;',
        '}',
      ].join('\n'),

      // 点だけのモード
      [
        'html[data-xim="1"][data-xim-collapse="1"][data-xim-badge="dot"] [data-xim-root]:not([data-xim-open])::after {',
        '  content: "" !important;',
        '  width: var(--xim-badge-dot) !important;',
        '  height: var(--xim-badge-dot) !important;',
        '  border: 0 !important;',
        '  border-radius: 50% !important;',
        '  background: rgba(150,164,178,.75) !important;',
        '}',
      ].join('\n'),

      // 写真ビューア・投稿画面などは素通し。
      // html 側の属性を並べて詳細度をマスク規則より高くしてある（最後に置くだけでは足りない）。
      [
        `${EXEMPT_HEAD} :is(${SEL_EXEMPT}) :is(${SEL_SCAN})${INNER} {`,
        '  filter: none !important; transform: none !important; opacity: 1 !important;',
        '}',
        `${EXEMPT_HEAD} :is(${SEL_EXEMPT}) :is(${SEL_SCAN})::after {`,
        '  display: none !important; content: none !important;',
        '}',
      ].join('\n'),
    ].join('\n\n');
  }

  function injectCss() {
    if (document.getElementById('xim-style')) return;
    const st = document.createElement('style');
    st.id = 'xim-style';
    st.textContent = buildCss();
    (document.head || document.documentElement).appendChild(st);
  }

  /* ------------------------------------------------------------------ *
   * ページ種別と html 属性
   * ------------------------------------------------------------------ */

  const RE_STATUS = /^\/(?:i\/)?[^/]+\/status\/\d+/;

  function isStatusPage() { return RE_STATUS.test(location.pathname); }
  function isComposePage() { return location.pathname.startsWith('/compose'); }

  function maskingOn() {
    if (!cfg.enabled) return false;
    if (isComposePage()) return false;
    if (isStatusPage() && cfg.statusReveal) return false;
    return true;
  }
  function collapseOn() { return maskingOn() && cfg.hideThumbTL && !isStatusPage(); }

  function applyRootAttrs() {
    const h = document.documentElement;
    LANG = langKey();
    h.setAttribute('data-xim', maskingOn() ? '1' : '0');
    h.setAttribute('data-xim-page', isStatusPage() ? 'status' : 'tl');
    h.setAttribute('data-xim-collapse', collapseOn() ? '1' : '0');
    h.setAttribute('data-xim-video', cfg.maskVideo ? '1' : '0');
    h.setAttribute('data-xim-card', cfg.maskCard ? '1' : '0');
    h.setAttribute('data-xim-style', cfg.maskStyle);
    h.setAttribute('data-xim-badge', cfg.badgeSize);
    h.style.setProperty('--xim-blur', cfg.blur + 'px');
    h.style.setProperty('--xim-hint', JSON.stringify(t('tapToShow')));
  }

  /* ------------------------------------------------------------------ *
   * メディアの識別と外枠
   * ------------------------------------------------------------------ */

  const revealedMedia = new Set(); // 表示済みメディアのキー（リロードで消える）
  const openedRoots = new Set();   // 展開済みの外枠のキー

  function pathOf(url) {
    if (!url) return null;
    try { return new URL(url, location.href).pathname; } catch (e) { return url; }
  }

  function statusIdOf(el) {
    const art = el.closest('article');
    if (!art) return null;
    const a = art.querySelector('a[href*="/status/"]');
    if (!a) return null;
    const m = /\/status\/(\d+)/.exec(a.getAttribute('href') || '');
    return m ? m[1] : null;
  }

  function mediaKey(el) {
    const img = el.querySelector('img[src]');
    if (img && img.getAttribute('src')) return 'i:' + pathOf(img.getAttribute('src'));
    const vid = el.querySelector('video[poster]');
    if (vid && vid.getAttribute('poster')) return 'p:' + pathOf(vid.getAttribute('poster'));
    const bg = el.querySelector('div[style*="background-image"]');
    if (bg) {
      const m = /url\(["']?(.*?)["']?\)/.exec(bg.getAttribute('style') || '');
      if (m) return 'b:' + pathOf(m[1]);
    }
    const sid = statusIdOf(el);
    if (sid) {
      const art = el.closest('article');
      const all = art ? Array.from(art.querySelectorAll(SEL_SCAN)) : [el];
      return 's:' + sid + '#' + Math.max(0, all.indexOf(el));
    }
    return null;
  }

  // メディア以外の文字を含むか。ALT バッジなどメディアの内側の文字は数えない。
  // textContent の比較だと、兄弟に ALT が付いているだけで登るのをやめてしまう。
  function hasForeignText(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !n.nodeValue.trim()) continue;
      const owner = n.parentElement;
      if (owner && owner.closest(SEL_SCAN)) continue;
      return true;
    }
    return false;
  }

  // メディアだけを含む一番外側の箱を探す。ここを畳むと画像 4 枚でも印は 1 つになり、
  // 比率を作っている箱ごと消えるので画像分の空白も残らない。
  // x.com は画像から外側のコンテナまで 10 段以上あるので、登る回数をケチらない。
  const rootCache = new WeakMap();
  function mediaRootOf(el) {
    const cached = rootCache.get(el);
    if (cached && cached.isConnected && cached.contains(el)) return cached;
    const art = el.closest('article');
    let node = el;
    if (art) {
      for (let i = 0; i < 24; i++) {
        const p = node.parentElement;
        if (!p || p === art || p === document.body) break;
        if (p.querySelector(SEL_STOP)) break;
        if (hasForeignText(p)) break;
        node = p;
      }
    }
    rootCache.set(el, node);
    return node;
  }

  function itemsIn(root) {
    const list = Array.from(root.querySelectorAll(SEL_SCAN));
    if (root.matches(SEL_SCAN)) list.unshift(root);
    return list.filter(isMaskTarget);
  }

  function labelFor(root) {
    const items = itemsIn(root);
    const by = k => items.filter(e => (e.getAttribute('data-xim-kind') || kindOf(e)) === k).length;
    const photos = by('photo'), videos = by('video'), cards = by('card');
    const total = items.length;
    if (!total) return t('tapToShow');
    if (photos === total) return t('barPhoto', photos);
    if (videos === total) return t('barVideo');
    if (cards === total) return t('barCard');
    return t('barMedia', total);
  }

  /* ------------------------------------------------------------------ *
   * 走査
   * ------------------------------------------------------------------ */

  function isExempt(el) { return !!el.closest(SEL_EXEMPT); }

  // 元が static の箱だけ relative にする。要素ごとに一度だけ測る。
  const relChecked = new WeakSet();
  function ensureRel(el) {
    if (relChecked.has(el)) return;
    relChecked.add(el);
    try {
      if (getComputedStyle(el).position === 'static') el.setAttribute('data-xim-rel', '');
    } catch (e) {}
  }

  function sweep() {
    if (!maskingOn()) return;
    let nodes;
    try { nodes = document.querySelectorAll(SEL_SCAN); } catch (e) { return; }
    const roots = new Set();
    for (const el of nodes) {
      if (isExempt(el)) continue;
      const kind = kindOf(el);
      if (el.getAttribute('data-xim-kind') !== kind) el.setAttribute('data-xim-kind', kind);
      if (!isMaskTarget(el)) continue;
      ensureRel(el);
      const key = mediaKey(el);
      if (key && revealedMedia.has(key)) el.setAttribute('data-xim-ok', '');
      const root = mediaRootOf(el);
      if (root) roots.add(root);
    }
    // 入れ子になった外枠は外側だけ残す。内側を畳んでも外の箱が高さを持ったままになる。
    if (roots.size > 1) {
      for (const r of roots) {
        for (const other of roots) {
          if (other !== r && other.contains(r)) { roots.delete(r); break; }
        }
      }
    }

    // 対象から外れた外枠の印を落とす（動画マスクを切ったのにバーが残るのを防ぐ）
    for (const stale of document.querySelectorAll('[data-xim-root]')) {
      if (roots.has(stale)) continue;
      stale.removeAttribute('data-xim-root');
      stale.removeAttribute('data-xim-label');
      stale.removeAttribute('data-xim-open');
    }
    for (const root of roots) {
      ensureRel(root);
      const label = labelFor(root);
      if (root.getAttribute('data-xim-label') !== label) root.setAttribute('data-xim-label', label);
      if (!root.hasAttribute('data-xim-root')) root.setAttribute('data-xim-root', '');
      const rk = rootKey(root);
      if (rk && openedRoots.has(rk)) root.setAttribute('data-xim-open', '');
    }
  }

  function rootKey(root) {
    const first = itemsIn(root)[0];
    return first ? mediaKey(first) : null;
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    const run = () => { if (!queued) return; queued = false; placeFab(); sweep(); };
    // 描画待ちが基本。ただしタブが裏に回ると rAF は止まるので保険を挟む。
    requestAnimationFrame(run);
    setTimeout(run, 250);
  }

  function startObserver() {
    const mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'poster'],
    });
  }

  /* ------------------------------------------------------------------ *
   * タップ
   * ------------------------------------------------------------------ */

  function revealMedia(el) {
    el.setAttribute('data-xim-ok', '');
    const key = mediaKey(el);
    if (key) revealedMedia.add(key);
  }

  function revealAllIn(scope) {
    itemsIn(scope).forEach(revealMedia);
  }

  function openRoot(root) {
    root.setAttribute('data-xim-open', '');
    const rk = rootKey(root);
    if (rk) openedRoots.add(rk);
    if (cfg.expandReveals) revealAllIn(root);
  }

  function onClickCapture(e) {
    if (!maskingOn()) return;
    const el = e.target instanceof Element ? e.target : null;
    if (!el || el.closest('#xim-host') || el.closest('#xim-fab-host')) return;

    if (collapseOn()) {
      const root = el.closest('[data-xim-root]:not([data-xim-open])');
      if (root) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        openRoot(root);
        return;
      }
    }

    let media = null;
    try { media = el.closest(SEL_SCAN); } catch (err) {}
    if (!media || media.hasAttribute('data-xim-ok') || isExempt(media)) return;
    if (!isMaskTarget(media)) return;

    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (cfg.revealWholeTweet) {
      const art = media.closest('article');
      revealAllIn(art || media);
    } else {
      revealMedia(media);
    }
  }

  /* ------------------------------------------------------------------ *
   * SPA のページ遷移
   * ------------------------------------------------------------------ */

  function watchUrl() {
    let last = location.href;
    const fire = () => {
      if (location.href === last) return;
      last = location.href;
      applyRootAttrs();
      schedule();
    };
    for (const k of ['pushState', 'replaceState']) {
      const orig = history[k];
      if (typeof orig !== 'function') continue;
      history[k] = function () {
        const r = orig.apply(this, arguments);
        try { fire(); } catch (e) {}
        return r;
      };
    }
    window.addEventListener('popstate', fire);
    setInterval(fire, 500);
  }

  /* ------------------------------------------------------------------ *
   * 設定パネル
   * ------------------------------------------------------------------ */

  const PANEL_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", system-ui, sans-serif; }
.wrap { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; }
.backdrop {
  position: absolute; inset: 0; background: rgba(0,0,0,.5);
  pointer-events: auto; opacity: 0; transition: opacity .16s ease;
  touch-action: none;
}
.panel {
  position: absolute; left: 0; right: 0; bottom: 0;
  max-height: 86dvh; overflow-y: auto; -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding: 14px 16px calc(18px + env(safe-area-inset-bottom, 0px));
  padding-left: calc(16px + env(safe-area-inset-left, 0px));
  padding-right: calc(16px + env(safe-area-inset-right, 0px));
  background: #16181c; color: #e7ecf2;
  border-top-left-radius: 16px; border-top-right-radius: 16px;
  border-top: 1px solid rgba(140,150,162,.25);
  pointer-events: auto;
  transform: translateY(100%); transition: transform .2s ease;
}
.wrap.open .backdrop { opacity: 1; }
.wrap.open .panel { transform: translateY(0); }
.wrap:not(.open) .backdrop, .wrap:not(.open) .panel { pointer-events: none; visibility: hidden; }
@media (min-width: 640px) {
  .panel { left: auto; right: 16px; bottom: 16px; width: 380px; max-height: 80dvh; border-radius: 16px; border: 1px solid rgba(140,150,162,.25); }
  .wrap:not(.open) .panel { transform: translateY(12px); }
}
h1 { margin: 0 0 2px; font-size: 15px; font-weight: 700; }
.head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.close { background: none; border: none; color: #9aa6b2; font-size: 20px; line-height: 1; padding: 2px 4px; cursor: pointer; }
h2 { margin: 14px 0 6px; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #8b98a5; }
label.row { display: flex; align-items: center; gap: 10px; padding: 9px 0; font-size: 14px; cursor: pointer; }
label.row input { width: 20px; height: 20px; margin: 0; flex: none; accent-color: #1d9bf0; }
label.row span { flex: 1; }
.note { margin: -4px 0 6px 30px; font-size: 11.5px; line-height: 1.5; color: #8b98a5; }
.seg { display: flex; gap: 6px; margin: 4px 0 8px; }
.seg button {
  flex: 1; padding: 8px 0; font-size: 13px; border-radius: 9px; cursor: pointer;
  border: 1px solid rgba(140,150,162,.35); background: transparent; color: #c7d0da;
}
.seg button[aria-pressed="true"] { background: #1d9bf0; border-color: #1d9bf0; color: #fff; font-weight: 600; }
.slider { display: flex; align-items: center; gap: 10px; padding: 4px 0 8px; }
.slider input { flex: 1; accent-color: #1d9bf0; }
.slider b { font-size: 12px; color: #8b98a5; font-weight: 600; min-width: 42px; text-align: right; }
.acts { display: flex; gap: 8px; margin-top: 14px; }
.acts button {
  flex: 1; padding: 10px 6px; font-size: 13px; border-radius: 10px; cursor: pointer;
  border: 1px solid rgba(140,150,162,.35); background: rgba(255,255,255,.04); color: #e7ecf2;
}
footer { margin-top: 14px; font-size: 11px; color: #6e7c8a; }
`;

  let host = null, shadow = null, wrap = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function row(key, labelKey, noteKey) {
    return `<label class="row"><input type="checkbox" data-cfg="${key}"${cfg[key] ? ' checked' : ''}><span>${esc(t(labelKey))}</span></label>` +
      (noteKey ? `<p class="note">${esc(t(noteKey))}</p>` : '');
  }

  function panelHtml() {
    return `
<div class="head">
  <h1>${esc(t('title'))}</h1>
  <button class="close" type="button" aria-label="${esc(t('close'))}">&#10005;</button>
</div>

<h2>${esc(t('sectionMask'))}</h2>
${row('enabled', 'enabled')}
${row('maskVideo', 'maskVideo')}
${row('maskCard', 'maskCard')}
<div class="seg" role="group" aria-label="${esc(t('maskStyle'))}">
  <button type="button" data-style="blur" aria-pressed="${cfg.maskStyle === 'blur'}">${esc(t('styleBlur'))}</button>
  <button type="button" data-style="solid" aria-pressed="${cfg.maskStyle === 'solid'}">${esc(t('styleSolid'))}</button>
</div>
<div class="slider">
  <span style="font-size:13px">${esc(t('blur'))}</span>
  <input type="range" min="4" max="60" step="2" value="${cfg.blur}" data-blur>
  <b>${cfg.blur}px</b>
</div>

<h2>${esc(t('sectionTl'))}</h2>
${row('hideThumbTL', 'hideThumbTL', 'hideThumbTLNote')}
<div class="seg" role="group" aria-label="${esc(t('badgeSize'))}">
  ${BADGE_SIZES.map(k => `<button type="button" data-badge="${k}" aria-pressed="${cfg.badgeSize === k}">${esc(t('badge' + k.charAt(0).toUpperCase() + k.slice(1)))}</button>`).join('\n  ')}
</div>
${row('statusReveal', 'statusReveal')}

<h2>${esc(t('sectionTap'))}</h2>
${row('expandReveals', 'expandReveals', 'expandRevealsNote')}
${row('revealWholeTweet', 'revealWholeTweet')}

<h2>${esc(t('sectionUi'))}</h2>
${row('showFab', 'showFab', 'showFabNote')}

<div class="acts">
  <button type="button" data-act="revealAll">${esc(t('revealAll'))}</button>
  <button type="button" data-act="reset">${esc(t('resetReveal'))}</button>
</div>
<footer>${esc(t('footer', VERSION))}</footer>
`;
  }

  function mountUi() {
    if (host || !document.body) return;
    host = document.createElement('div');
    host.id = 'xim-host';
    document.body.appendChild(host);
    shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${PANEL_CSS}</style>
<div class="wrap">
  <div class="backdrop"></div>
  <div class="panel"></div>
</div>`;
    wrap = shadow.querySelector('.wrap');
    shadow.querySelector('.backdrop').addEventListener('click', () => togglePanel(false));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && wrap && wrap.classList.contains('open')) togglePanel(false);
    });
    renderPanel();
  }

  /* ------------------------------------------------------------------ *
   * 丸ボタン
   *
   * 自前で position:fixed すると、iOS では URL バーの伸縮に合わせて
   * env(safe-area-inset-*) と viewport が動くたびに位置がガタつく。
   * x.com の投稿ボタンと同じ箱に入れてしまえば追従は完全に一致する。
   * 広い画面ではガタつきが無く、箱に入れると横のレールの並びが崩れるので、
   * 設定パネルと同じ右下の角に固定する。
   * ------------------------------------------------------------------ */

  const FAB_CSS = `
:host { all: initial; display: flex; justify-content: center; align-items: center; }
:host([data-xim-fab="col"]) { margin: 0 0 12px; }
:host([data-xim-fab="row"]) { margin: 0 12px 0 0; }
:host([data-xim-fab="float"]) {
  position: fixed; z-index: 2147482000;
  right: calc(14px + env(safe-area-inset-right, 0px));
  bottom: calc(84px + env(safe-area-inset-bottom, 0px));
}
:host([data-xim-fab="corner"]) {
  position: fixed; z-index: 2147482000;
  right: var(--xim-fab-right, 16px); bottom: 16px;
}
button {
  width: 40px; height: 40px; border-radius: 20px; padding: 0;
  border: 1px solid rgba(140,150,162,.45);
  background: rgba(22,24,28,.92); color: #e7ecf2;
  font-size: 17px; line-height: 1;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
  box-shadow: 0 2px 8px rgba(0,0,0,.3);
}
button[data-off="1"] { opacity: .45; }
`;

  let fabHost = null, fabShadow = null, fabAnchor = null;

  function ensureFabHost() {
    if (fabHost) return fabHost;
    fabHost = document.createElement('div');
    fabHost.id = 'xim-fab-host';
    fabShadow = fabHost.attachShadow({ mode: 'open' });
    fabShadow.innerHTML = `<style>${FAB_CSS}</style>` +
      `<button type="button" aria-label="${esc(t('title'))}">&#128065;</button>`;
    fabShadow.querySelector('button').addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      mountUi();
      togglePanel(true);
    });
    return fabHost;
  }

  // x.com の投稿ボタン。モバイルは右下のフローティング、デスクトップは横のレール。
  function composeButton() {
    for (const a of document.querySelectorAll('a[href^="/compose/"]')) {
      const r = a.getBoundingClientRect();
      if (r.width >= 24 && r.height >= 24) return a;
    }
    return null;
  }

  // 設定パネルが右下に出る幅（PANEL_CSS の @media と揃える）
  const WIDE = window.matchMedia('(min-width: 640px)');
  const SEL_DRAWER = '[data-testid="DMDrawer"], [data-testid="GrokDrawer"]';
  const drawerSize = new ResizeObserver(() => placeFab());
  const watchedDrawers = new WeakSet();

  // x.com のメッセージや Grok の小窓が右下にあれば、その左によける
  function cornerRight() {
    let right = 16;
    for (const el of document.querySelectorAll(SEL_DRAWER)) {
      if (!watchedDrawers.has(el)) { watchedDrawers.add(el); drawerSize.observe(el); }
      const r = el.getBoundingClientRect();
      const inCorner = r.width > 0 && r.width < 640 && r.bottom > innerHeight - 56 && r.right > innerWidth - 640;
      if (inCorner) right = Math.max(right, innerWidth - r.left + 12);
    }
    return right;
  }

  function placeFab() {
    if (!document.body) return;
    const host = ensureFabHost();
    if (!cfg.showFab) { host.remove(); fabAnchor = null; return; }
    if (WIDE.matches) {
      fabAnchor = null;
      if (host.parentElement !== document.body) document.body.appendChild(host);
      host.setAttribute('data-xim-fab', 'corner');
      host.style.setProperty('--xim-fab-right', cornerRight() + 'px');
      updateFab();
      return;
    }
    // 位置が保たれているなら測り直さない（毎回の走査で reflow させないため）
    if (fabAnchor && fabAnchor.isConnected && host.isConnected &&
        host.parentElement === fabAnchor.parentElement && host.nextElementSibling === fabAnchor) return;

    fabAnchor = composeButton();
    if (fabAnchor && fabAnchor.parentElement) {
      const parent = fabAnchor.parentElement;
      parent.insertBefore(host, fabAnchor);
      const dir = getComputedStyle(parent).flexDirection || '';
      host.setAttribute('data-xim-fab', dir.indexOf('row') === 0 ? 'row' : 'col');
    } else {
      if (host.parentElement !== document.body) document.body.appendChild(host);
      host.setAttribute('data-xim-fab', 'float');
    }
    updateFab();
  }

  function updateFab() {
    if (!fabShadow) return;
    fabShadow.querySelector('button').setAttribute('data-off', maskingOn() ? '0' : '1');
  }

  function renderPanel() {
    if (!shadow) return;
    const panel = shadow.querySelector('.panel');
    panel.innerHTML = panelHtml();

    panel.querySelector('.close').addEventListener('click', () => togglePanel(false));

    panel.querySelectorAll('input[data-cfg]').forEach(inp => {
      inp.addEventListener('change', () => {
        cfg[inp.dataset.cfg] = inp.checked;
        commit();
      });
    });

    panel.querySelectorAll('button[data-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        cfg.maskStyle = btn.dataset.style;
        commit();
        renderPanel();
      });
    });

    panel.querySelectorAll('button[data-badge]').forEach(btn => {
      btn.addEventListener('click', () => {
        cfg.badgeSize = btn.dataset.badge;
        commit();
        renderPanel();
      });
    });

    const range = panel.querySelector('input[data-blur]');
    const out = panel.querySelector('.slider b');
    range.addEventListener('input', () => {
      cfg.blur = Number(range.value);
      out.textContent = cfg.blur + 'px';
      applyRootAttrs();
    });
    range.addEventListener('change', commit);

    panel.querySelectorAll('button[data-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.act === 'revealAll') revealAllIn(document.body);
        else resetReveal();
        schedule();
      });
    });
  }

  // シートを開いている間は背景を止める。overscroll-behavior だけだと
  // パネルの中身が短くてスクロールできないときに連鎖が残る。
  // style 属性ごと退避すると、開いている間に x.com が body に付けた指定まで消える。
  // 自分が触るプロパティだけ覚えて戻す。
  const LOCK_KEYS = ['position', 'top', 'left', 'right', 'width', 'overflow'];
  let scrollLock = null;
  function lockScroll() {
    if (scrollLock) return;
    const b = document.body;
    if (!b) return;
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    scrollLock = { y, prev: LOCK_KEYS.map(k => b.style.getPropertyValue(k)) };
    b.style.setProperty('position', 'fixed');
    b.style.setProperty('top', -y + 'px');
    b.style.setProperty('left', '0');
    b.style.setProperty('right', '0');
    b.style.setProperty('width', '100%');
    b.style.setProperty('overflow', 'hidden');
  }
  function unlockScroll() {
    if (!scrollLock) return;
    const { y, prev } = scrollLock;
    scrollLock = null;
    const b = document.body;
    if (!b) return;
    LOCK_KEYS.forEach((k, i) => {
      if (prev[i]) b.style.setProperty(k, prev[i]);
      else b.style.removeProperty(k);
    });
    if (!b.getAttribute('style')) b.removeAttribute('style');
    window.scrollTo(0, y);
  }

  function togglePanel(open) {
    if (!wrap) return;
    wrap.classList.toggle('open', open);
    if (open) lockScroll(); else unlockScroll();
  }

  function commit() {
    saveCfg();
    applyRootAttrs();
    placeFab();
    updateFab();
    schedule();
  }

  function resetReveal() {
    revealedMedia.clear();
    openedRoots.clear();
    document.querySelectorAll('[data-xim-ok]').forEach(el => el.removeAttribute('data-xim-ok'));
    document.querySelectorAll('[data-xim-open]').forEach(el => el.removeAttribute('data-xim-open'));
  }

  /* ------------------------------------------------------------------ *
   * 起動
   * ------------------------------------------------------------------ */

  function registerMenu() {
    if (typeof GM_registerMenuCommand !== 'function') return;
    try {
      GM_registerMenuCommand(t('menuOpen'), () => { mountUi(); togglePanel(true); });
      GM_registerMenuCommand(t('menuToggle'), () => { cfg.enabled = !cfg.enabled; commit(); renderPanel(); });
      GM_registerMenuCommand(t('menuReset'), () => { resetReveal(); schedule(); });
    } catch (e) {}
  }

  injectCss();
  applyRootAttrs();
  document.addEventListener('click', onClickCapture, true);
  watchUrl();

  function boot() {
    injectCss();
    applyRootAttrs();
    mountUi();
    placeFab();
    startObserver();
    sweep();
    // 幅が変わるとレイアウトごと差し替わるので、置き場所を測り直す
    window.addEventListener('resize', () => { fabAnchor = null; schedule(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  registerMenu();
})();
