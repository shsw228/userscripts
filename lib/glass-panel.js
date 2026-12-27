/*!
 * GlassPanel - ユーザースクリプトの設定メニュー用の共通部品（Liquid Glass 風）
 * https://github.com/shsw228/userscripts/
 * MIT License
 */
/* exported GlassPanel */
const GlassPanel = (() => {
  'use strict';

  // 色の変数は shadow root の host に付く。明るい配色は host に data-glass-theme="light" を付ける。
  // .slider の塗りは input の --pos（0%〜100%）で決まる。
  const css = `
* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", system-ui, sans-serif; }
:host {
  --glass: rgba(30,32,37,.72); --glass-solid: #1e2025;
  --edge: rgba(255,255,255,.16); --shine: rgba(255,255,255,.34); --glow: rgba(255,255,255,.07);
  --shadow: rgba(0,0,0,.45);
  --text: #f4f6f8; --sub: rgba(235,240,246,.72);
  --fill: rgba(255,255,255,.09); --fill-hover: rgba(255,255,255,.16); --line: rgba(255,255,255,.1);
  --track: rgba(255,255,255,.22); --pill: rgba(255,255,255,.24); --accent: #1d9bf0;
  color-scheme: dark;
}
:host([data-glass-theme="light"]) {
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
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
h1 { margin: 0; font-size: 17px; font-weight: 700; }
.head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 2px 0 8px; }
.close {
  width: 32px; height: 32px; flex: none; padding: 0; border: 0; border-radius: 50%;
  background: var(--fill); color: var(--sub); font-size: 13px; line-height: 1;
}
.close:hover, .acts button:not(:disabled):hover { background: var(--fill-hover); }
.seg.tabs { margin: 14px 0 10px; }
.seg.tabs button { flex: 1 1 auto; padding: 7px 10px; }
.pages { overflow: clip; transition: height .26s cubic-bezier(.2,.9,.25,1); }
.pages > :not(.on) { display: none; }
.group { padding: 2px 14px; border-radius: 20px; background: var(--fill); }
.group > * + label.row, .group > * + .slider { border-top: 1px solid var(--line); }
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
.slider :is(b, output) { font-size: 12px; color: var(--sub); font-weight: 600; min-width: 36px; text-align: right; font-variant-numeric: tabular-nums; }
.acts { display: flex; gap: 8px; margin-top: 12px; }
.acts button { flex: 1; padding: 12px 10px; font-size: 13px; font-weight: 600; line-height: 1.35; border: 0; border-radius: 22px; background: var(--fill); color: var(--text); }
select {
  appearance: none; -webkit-appearance: none;
  font: inherit; font-size: 13px; color: var(--text);
  background: var(--fill) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none' stroke='%23989fa8' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M1 1l4 4 4-4'/%3E%3C/svg%3E") no-repeat right 14px center;
  min-width: 0; padding: 7px 34px 7px 14px; border: 0; border-radius: 999px; cursor: pointer; text-overflow: ellipsis;
}
option { color: initial; background: initial; }
button:disabled { opacity: .45; cursor: default; }
.pill { padding: 9px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; line-height: 1.3; white-space: nowrap; }
.pill:active { transform: scale(.96); }
footer { margin-top: 14px; font-size: 11px; text-align: center; color: var(--sub); }
@media (prefers-reduced-motion: reduce) { .pages, input::before { transition: none !important; } }
`;

  /** .tabs の [data-tab] と .pages の [data-page] を対応づける。onSelect は選ばれた id を受け取る */
  function bindTabs(root, initial, onSelect = () => {}) {
    const tabs = [...root.querySelectorAll('[data-tab]')];
    const pages = [...root.querySelectorAll('[data-page]')];

    let pageSize = null;

    // 開いているページの高さに追従する。メニューが隠れている間は auto に戻し、開くときには動かさない。
    // 別ウィンドウ（小窓）へ移されることがあるので、今いるウィンドウのものを使う。
    function follow(page) {
      pageSize?.disconnect();
      const { ResizeObserver } = page.ownerDocument.defaultView || window;
      pageSize = new ResizeObserver(([{ borderBoxSize: [{ blockSize }] }]) => {
        page.parentElement.style.height = blockSize ? `${blockSize}px` : '';
      });
      pageSize.observe(page);
    }

    function select(id) {
      for (const tab of tabs) {
        const on = tab.dataset.tab === id;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
      }
      for (const page of pages) page.classList.toggle('on', page.dataset.page === id);
      pages[0].parentElement.scrollTop = 0;
      follow(pages.find((page) => page.dataset.page === id));
      onSelect(id);
    }

    tabs[0].parentElement.setAttribute('role', 'tablist');
    tabs.forEach((tab, i) => {
      const id = tab.dataset.tab;
      tab.id = `tab-${id}`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', `page-${id}`);
      tab.addEventListener('click', () => select(id));
      tab.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = tabs[(i + step + tabs.length) % tabs.length];
        select(next.dataset.tab);
        next.focus();
      });
    });
    for (const page of pages) {
      page.id = `page-${page.dataset.page}`;
      page.setAttribute('role', 'tabpanel');
      page.setAttribute('aria-labelledby', `tab-${page.dataset.page}`);
    }
    select(initial);
  }

  return { css, bindTabs };
})();
