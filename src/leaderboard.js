import { t } from './i18n.js';

export function totalStars(stars) {
  return stars.slice(0, 200).reduce((n, s) => n + (Number.isFinite(s) ? Math.max(0, Math.min(3, Math.floor(s))) : 0), 0);
}
export function keepBestStars(stars, level, earned) {
  stars[level] = Math.max(stars[level] || 0, Math.max(0, Math.min(3, Math.floor(earned))));
  return totalStars(stars);
}
const submitted = new Map();
const pending = new Map();
function bounded(promise) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 6000);
    promise.then(v => { clearTimeout(timer); resolve(v); }, e => { clearTimeout(timer); reject(e); });
  });
}
export async function syncStars(stars) {
  const player = window.gp?.player;
  if (!player) return { offline: true };
  try { await bounded(player.ready); } catch { return { offline: true }; }
  const id = player.user?.id;
  if (!id) return { needLogin: true };
  const total = totalStars(stars);
  if (total === 0) return {};
  if ((submitted.get(id) ?? -1) >= total) return { best: submitted.get(id) };
  const prior = pending.get(id);
  if (prior) { await prior; return syncStars(stars); }
  const job = (async () => {
    try {
      const result = await bounded(player.submitScore(total));
      if (typeof result.best === 'number' && !result.offline && !result.needLogin) submitted.set(id, Math.max(total, result.best));
      return result;
    } catch { return { offline: true }; }
  })();
  pending.set(id, job);
  try { return await job; } finally { pending.delete(id); }
}

let veil = null;
let returnFocus = null;
export function leaderboardOpen() { return veil !== null; }
export function closeLeaderboard() {
  veil?.remove(); veil = null;
  returnFocus?.focus(); returnFocus = null;
}

// Stardew Valley oak-wood & parchment pixel-bordered leaderboard modal
let styled = false;
function styles() {
  if (styled) return; styled = true;
  const s = document.createElement('style');
  s.textContent = `
  .star-board-veil{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:rgba(28,16,8,0.72);padding:16px;box-sizing:border-box;color:#3b2110}
  .star-board{width:min(660px,100%);max-height:calc(100dvh - 32px);box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:20px 24px;background:#f7e2b5;border:5px solid #4a2410;box-shadow:inset 0 0 0 4px #a65d29,inset 0 0 0 7px #e09b52,inset 0 0 0 9px #4a2410,0 10px 0 rgba(20,10,4,0.45);image-rendering:pixelated}
  .star-board h2,.star-board p{margin:0}.star-board h2{font-size:clamp(22px,4vw,32px);line-height:1.2;color:#4a2410;text-shadow:0 2px 0 #fff5dc}.star-board p{font-size:15px;line-height:1.35;color:#693c1e}
  .star-board-head,.star-board-foot{display:flex;align-items:center;justify-content:space-between;gap:12px}
  .star-board-summary{padding:8px 14px;font-size:18px;font-weight:bold;background:#ffcf56;border:3px solid #4a2410;box-shadow:inset 0 2px 0 #ffea9e,inset 0 -2px 0 #d99526;color:#3b2110}
  .star-board button{font:inherit;font-size:16px;font-weight:bold;color:#3b2110;background:#fae7be;border:3px solid #4a2410;box-shadow:inset 0 2px 0 #fff7e0,inset 0 -2px 0 #c99652,0 3px 0 rgba(42,20,8,0.35);min-width:48px;min-height:44px;padding:6px 14px;cursor:pointer;flex-shrink:0}
  .star-board button:hover:not(:disabled){background:#ffdf8a}
  .star-board button:active:not(:disabled){transform:translateY(2px);box-shadow:inset 0 2px 0 #c99652}
  .star-board button:disabled{opacity:.45;cursor:default}
  .star-board button:focus-visible{outline:3px dashed #d47b34;outline-offset:3px}
  .star-board-list{min-height:60px;flex:1;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:4px 2px;display:flex;flex-direction:column;gap:6px}
  .star-row{display:grid;grid-template-columns:44px minmax(0,1fr) 100px;gap:10px;align-items:center;min-height:46px;font-size:18px;padding:4px 10px;box-sizing:border-box;background:#fdf0d2;border:2px solid #9e6534}
  .star-row[data-me="true"]{background:#ffe082;border:3px solid #7a3e12}
  .star-rank{font-weight:bold;color:#8c481c}.star-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.star-score{text-align:right;font-weight:bold;color:#8c481c}
  .star-page{display:flex;gap:8px;align-items:center}.star-board-status{min-height:20px;font-size:14px}
  @media(max-height:500px){.star-board{padding:10px 16px;gap:6px}.star-board h2{font-size:22px}.star-board-summary{font-size:15px;padding:5px 10px}.star-row{min-height:36px;font-size:15px}.star-board-rule{display:none}}
  @media(orientation:portrait){
    .star-board-veil{display:flex;align-items:flex-start;justify-content:center;background:linear-gradient(to bottom,rgba(36,18,8,0.45) 0,rgba(36,18,8,0.45) var(--mp-gap-y,38vh),rgba(36,18,8,0.02) var(--mp-gap-y,38vh));padding:calc(10px + var(--sat,0px)) 10px 12px}
    .star-board{width:100%;max-width:560px;max-height:calc(var(--mp-gap-y,38vh) - var(--sat,0px) - 24px);padding:12px 14px;gap:6px}
    .star-board h2{font-size:20px}
    .star-board p{font-size:13px}
    .star-board-rule{display:none}
    .star-board-head,.star-board-foot{flex-wrap:wrap;gap:6px}
    .star-board-summary{font-size:14px;padding:4px 9px}
    .star-board-list{min-height:42px}
    .star-row{grid-template-columns:28px minmax(0,1fr) 74px;gap:6px;font-size:14px;padding:2px 6px;min-height:38px}
    .star-board button{min-height:38px;min-width:40px;padding:4px 10px;font-size:14px}
  }
  `;
  document.head.append(s);
}

