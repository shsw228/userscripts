// ==UserScript==
// @name         X Enhancer
// @name:en      X Enhancer
// @namespace    https://github.com/shsw228/userscripts/
// @version      1.8.1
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

(() => {
  'use strict';

  const VERSION = typeof GM_info === 'object' && GM_info.script ? GM_info.script.version : '?';
  const CFG_KEY = 'xImageMask.config.v1';

  // MARK: 設定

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
  const BLUR_MIN = 4;
  const BLUR_MAX = 60;

  // GM_* が無い環境（ブックマークレット等）では localStorage に置く
  const storage = typeof GM_getValue === 'function' && typeof GM_setValue === 'function'
    ? { get: () => GM_getValue(CFG_KEY, null), set: v => GM_setValue(CFG_KEY, v) }
    : { get: () => localStorage.getItem(CFG_KEY), set: v => localStorage.setItem(CFG_KEY, v) };

  function readSaved() {
    try {
      const raw = storage.get();
      const saved = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {}; // 壊れていたら既定値で動かす
    }
  }

  function loadCfg() {
    const loaded = { ...DEFAULTS, ...readSaved() };
    loaded.blur = Math.min(BLUR_MAX, Math.max(BLUR_MIN, Number(loaded.blur) || DEFAULTS.blur));
    if (loaded.maskStyle !== 'solid') loaded.maskStyle = 'blur';
    if (!BADGE_SIZES.includes(loaded.badgeSize)) loaded.badgeSize = DEFAULTS.badgeSize;
    return loaded;
  }

  function saveCfg() {
    try { storage.set(JSON.stringify(cfg)); } catch { /* 今回だけ有効 */ }
  }

  const cfg = loadCfg();

  // MARK: i18n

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
      sectionTap: 'タップ',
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
      sectionTap: 'Tap',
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
    const code = (document.documentElement.getAttribute('lang') || navigator.language || 'ja').toLowerCase();
    return code.startsWith('ja') ? 'ja' : 'en';
  }
  let lang = 'ja';
  function t(key, ...args) {
    const v = I18N[lang][key];
    return typeof v === 'function' ? v(...args) : v;
  }

  // MARK: セレクタ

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

  // 走査で焼いた種別があればそれを使う
  function knownKind(el) { return el.getAttribute('data-xim-kind') || kindOf(el); }

  function isMaskTarget(el) {
    const kind = knownKind(el);
    if (kind === 'card') return cfg.maskCard;
    if (kind === 'video') return cfg.maskVideo;
    return true;
  }

  // MARK: CSS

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

  // TL で畳んでいる外枠
  const COLLAPSED = 'html[data-xim="1"][data-xim-collapse="1"] [data-xim-root]:not([data-xim-open])';

  const buildCss = () => `
:root { --xim-blur: 24px; --xim-hint: "タップで表示"; }

/* 畳んだ印の寸法。印が小さいほど上下の余白を厚くして、押せる高さは 22〜28px に揃える。 */
:root { --xim-badge-fs: 9px; --xim-badge-py: 1px; --xim-badge-px: 6px; --xim-badge-tap: 4px; --xim-badge-dot: 0px; }
html[data-xim-badge="dot"] { --xim-badge-fs: 0px; --xim-badge-py: 0px; --xim-badge-px: 0px; --xim-badge-tap: 8px; --xim-badge-dot: 6px; }
html[data-xim-badge="xs"]  { --xim-badge-fs: 9px;  --xim-badge-py: 1px; --xim-badge-px: 6px;  --xim-badge-tap: 4px; --xim-badge-dot: 0px; }
html[data-xim-badge="sm"]  { --xim-badge-fs: 10px; --xim-badge-py: 2px; --xim-badge-px: 8px;  --xim-badge-tap: 3px; --xim-badge-dot: 0px; }
html[data-xim-badge="md"]  { --xim-badge-fs: 11px; --xim-badge-py: 3px; --xim-badge-px: 10px; --xim-badge-tap: 2px; --xim-badge-dot: 0px; }

/* マスク対象のコンテナ。position は絶対に触らない。
   x.com の tweetPhoto は position:absolute で中身も absolute なので、
   relative を強制すると高さが 0 に潰れて画像が消える。 */
${rules('', '', `
  overflow: hidden !important;
  background-color: #16181c !important;`)}

/* ::after の基準が要るのは元が static のときだけ。JS が判定して印を付ける。 */
html[data-xim="1"] [data-xim-rel] { position: relative !important; }

/* 中身をぼかす */
${rules('', INNER, `
  filter: blur(var(--xim-blur)) saturate(.5) contrast(.9) !important;
  transform: scale(1.15) !important;`)}

/* かぶせるヒント */
${rules('', '::after', `
  content: var(--xim-hint);
  position: absolute; inset: 0; z-index: 3;
  display: flex; align-items: center; justify-content: center;
  box-sizing: border-box; padding: 0 8px; text-align: center;
  background: rgba(0,0,0,.30);
  color: #fff; font: 600 12px/1.3 -apple-system, BlinkMacSystemFont, "Hiragino Sans", system-ui, sans-serif;
  letter-spacing: .02em; text-shadow: 0 1px 3px rgba(0,0,0,.75);
  pointer-events: none;`)}

/* 塗りつぶしモード */
${rules('[data-xim-style="solid"]', INNER, '  opacity: 0 !important;')}
${rules('[data-xim-style="solid"]', '::after', '  background: #1c1f23 !important;')}

/* TL でサムネイルごと畳む。中身を display:none にして高さ・幅の指定を外すと、
   箱はラベルの大きさまで縮む。外側は見た目を持たず、余白でタップ領域だけ確保する。 */
${COLLAPSED} {
  display: block !important;
  width: -moz-max-content !important; width: max-content !important;
  max-width: 100% !important;
  height: auto !important; min-height: 0 !important; max-height: none !important;
  padding: var(--xim-badge-tap) 8px var(--xim-badge-tap) 0 !important;
  margin: 2px 0 0 !important;
  overflow: visible !important;
  box-sizing: content-box !important;
  border: 0 !important;
  background: transparent !important;
  cursor: pointer;
}
${COLLAPSED} > * { display: none !important; }

/* 見える丸。外枠がメディア要素そのもののときはマスク側の ::after が残って
   箱が潰れるので、position などを明示的に戻す。 */
${COLLAPSED}::after {
  content: attr(data-xim-label) !important;
  position: static !important; inset: auto !important; z-index: auto !important;
  display: block !important;
  padding: var(--xim-badge-py) var(--xim-badge-px) !important;
  border: 1px solid rgba(120,132,145,.4) !important;
  border-radius: 999px !important;
  background: transparent !important;
  text-shadow: none !important;
  white-space: nowrap;
  color: rgba(180,192,205,.85) !important;
  font: 500 var(--xim-badge-fs)/1.45 -apple-system, BlinkMacSystemFont, "Hiragino Sans", system-ui, sans-serif !important;
  pointer-events: none;
}

/* 点だけのモード */
${COLLAPSED.replace('html', 'html[data-xim-badge="dot"]')}::after {
  content: "" !important;
  width: var(--xim-badge-dot) !important;
  height: var(--xim-badge-dot) !important;
  border: 0 !important;
  border-radius: 50% !important;
  background: rgba(150,164,178,.75) !important;
}

/* 写真ビューア・投稿画面などは素通し。
   html 側の属性を並べて詳細度をマスク規則より高くしてある（最後に置くだけでは足りない）。 */
${EXEMPT_HEAD} :is(${SEL_EXEMPT}) :is(${SEL_SCAN})${INNER} {
  filter: none !important; transform: none !important; opacity: 1 !important;
}
${EXEMPT_HEAD} :is(${SEL_EXEMPT}) :is(${SEL_SCAN})::after {
  display: none !important; content: none !important;
}
`;

  function injectCss() {
    if (document.getElementById('xim-style')) return;
    const st = document.createElement('style');
    st.id = 'xim-style';
    st.textContent = buildCss();
    (document.head || document.documentElement).appendChild(st);
  }

  // MARK: ページ種別と html 属性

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
    lang = langKey();
    const flag = on => (on ? '1' : '0');
    h.setAttribute('data-xim', flag(maskingOn()));
    h.setAttribute('data-xim-page', isStatusPage() ? 'status' : 'tl');
    h.setAttribute('data-xim-collapse', flag(collapseOn()));
    h.setAttribute('data-xim-video', flag(cfg.maskVideo));
    h.setAttribute('data-xim-card', flag(cfg.maskCard));
    h.setAttribute('data-xim-style', cfg.maskStyle);
    h.setAttribute('data-xim-badge', cfg.badgeSize);
    h.style.setProperty('--xim-blur', cfg.blur + 'px');
    h.style.setProperty('--xim-hint', JSON.stringify(t('tapToShow')));
  }

  // MARK: メディアの識別と外枠

  const revealedMedia = new Set(); // 表示済みメディアのキー（リロードで消える）
  const openedRoots = new Set();   // 展開済みの外枠のキー

  function pathOf(url) {
    try { return new URL(url, location.href).pathname; } catch { return url; }
  }

  function statusIdOf(article) {
    const href = article.querySelector('a[href*="/status/"]')?.getAttribute('href') || '';
    return /\/status\/(\d+)/.exec(href)?.[1] || null;
  }

  // 画像の URL で見分ける。取れないときはツイート ID と何番目かで代用する
  function mediaKey(el) {
    const src = el.querySelector('img[src]')?.getAttribute('src');
    if (src) return 'i:' + pathOf(src);
    const poster = el.querySelector('video[poster]')?.getAttribute('poster');
    if (poster) return 'p:' + pathOf(poster);
    const style = el.querySelector('div[style*="background-image"]')?.getAttribute('style') || '';
    const bg = /url\(["']?(.*?)["']?\)/.exec(style)?.[1];
    if (bg !== undefined) return 'b:' + pathOf(bg);

    const article = el.closest('article');
    const sid = article && statusIdOf(article);
    if (!sid) return null;
    return `s:${sid}#${Math.max(0, [...article.querySelectorAll(SEL_SCAN)].indexOf(el))}`;
  }

  // メディア以外の文字を含むか。ALT バッジなどメディアの内側の文字は数えない。
  // textContent の比較だと、兄弟に ALT が付いているだけで登るのをやめてしまう。
  function hasForeignText(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    while (walker.nextNode()) {
      const { nodeValue, parentElement } = walker.currentNode;
      if (nodeValue.trim() && !parentElement?.closest(SEL_SCAN)) return true;
    }
    return false;
  }

  // メディアだけを含む一番外側の箱を探す。ここを畳むと画像 4 枚でも印は 1 つになり、
  // 比率を作っている箱ごと消えるので画像分の空白も残らない。
  // x.com は画像から外側のコンテナまで 10 段以上あるので、登る回数をケチらない。
  const MAX_CLIMB = 24;
  const rootCache = new WeakMap();
  function mediaRootOf(el) {
    const cached = rootCache.get(el);
    if (cached?.isConnected && cached.contains(el)) return cached;
    const article = el.closest('article');
    let root = el;
    for (let i = 0; article && i < MAX_CLIMB; i++) {
      const parent = root.parentElement;
      if (!parent || parent === article || parent === document.body) break;
      if (parent.querySelector(SEL_STOP) || hasForeignText(parent)) break;
      root = parent;
    }
    rootCache.set(el, root);
    return root;
  }

  function itemsIn(root) {
    const list = [...root.querySelectorAll(SEL_SCAN)];
    if (root.matches(SEL_SCAN)) list.unshift(root);
    return list.filter(isMaskTarget);
  }

  function labelFor(root) {
    const kinds = itemsIn(root).map(knownKind);
    if (!kinds.length) return t('tapToShow');
    if (kinds.some(kind => kind !== kinds[0])) return t('barMedia', kinds.length);
    return t({ photo: 'barPhoto', video: 'barVideo', card: 'barCard' }[kinds[0]], kinds.length);
  }

  // MARK: 走査

  function isExempt(el) { return !!el.closest(SEL_EXEMPT); }

  // 元が static の箱だけ relative にする。要素ごとに一度だけ測る。
  const relChecked = new WeakSet();
  function ensureRel(el) {
    if (relChecked.has(el)) return;
    relChecked.add(el);
    if (getComputedStyle(el).position === 'static') el.setAttribute('data-xim-rel', '');
  }

  // 値が同じなら書かない（無駄なスタイル再計算を避ける）
  function setAttr(el, name, value) {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  // メディアに印を付け、それぞれの外枠を集める
  function markMedia() {
    const roots = new Set();
    for (const el of document.querySelectorAll(SEL_SCAN)) {
      if (isExempt(el)) continue;
      setAttr(el, 'data-xim-kind', kindOf(el));
      if (!isMaskTarget(el)) continue;
      ensureRel(el);
      if (revealedMedia.has(mediaKey(el))) el.setAttribute('data-xim-ok', '');
      roots.add(mediaRootOf(el));
    }
    return roots;
  }

  // 入れ子になった外枠は外側だけ残す。内側を畳んでも外の箱が高さを持ったままになる。
  function outermost(roots) {
    const all = [...roots];
    return new Set(all.filter(root => !all.some(other => other !== root && other.contains(root))));
  }

  function sweep() {
    if (!maskingOn()) return;
    const roots = outermost(markMedia());

    // 対象から外れた外枠の印を落とす（動画マスクを切ったのにバーが残るのを防ぐ）
    for (const stale of document.querySelectorAll('[data-xim-root]')) {
      if (roots.has(stale)) continue;
      for (const name of ['data-xim-root', 'data-xim-label', 'data-xim-open']) stale.removeAttribute(name);
    }
    for (const root of roots) {
      ensureRel(root);
      setAttr(root, 'data-xim-label', labelFor(root));
      setAttr(root, 'data-xim-root', '');
      if (openedRoots.has(rootKey(root))) root.setAttribute('data-xim-open', '');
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

  // MARK: タップ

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

  function swallow(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function maskedMediaAt(el) {
    const media = el.closest(SEL_SCAN);
    const masked = media && !media.hasAttribute('data-xim-ok') && !isExempt(media) && isMaskTarget(media);
    return masked ? media : null;
  }

  function onClickCapture(e) {
    const el = e.target;
    if (!maskingOn() || !(el instanceof Element) || el.closest('#xim-host, #xim-fab-host')) return;

    const collapsed = collapseOn() && el.closest('[data-xim-root]:not([data-xim-open])');
    if (collapsed) {
      swallow(e);
      openRoot(collapsed);
      return;
    }

    const media = maskedMediaAt(el);
    if (!media) return;
    swallow(e);
    if (cfg.revealWholeTweet) revealAllIn(media.closest('article') || media);
    else revealMedia(media);
  }

  // MARK: SPA のページ遷移

  function watchUrl() {
    let last = location.href;
    const fire = () => {
      if (location.href === last) return;
      last = location.href;
      applyRootAttrs();
      schedule();
    };
    for (const method of ['pushState', 'replaceState']) {
      const orig = history[method];
      history[method] = function (...args) {
        const result = orig.apply(this, args);
        try { fire(); } catch (e) { console.warn('[X Enhancer]', e); } // X の遷移は止めない
        return result;
      };
    }
    window.addEventListener('popstate', fire);
    setInterval(fire, 500);
  }

  // MARK: 設定パネル

  // 設定パネルと丸ボタンで共有するガラスの質感。X の背景色に合わせて明暗を切り替える
  const GLASS_CSS = `
:host {
  --glass: rgba(30,32,37,.72); --glass-solid: #1e2025;
  --edge: rgba(255,255,255,.16); --shine: rgba(255,255,255,.34); --glow: rgba(255,255,255,.07);
  --shadow: rgba(0,0,0,.45);
  --text: #f4f6f8; --sub: rgba(235,240,246,.72);
  --fill: rgba(255,255,255,.09); --fill-hover: rgba(255,255,255,.16); --line: rgba(255,255,255,.1);
  --track: rgba(255,255,255,.22); --pill: rgba(255,255,255,.24); --accent: #1d9bf0;
  color-scheme: dark;
}
:host([data-xim-theme="light"]) {
  --glass: rgba(250,251,253,.74); --glass-solid: #f7f8fa;
  --edge: rgba(0,0,0,.1); --shine: rgba(255,255,255,.95); --glow: rgba(255,255,255,.5);
  --shadow: rgba(20,30,45,.22);
  --text: #14171a; --sub: rgba(20,26,34,.72);
  --fill: rgba(20,30,45,.06); --fill-hover: rgba(20,30,45,.11); --line: rgba(20,30,45,.1);
  --track: rgba(20,30,45,.2); --pill: rgba(255,255,255,.95);
  color-scheme: light;
}
.glass {
  background: linear-gradient(160deg, var(--glow), transparent 45%), var(--glass);
  -webkit-backdrop-filter: blur(24px) saturate(1.8);
  backdrop-filter: blur(24px) saturate(1.8);
  border: 1px solid var(--edge);
  box-shadow: inset 0 1px 0 var(--shine), inset 0 -1px 0 var(--glow), 0 12px 40px var(--shadow);
  color: var(--text);
}
@media (prefers-reduced-transparency: reduce) {
  .glass { background: var(--glass-solid); -webkit-backdrop-filter: none; backdrop-filter: none; }
}
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
`;

  const PANEL_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", system-ui, sans-serif; }
.wrap { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; }
.backdrop {
  position: absolute; inset: 0; background: rgba(0,0,0,.2);
  pointer-events: auto; opacity: 0; transition: opacity .2s ease;
  touch-action: none;
}
.panel {
  position: absolute;
  left: calc(8px + env(safe-area-inset-left, 0px));
  right: calc(8px + env(safe-area-inset-right, 0px));
  bottom: calc(8px + env(safe-area-inset-bottom, 0px));
  max-height: 82dvh; overflow-y: auto; -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  scrollbar-width: none;
  padding: 18px 16px;
  border-radius: 30px;
  pointer-events: auto;
  transform: translateY(calc(100% + 24px)); transition: transform .32s cubic-bezier(.2,.9,.25,1), opacity .2s ease;
}
.wrap.open .backdrop { opacity: 1; }
.wrap.open .panel { transform: none; }
.wrap:not(.open) .backdrop, .wrap:not(.open) .panel { pointer-events: none; visibility: hidden; }
@media (min-width: 640px) {
  .panel { left: auto; right: 16px; bottom: 16px; width: 380px; max-height: 80dvh; transform-origin: 100% 100%; }
  .wrap:not(.open) .panel { transform: scale(.92); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) { .panel, .backdrop, input::before { transition: none !important; } }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
h1 { margin: 0; font-size: 17px; font-weight: 700; }
.head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 2px 0 8px; }
.close {
  width: 32px; height: 32px; flex: none; padding: 0; border: 0; border-radius: 50%;
  background: var(--fill); color: var(--sub); font-size: 13px; line-height: 1;
}
.close:hover, .acts button:hover { background: var(--fill-hover); }
.seg.tabs { margin: 14px 0 10px; }
.seg.tabs button { flex: 1 1 auto; padding: 7px 10px; }
/* 全ページを重ねて高さを一番長いものに揃え、切り替えでタブの位置が動かないようにする */
.pages { display: grid; }
.pages > .group { grid-area: 1 / 1; align-self: start; min-width: 0; visibility: hidden; }
.pages > .group.on { visibility: visible; }
.group { padding: 2px 14px; border-radius: 20px; background: var(--fill); }
.group > * + label.row, .group > .slider { border-top: 1px solid var(--line); }
label.row { display: flex; align-items: center; gap: 12px; padding: 11px 0; font-size: 14px; line-height: 1.4; cursor: pointer; }
label.row span { flex: 1; }
label.row input {
  appearance: none; -webkit-appearance: none;
  order: 1; position: relative; flex: none; width: 46px; height: 28px; margin: 0;
  border-radius: 14px; background: var(--track); cursor: pointer; transition: background .2s ease;
}
label.row input::before {
  content: ""; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.3); transition: transform .2s cubic-bezier(.2,.9,.25,1);
}
label.row input:checked { background: var(--accent); }
label.row input:checked::before { transform: translateX(18px); }
.note { margin: -5px 58px 11px 0; font-size: 11.5px; line-height: 1.5; color: var(--sub); }
.seg { display: flex; gap: 2px; margin: 2px 0 12px; padding: 3px; border-radius: 999px; background: var(--fill); }
.seg button { flex: 1; padding: 7px 0; font-size: 13px; border: 0; border-radius: 999px; background: transparent; color: var(--sub); }
.seg button:is([aria-pressed="true"], [aria-selected="true"]) {
  background: var(--pill); color: var(--text); font-weight: 600;
  box-shadow: inset 0 1px 0 var(--shine), 0 1px 5px rgba(0,0,0,.16);
}
.slider { display: flex; align-items: center; gap: 10px; padding: 11px 0; font-size: 14px; color: var(--text); }
.slider input {
  appearance: none; -webkit-appearance: none;
  flex: 1; min-width: 0; height: 6px; margin: 0; border-radius: 3px; cursor: pointer;
  background: linear-gradient(to right, var(--accent) var(--pos), var(--track) var(--pos));
}
.slider input::-webkit-slider-thumb {
  -webkit-appearance: none; width: 26px; height: 20px; border-radius: 10px;
  background: #fff; box-shadow: 0 1px 5px rgba(0,0,0,.35);
}
.slider input::-moz-range-thumb {
  width: 26px; height: 20px; border: 0; border-radius: 10px;
  background: #fff; box-shadow: 0 1px 5px rgba(0,0,0,.35);
}
.slider b { font-size: 12px; color: var(--sub); font-weight: 600; min-width: 36px; text-align: right; font-variant-numeric: tabular-nums; }
.acts { display: flex; gap: 8px; margin-top: 12px; }
.acts button { flex: 1; padding: 12px 10px; font-size: 13px; font-weight: 600; line-height: 1.35; border: 0; border-radius: 22px; background: var(--fill); color: var(--text); }
footer { margin-top: 14px; font-size: 11px; text-align: center; color: var(--sub); }
`;

  let panelHost = null, panelShadow = null, panelWrap = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // どれか 1 つを選ぶ並び。labels は [値, 表示名] の配列
  function segmented(key, labelKey, labels) {
    const buttons = labels.map(([value, label]) =>
      `<button type="button" data-choice="${key}" value="${value}" aria-pressed="${cfg[key] === value}">${esc(label)}</button>`);
    return `<div class="seg" role="group" aria-label="${esc(t(labelKey))}">${buttons.join('')}</div>`;
  }

  function row(key, labelKey, noteKey) {
    return `<label class="row"><input type="checkbox" data-cfg="${key}"${cfg[key] ? ' checked' : ''}><span>${esc(t(labelKey))}</span></label>` +
      (noteKey ? `<p class="note">${esc(t(noteKey))}</p>` : '');
  }

  const TABS = [['mask', 'sectionMask'], ['tl', 'sectionTl'], ['tap', 'sectionTap'], ['ui', 'sectionUi']];
  let activeTab = 'mask';

  function pageAttrs(id) { return `role="tabpanel" id="page-${id}" data-page="${id}" aria-labelledby="tab-${id}"`; }

  function selectTab(id) {
    activeTab = id;
    panelShadow.querySelectorAll('[data-tab]').forEach(tab => {
      const on = tab.dataset.tab === id;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    panelShadow.querySelectorAll('[data-page]').forEach(page => page.classList.toggle('on', page.dataset.page === id));
  }

  function blurPos() { return ((cfg.blur - BLUR_MIN) / (BLUR_MAX - BLUR_MIN)) * 100 + '%'; }

  function panelHtml() {
    return `
<div class="head">
  <h1>${esc(t('title'))}</h1>
  <button class="close" type="button" aria-label="${esc(t('close'))}">&#10005;</button>
</div>

<div class="seg tabs" role="tablist">
  ${TABS.map(([id, label]) => `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="page-${id}">${esc(t(label))}</button>`).join('\n  ')}
</div>

<div class="pages">
<div class="group" ${pageAttrs('mask')}>
${row('enabled', 'enabled')}
${row('maskVideo', 'maskVideo')}
${row('maskCard', 'maskCard')}
${segmented('maskStyle', 'maskStyle', [['blur', t('styleBlur')], ['solid', t('styleSolid')]])}
<div class="slider">
  <span>${esc(t('blur'))}</span>
  <input type="range" min="${BLUR_MIN}" max="${BLUR_MAX}" step="2" value="${cfg.blur}" style="--pos:${blurPos()}" aria-label="${esc(t('blur'))}" data-blur>
  <b>${cfg.blur}px</b>
</div>
</div>

<div class="group" ${pageAttrs('tl')}>
${row('hideThumbTL', 'hideThumbTL', 'hideThumbTLNote')}
${segmented('badgeSize', 'badgeSize', BADGE_SIZES.map(k => [k, t('badge' + k[0].toUpperCase() + k.slice(1))]))}
${row('statusReveal', 'statusReveal')}
</div>

<div class="group" ${pageAttrs('tap')}>
${row('expandReveals', 'expandReveals', 'expandRevealsNote')}
${row('revealWholeTweet', 'revealWholeTweet')}
</div>

<div class="group" ${pageAttrs('ui')}>
${row('showFab', 'showFab', 'showFabNote')}
</div>
</div>

<div class="acts">
  <button type="button" data-act="revealAll">${esc(t('revealAll'))}</button>
  <button type="button" data-act="reset">${esc(t('resetReveal'))}</button>
</div>
<footer>${esc(t('footer', VERSION))}</footer>
`;
  }

  function mountUi() {
    if (panelHost || !document.body) return;
    panelHost = document.createElement('div');
    panelHost.id = 'xim-host';
    document.body.appendChild(panelHost);
    panelShadow = panelHost.attachShadow({ mode: 'open' });
    panelShadow.innerHTML = `<style>${PANEL_CSS}${GLASS_CSS}</style>
<div class="wrap">
  <div class="backdrop"></div>
  <div class="panel glass"></div>
</div>`;
    panelWrap = panelShadow.querySelector('.wrap');
    panelShadow.querySelector('.backdrop').addEventListener('click', () => togglePanel(false));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panelWrap?.classList.contains('open')) togglePanel(false);
    });
    renderPanel();
  }

  // MARK: 丸ボタン
  // 自前で position:fixed すると、iOS では URL バーの伸縮に合わせて
  // env(safe-area-inset-*) と viewport が動くたびに位置がガタつく。
  // x.com の投稿ボタンと同じ箱に入れてしまえば追従は完全に一致する。
  // 広い画面ではガタつきが無く、箱に入れると横のレールの並びが崩れるので、
  // 設定パネルと同じ右下の角に固定する。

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
  width: 44px; height: 44px; border-radius: 50%; padding: 0; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
}
button.glass { box-shadow: inset 0 1px 0 var(--shine), inset 0 -1px 0 var(--glow), 0 4px 16px var(--shadow); }
button:active { transform: scale(.94); }
svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.slash { display: none; }
button[data-off="1"] .slash { display: inline; }
button[data-off="1"] svg { opacity: .6; }
`;

  let fabHost = null, fabShadow = null, fabAnchor = null;

  function ensureFabHost() {
    if (fabHost) return fabHost;
    fabHost = document.createElement('div');
    fabHost.id = 'xim-fab-host';
    fabShadow = fabHost.attachShadow({ mode: 'open' });
    fabShadow.innerHTML = `<style>${FAB_CSS}${GLASS_CSS}</style>` +
      `<button type="button" class="glass" aria-label="${esc(t('title'))}">` +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg></button>';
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
    ensureFabHost();
    if (!cfg.showFab) { fabHost.remove(); fabAnchor = null; return; }
    if (WIDE.matches) placeInCorner();
    else if (besideAnchor()) return; // 毎回の走査で測り直して reflow させない
    else placeBesideCompose();
    updateFab();
  }

  function putInBody(mode) {
    fabAnchor = null;
    if (fabHost.parentElement !== document.body) document.body.appendChild(fabHost);
    fabHost.setAttribute('data-xim-fab', mode);
  }

  function placeInCorner() {
    putInBody('corner');
    fabHost.style.setProperty('--xim-fab-right', cornerRight() + 'px');
  }

  function besideAnchor() {
    return fabAnchor?.isConnected && fabHost.nextElementSibling === fabAnchor;
  }

  function placeBesideCompose() {
    const anchor = composeButton();
    if (!anchor) { putInBody('float'); return; }
    fabAnchor = anchor;
    anchor.before(fabHost);
    const isRow = getComputedStyle(anchor.parentElement).flexDirection.startsWith('row');
    fabHost.setAttribute('data-xim-fab', isRow ? 'row' : 'col');
  }

  // X の表示テーマは html に印が無いので、背景色の明るさで見分ける
  function applyTheme() {
    const rgb = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || []).map(Number);
    const opaque = rgb.length === 3 || rgb[3] > 0;
    const light = opaque && rgb[0] * .299 + rgb[1] * .587 + rgb[2] * .114 > 128;
    for (const el of [panelHost, fabHost]) el?.setAttribute('data-xim-theme', light ? 'light' : 'dark');
  }

  function updateFab() {
    if (!fabShadow) return;
    applyTheme();
    fabShadow.querySelector('button').setAttribute('data-off', maskingOn() ? '0' : '1');
  }

  function renderPanel() {
    if (!panelShadow) return;
    const panel = panelShadow.querySelector('.panel');
    panel.innerHTML = panelHtml();
    panel.querySelector('.close').addEventListener('click', () => togglePanel(false));
    bindTabs(panel);
    bindSettings(panel);
    bindActions(panel);
  }

  function bindTabs(panel) {
    selectTab(activeTab);
    panel.querySelectorAll('[data-tab]').forEach((tab, i, tabs) => {
      tab.addEventListener('click', () => selectTab(tab.dataset.tab));
      tab.addEventListener('keydown', e => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = tabs[(i + step + tabs.length) % tabs.length];
        selectTab(next.dataset.tab);
        next.focus();
      });
    });
  }

  function bindSettings(panel) {
    for (const input of panel.querySelectorAll('input[data-cfg]')) {
      input.addEventListener('change', () => {
        cfg[input.dataset.cfg] = input.checked;
        commit();
      });
    }
    for (const button of panel.querySelectorAll('[data-choice]')) {
      button.addEventListener('click', () => {
        cfg[button.dataset.choice] = button.value;
        commit();
        renderPanel();
      });
    }
    const range = panel.querySelector('input[data-blur]');
    range.addEventListener('input', () => {
      cfg.blur = Number(range.value);
      panel.querySelector('.slider b').textContent = cfg.blur + 'px';
      range.style.setProperty('--pos', blurPos());
      applyRootAttrs();
    });
    range.addEventListener('change', commit);
  }

  function bindActions(panel) {
    const actions = { revealAll: () => revealAllIn(document.body), reset: resetReveal };
    for (const button of panel.querySelectorAll('[data-act]')) {
      button.addEventListener('click', () => { actions[button.dataset.act](); schedule(); });
    }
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
    if (!panelWrap) return;
    applyTheme();
    panelWrap.classList.toggle('open', open);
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
    for (const name of ['data-xim-ok', 'data-xim-open']) {
      document.querySelectorAll(`[${name}]`).forEach(el => el.removeAttribute(name));
    }
  }

  // MARK: 起動

  function registerMenu() {
    if (typeof GM_registerMenuCommand !== 'function') return;
    GM_registerMenuCommand(t('menuOpen'), () => { mountUi(); togglePanel(true); });
    GM_registerMenuCommand(t('menuToggle'), () => { cfg.enabled = !cfg.enabled; commit(); renderPanel(); });
    GM_registerMenuCommand(t('menuReset'), () => { resetReveal(); schedule(); });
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