export function openLeaderboard(stars, font, click) {
  if (veil) return;
  styles(); returnFocus = document.activeElement;
  const outer = document.createElement('div'); outer.className = 'star-board-veil'; veil = outer;
  const panel = document.createElement('section'); panel.className = 'star-board'; panel.style.fontFamily = font;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'star-board-title');
  outer.append(panel); document.body.append(outer);
  const node = (tag, text, cls = '') => { const n = document.createElement(tag); n.textContent = text; n.className = cls; return n; };
  const button = (text, action) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { click(); action(); }; return b; };
  const head = node('div', '', 'star-board-head');
  const title = node('h2', t('ranking')); title.id = 'star-board-title';
  const close = button(t('back'), closeLeaderboard); close.dataset.action = 'board-close';
  head.append(title, close); panel.append(head);
  panel.append(node('div', t('starTotal', { n: totalStars(stars) }), 'star-board-summary'));
  panel.append(node('p', t('rankingRule'), 'star-board-rule'));
  const list = node('div', '', 'star-board-list'); list.setAttribute('data-mp-scroll', ''); list.setAttribute('aria-live', 'polite'); panel.append(list);
  const status = node('p', t('rankingLoading'), 'star-board-status'); status.setAttribute('role', 'status'); panel.append(status);
  const foot = node('div', '', 'star-board-foot'); panel.append(foot);
  const refresh = button(t('rankingRefresh'), () => void load()); refresh.dataset.action = 'board-refresh';
  const login = button(t('rankingLogin'), () => window.gp?.player.requestLogin()); login.dataset.action = 'board-login';
  const pages = node('div', '', 'star-page');
  let page = 0, rows = [], loading = false;
  const pageText = node('span', '1 / 1');
  const previous = button('‹', () => { page--; render(); }); previous.setAttribute('aria-label', t('rankingPrevious'));
  const next = button('›', () => { page++; render(); }); next.setAttribute('aria-label', t('rankingNext'));
  pages.append(previous, pageText, next); foot.append(refresh, login, pages);
  function render() {
    list.replaceChildren();
    const maxPage = Math.max(1, Math.ceil(rows.length / 5)); page = Math.max(0, Math.min(page, maxPage - 1));
    pageText.textContent = `${page + 1} / ${maxPage}`; previous.disabled = page === 0; next.disabled = page === maxPage - 1;
    if (!rows.length && !loading) list.append(node('p', t('rankingEmpty')));
    rows.slice(page * 5, page * 5 + 5).forEach((entry, i) => {
      const row = node('div', '', 'star-row'); row.dataset.me = String(entry.isMe);
      const name = node('span', entry.name + (entry.isMe ? ` (${t('rankingYou')})` : ''), 'star-name'); name.title = name.textContent;
      row.append(node('span', String(page * 5 + i + 1), 'star-rank'), name, node('span', t('starCount', { n: entry.score }), 'star-score')); list.append(row);
    });
  }
  async function load() {
    if (loading || veil !== outer) return;
    loading = true; refresh.disabled = true; login.hidden = true; status.textContent = t('rankingLoading');
    try {
      if (!window.gp?.player) {
        rows = [{ name: t('rankingLocalPlayer'), score: totalStars(stars), isMe: true }];
        status.textContent = t('rankingLocal');
        refresh.hidden = true;
        outer.dataset.state = 'local';
        return;
      }
      const result = await syncStars(stars);
      const player = window.gp?.player;
      if (!player) throw new Error('unavailable');
      const entries = await bounded(player.topScores(10));
      if (veil !== outer) return;
      rows = entries.filter(e => Number.isFinite(e.score)).sort((a, b) => b.score - a.score).slice(0, 10);
      status.textContent = result.needLogin ? t('rankingGuest') : result.offline ? t('rankingPending') : t('rankingRule');
      login.hidden = !result.needLogin;
      outer.dataset.state = 'ready';
    } catch {
      if (veil !== outer) return;
      rows = []; status.textContent = t('rankingOffline'); outer.dataset.state = 'error';
    } finally {
      loading = false;
      if (veil === outer) { refresh.disabled = false; render(); }
    }
  }
  outer.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); closeLeaderboard(); }
    if (e.key === 'Tab') {
      e.preventDefault();
      const buttons = Array.from(panel.querySelectorAll('button')).filter(b => !b.disabled && !b.hidden);
      const index = buttons.indexOf(document.activeElement);
      buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    }
  });
  close.focus(); render(); void load();
}
