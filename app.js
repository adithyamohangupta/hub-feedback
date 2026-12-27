import { api } from './api.js';
import { KPI, judge, kpisOf, has, val, show, longDate } from './messages.js';
import { answer, ideas, stats } from './assistant.js';
import { readList, addList, excelText, fileText, employeeList, slackIds } from './people.js';
import { groups, series, RANGE } from './trends.js';
import { Swarm } from './swarm.js';
import { score, before, place, highlight, talks, slides } from './insight.js';
const $ = id => document.getElementById(id), app = $('app');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = { today: svg('<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>'), team: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.200 2.600 3.500 5.500"/>'), settings: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>'), 'all-hubs': svg('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>'), example: svg('<circle cx="12" cy="12" r="9"/><path d="M10 8.500v7l5.500-3.500z"/>'), back: svg('<path d="M15 5l-7 7 7 7"/>'), assistant: svg('<path d="M12 3l1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900zM19 16v4M17 18h4"/>'), file: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 17v-3M12 17v-6M15 17v-4"/>'), check: svg('<path d="M4 12.500l5 5L20 6.500"/>'), send: svg('<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>'), search: svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>'), brief: svg('<rect x="3" y="4" width="18" height="12" rx="2.500"/><path d="M12 16v4M8 20h8M10.500 7.500v5l4-2.500z"/>'), more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01"/>'), up: svg('<path d="M6 15l6-6 6 6"/>'), chart: svg('<path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-7"/>'), phone: svg('<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>'), out: svg('<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>') };
const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#ee2f76"/><path d="M8 7h16a3 3 0 0 1 3 3v8.500a3 3 0 0 1-3 3h-7.500L11 26v-4.500H8a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z" fill="#fff"/><path d="M10 18v-2.500M14 18v-6.500M18 18v-4.500M22 18v-7.500" stroke="#cf1259" stroke-width="2.200" stroke-linecap="round"/></svg>';
const TITLE = { today: 'Today', assistant: 'Assistant', team: 'Team', settings: 'Settings', 'all-hubs': 'Hubs' };
let me = null, H = null, N = null, U = { sel: null, open: false, filter: 'all', q: '', draft: null, match: null, pick: null, find: {}, chat: [], ask: false, deliver: null, opened: null, seg: 'overview', kpi: 'all', peek: null, brief: null, page: location.hash.slice(1) }, busy = false, timer = 0;

const LABEL = { held: ['Needs you', 'warn'], wait: ['Ready', ''], queued: ['Sending', ''], sending: ['Sending', ''], sent: ['Sent', 'ok'], dry: ['Test only', ''], failed: ['Not sent', 'warn'], check: ['Please check', 'warn'], skip: ['Left out', ''] };
const isReady = () => !!(H && H.slack && H.people.length && H.limitsOk), example = () => !!api.view && api.view() === 'example';
const TODO = ['held', 'failed', 'check'], DONE = ['sent', 'dry'];
const pill = s => `<span class="pill ${LABEL[s][1]}">${s === 'sent' && example() ? 'Sent (example)' : LABEL[s][0]}</span>`;
const initials = n => esc((n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase());
const steps = () => [
  ['settings', 'Slack link', H.slack ? H.connected || me.local ? H.slack : 'Saved. HQ still has to connect this Slack.' : 'Paste the link of your hub\'s Slack', !!H.slack && (H.connected || me.local)],
  ['team', 'Your team', H.people.length ? `${H.people.length} people` + (me.local || H.people.every(p => p.slack) ? '' : `, ${H.people.filter(p => !p.slack).length} without a confirmed Slack account`) : 'Add everyone with name and ID', H.people.length > 0 && (!!me.local || H.people.every(p => p.slack))],
  ['settings', 'Targets', H.limitsOk ? 'Saved' : 'Check the target for each KPI and save', H.limitsOk]
];
function toast(t) { $('toast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').textContent = ''; }, 4500); }

// ---- today
function today() {
  const S = steps(), run = H.run;
  if (busy) return `<div class="card work" role="status"><div class="scan">${ICON.file}</div><h1>Reading the cockpit</h1><ul>${['Finding who worked', 'Checking every number', 'Writing the messages'].map(t => `<li><i>${ICON.check}</i>${t}</li>`).join('')}</ul></div>`;
  const list = () => `<div class="todo">${S.map(([to, t, d, ok], i) => ok ? '' : `<a href="#${to}"><i>${i + 1}</i><span><b>${t}</b><span class="soft">${esc(d)}</span></span><u>Open</u></a>`).join('')}</div>`;
  if (!run && !example() && RANGE[U.seg]) return `<div class="top"><div><h1>Your ${RANGE[U.seg].toLowerCase()}</h1><p class="soft">${esc(H.name)}</p></div></div>${tabsOf(U.seg)}${trend(U.seg)}`;
  if (!run) { const auto = H.auto && H.approvedOnce, hour = new Date().getHours(); return `<div class="top"><div><h1>${example() ? 'One morning at an example hub' : hour < 11 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}</h1><p class="soft">${esc(H.name)}, ${H.people.length} people</p></div></div>${example() || !me.local ? '' : tabsOf('overview')}
    <div class="intake"><div class="drop" id="drop"><div class="stackpdf" aria-hidden="true"><i></i><i></i><b>${ICON.file}</b></div><h2>${example() ? 'The cockpit is ready' : 'Upload the newest KPI cockpit'}</h2><p>${example() ? 'Made-up people, real app. Nothing is sent.' : 'Once each morning. The PDF covers the last working day.'}</p><button class="btn big" data-a="${example() ? 'sample' : 'pick'}">${example() ? 'Run the example' : 'Choose PDF'}</button>${example() ? '' : '<small class="soft hint">or drop the file here</small>'}</div>
    <div class="then"><h2>What happens next</h2><ol>${[['team', 'Finds who worked', 'Only people in the cockpit get a message.'], ['check', 'Checks every number', 'Anything odd waits for you.'], ['send', auto ? 'Sends the feedback' : 'You press Send all', auto ? 'Private, personal, with a chart.' : own() ? 'The app copies each message and opens your Slack.' : 'Read the messages first, then one click.']].map(([i, t, d]) => `<li><i>${ICON[i]}</i><div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ol></div></div>
    ${example() || S.every(s => s[3]) ? '' : `<div class="card" style="margin-top:20px"><h2 style="margin-bottom:12px">Still open</h2>${list()}</div>`}`; }
  const M = run.messages, c = s => M.filter(m => s.includes(m.state)).length, done = c(DONE), todo = c(TODO), wait = c(['wait']), going = c(['queued', 'sending']), left = c(['skip']);
  const bars = stats(run, H.limits), met = bars.reduce((a, x) => a + x.met, 0), all = bars.reduce((a, x) => a + x.all, 0), star = M.filter(m => { const j = judge(m.data, H.limits); return j.met.length && !j.missed.length; }).length;
  const title = wait ? `${wait} ready to send` : going ? `Sending ${going} ${going === 1 ? 'message' : 'messages'}` : todo ? `${todo} ${todo === 1 ? 'message needs' : 'messages need'} you` : 'Everyone has their feedback';
  if (U.filter === 'todo' && !todo) U.filter = 'all';
  const f = [['all', 'All', M.length], ['ops', 'Ops', M.filter(m => m.role === 'ops').length], ['rider', 'Riders', M.filter(m => m.role === 'rider').length], ['todo', 'Needs you', todo]], q = U.q.trim().toLowerCase();
  const rank = s => TODO.includes(s) ? 0 : s === 'wait' ? 1 : 2;
  const vis = M.filter(m => (U.filter === 'all' || m.role === U.filter || U.filter === 'todo' && TODO.includes(m.state)) && (!q || (m.name + ' ' + m.badge).toLowerCase().includes(q))).sort((a, b) => rank(a.state) - rank(b.state) || (a.name || '').localeCompare(b.name || ''));
  const cur = M.find(m => m.id === U.sel) || vis[0]; U.sel = cur ? cur.id : null;
  const prev = before(H.history, run.date), now = score(bars), diff = prev ? now - prev.score : 0, days = spans();
  const seg = !days && RANGE[U.seg] ? 'overview' : U.seg;
  if (RANGE[seg]) return `<div class="top"><div><h1>Your ${RANGE[seg].toLowerCase()}</h1><p class="soft">${esc(H.name)}</p></div></div>${tabsOf(seg, true)}${trend(seg)}`;
  const more = [api.copyAll && own() && wait && ['copyAll', 'Copy all messages'], !example() && ['pick', 'Upload another PDF'], api.again && ['again', 'Start again']].filter(Boolean);
  return `<div class="top"><div><h1>${title}</h1><p class="soft">${esc(H.name)}, ${longDate(run.date, 'en')}</p></div><div class="row">${wait + odd().length ? `<button class="btn main" data-a="sendAll"${H.connected || me.local ? '' : ' disabled'}>${ICON.send}${H.connected || me.local ? `Send all${wait ? ' ' + wait : ''}` : 'Waiting for Slack'}</button>` : ''}<button class="btn alt bri" data-a="brief" aria-label="Shift briefing">${ICON.brief}<span>Shift briefing</span></button>${example() ? `<button class="btn alt sq" data-a="ask" aria-label="Assistant">${ICON.assistant}</button>` : ''}${more.length ? `<details class="more"><summary class="btn alt sq" aria-label="More">${ICON.more}</summary><div>${more.map(([k, t]) => `<button data-a="${k}">${t}</button>`).join('')}</div></details>` : ''}</div></div>
  ${seg === 'overview' ? '' : notes(run)}${tabsOf(seg, true)}
  ${seg === 'people' ? `<div class="panes${U.open ? ' open' : ''}"><div class="left"><div class="chips" role="group" aria-label="Filter">${f.map(([id, l, n]) => `<button data-f="${id}" aria-pressed="${U.filter === id}">${l} ${n}</button>`).join('')}</div><input id="q" type="search" value="${esc(U.q)}" placeholder="Find a name or ID" aria-label="Find a name or ID">
    <ul class="list" id="list">${vis.map(m => `<li><button data-m="${esc(m.id)}"${m.id === U.sel ? ' aria-current="true"' : ''}><span class="av">${initials(m.name)}</span><span><b>${esc(m.name || 'ID ' + m.badge)}</b><small>${m.role === 'ops' ? 'Ops associate' : 'Rider'}${pips(m)}</small></span>${pill(m.state)}</button></li>`).join('') || '<li style="padding:18px">Nobody matches.</li>'}</ul></div>
    <div class="msg">${cur ? detail(cur) : ''}</div></div>` : overview({ M, bars, now, prev, diff, done, todo, star })}`;
}
const notes = run => run.notes.length ? `<div class="banner">${run.notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>` : '';
const spans = () => me.local ? 1 : (H.history || []).length; // week, month and year need numbers kept on this device
const tabsOf = (seg, run) => `<div class="seg" role="group" aria-label="View">${[['overview', spans() ? 'Day' : 'Overview'], ...(spans() ? Object.entries(RANGE) : []), ...(run ? [['people', 'People']] : [])].map(([k, t]) => `<button data-seg="${k}" aria-pressed="${seg === k}">${t}</button>`).join('')}</div>`;
// ---- overview: the live map first, then the score and what to do with it
function overview({ M, bars, now, prev, diff, done, todo, star }) {
  const h = highlight(H.run, H.limits, H.history), T = H.limits, C = 2 * Math.PI * 52; if (U.kpi !== 'all' && !bars.some(x => x.id === U.kpi)) U.kpi = 'all';
  const id = U.kpi, x = bars.find(b => b.id === id), row = (k, t, met, all, pct) => `<button class="k${k === id ? ' on' : ''}" data-kpi="${k}" aria-pressed="${k === id}"><span>${t}</span><b>${met}<small>/${all}</small></b><i><u style="width:${pct}%"></u></i></button>`;
  const yes = x ? x.met : star, of = x ? x.all : M.length;
  return `<section class="lab"><div class="ks" role="group" aria-label="Choose a target for the map">${row('all', 'All targets', star, M.length, star / M.length * 100)}${bars.map(b => row(b.id, KPI[b.id].en, b.met, b.all, b.pct)).join('')}</div>
    <div class="map"><div class="maph"><h2>${x ? KPI[id].en : 'Your team, live'}</h2><span>${x ? `Target ${id === 'rissue' ? '' : 'under '}${esc(show(id, T[id]))}` : 'Each dot is a person'}</span></div><div id="map"></div>
      <div class="axis"><span><b>${of - yes}</b>${x ? 'Not yet' : 'Some targets open'}</span><span><b>${yes}</b>${x ? 'Target met' : 'All targets met'}</span></div><div class="peek" id="peek">${peek()}</div></div>
    <div class="read"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="#ffffff1f" stroke-width="9"/><circle class="arc" cx="60" cy="60" r="52" fill="none" stroke="#ff6fa3" stroke-width="9" stroke-linecap="round" stroke-dasharray="${now / 100 * C} ${C}" transform="rotate(-90 60 60)"/></svg><div><b id="score">${now}<small>%</small></b><span>targets met</span></div></div>
      <div class="say2">${prev ? `<b class="${diff < 0 ? 'dn' : 'up'}">${diff ? ICON.up : ''}${diff ? `${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'point' : 'points'}` : 'No change'}</b><span>since ${longDate(prev.date, 'en').split(',')[0].split(' ')[0]}</span>` : `<b>${M.length}</b><span>people worked</span>`}<b>${done}<small>/${M.length}</small></b><span>have their feedback</span></div></div></section>
  ${notes(H.run)}${todo ? `<button class="need" data-need>${ICON.assistant}<span><b>${todo} ${todo === 1 ? 'message needs' : 'messages need'} a quick look</b><span>${esc((M.find(m => TODO.includes(m.state)).name || 'A new ID') + (todo > 1 ? ` and ${todo - 1} more` : ''))}</span></span><u>Check now</u></button>` : ''}
  ${h ? `<div class="high"><i>${ICON.chart}</i><div><h2>${h.title}</h2><p>${h.text}</p></div><button class="btn alt sm" data-kpi="${h.id}" data-top>Show on the map</button></div>` : ''}
  ${talkCards()}`;
}
const talkCards = () => { const t = talks(H.run, H.limits); return t.length ? `<h2 class="sect">${['', 'One good conversation', 'Two good conversations', 'Three good conversations'][t.length]} for today</h2><div class="talks">${t.map(({ kind, m, why, say }) => `<button data-open="${esc(m.id)}"><span class="kind">${kind}</span><span class="tw"><span class="av">${initials(m.name)}</span><b>${esc(m.name)}</b></span><span class="soft">${esc(why)}</span><q>${esc(say)}</q></button>`).join('')}</div>` : ''; };
function peek() {
  const m = H.run.messages.find(x => x.id === U.peek); if (!m) return '<span>Tap a dot to see who it is.</span>';
  const id = U.kpi, j = judge(m.data, H.limits), v = id !== 'all' && has(m.data, id) ? `${KPI[id].en} ${show(id, m.data.k[id])}` : `${j.met.length} of ${j.met.length + j.missed.length} targets met`;
  return `<span><b>${esc(m.name || 'ID ' + m.badge)}</b> ${esc(v)}</span><button data-open="${esc(m.id)}">Open message</button>`;
}
const point = id => { U.peek = id; map.focus(id); const p = $('peek'); if (p) p.innerHTML = peek(); };
const map = new Swarm(point, point);
function drawMap() {
  const box = $('map'); if (!box) return; const all = U.kpi === 'all', T = H.limits, burst = U.burst !== H.run.date + H.run.id + (example() ? 'x' : ''); U.burst = H.run.date + H.run.id + (example() ? 'x' : '');
  box.append(map.el); map.sel = U.peek;
  map.set(H.run.messages.map(m => { const j = judge(m.data, T), n = j.met.length + j.missed.length, on = all ? n : has(m.data, U.kpi); return { id: m.id, tag: initials(m.name), u: !on ? null : all ? j.met.length / n : place(U.kpi, m.data.k[U.kpi], T), ok: all ? !j.missed.length : j.met.includes(U.kpi), warn: m.state === 'held' }; }), { line: !all, burst, label: `Map of ${H.run.messages.length} people. The People view lists everyone.` });
  if (burst) countUp($('score'));
}
function countUp(el) { if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const n = parseInt(el.textContent), t0 = performance.now(), f = t => { if (!el.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0) / 1100)); el.firstChild.nodeValue = Math.round(n * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

// ---- progress: the hub over time, never a single person
const W = 320, HT = 96, short = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
function line(days, get, big) {
  const P = days.map((d, i) => [days.length > 1 ? 6 + i / (days.length - 1) * (W - 12) : W / 2, get(d) == null ? null : 8 + (1 - get(d) / 100) * (HT - 16)]).filter(p => p[1] != null), path = P.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(''), z = P[P.length - 1];
  return `<div class="ln${big ? ' big' : ''}"><svg viewBox="0 0 ${W} ${HT}" preserveAspectRatio="none" aria-hidden="true"><path class="mid" d="M0 ${HT / 2}H${W}"/><path class="fill" d="${path}V${HT}H${P[0][0]}Z"/><path class="str" d="${path}"/></svg><i class="dot" style="left:${z[0] / W * 100}%;top:${z[1] / HT * 100}%"></i></div>`;
}
const HUB = { pick: ['Picking time per item', 's'], react: ['Picker reaction time', 's'], prep: ['Trip preparation', 'min'], cust: ['Time at customer', 'min'], issue: ['Issues', '%'], orders: ['Orders per day', ''] };
const num = (v, u) => v == null ? '' : u === '%' ? v + '%' : `${v.toFixed(u ? 1 : 0)}${u ? ' ' + u : ''}`;
// one KPI: the average, the change, and a bar for each day, week or month
function bars(s, { name, unit, goal, low, digits }) {
  const L = s.bars, z = L[L.length - 1], top = unit === '%' && !low ? 116 : Math.max(goal || 0, ...L.map(b => b.v)) * 1.12 || 1, met = b => goal == null ? '' : (low ? b.v < goal : b.v >= goal) ? ' ok' : ' no', word = s.id === 'orders' ? ['more', 'fewer'] : unit === '%' ? ['points more', 'points fewer'] : ['more', 'less'];
  const chip = s.diff == null || s.id === 'orders' ? '' : `<span class="mv ${s.good === false ? 'dn' : s.good ? 'up' : 'eq'}">${s.good != null ? (s.good ? 'Better' : 'Worse') : 'Steady'}</span>`;
  return `<div class="card tr" data-t="${s.id}"><div class="pgh"><h2>${name}</h2>${chip}</div><p class="now"><b>${num(s.avg, unit)}</b> <span class="soft">average${goal == null ? '' : `, target ${low ? 'under ' : ''}${num(goal, unit)}`}</span></p>
    <div class="bs" role="img" aria-label="${esc(L.map(b => `${b.long}: ${num(b.v, unit)}`).join('; '))}">${goal == null ? '' : `<u style="bottom:${goal / top * 100}%"></u>`}${L.map(b => `<span class="b1${met(b)}" title="${esc(`${b.long}: ${num(b.v, unit)}`)}" data-say="${esc(`${b.long}: ${num(b.v, unit)}`)}"><b${L.length > 6 && b !== z ? ' class="hid"' : ''}>${b.v.toFixed(digits)}</b><i style="height:${Math.max(2, b.v / top * 100)}%"></i></span>`).join('')}</div><div class="bl">${L.map((b, i) => `<span>${L.length > 7 && (L.length - 1 - i) % 2 ? '' : b.label}</span>`).join('')}</div>
    <p class="soft tiny say3">${s.diff == null ? 'More days are needed to compare.' : s.diff ? `${unit === '%' ? Math.abs(s.diff) : num(Math.abs(s.diff), unit)} ${word[s.diff > 0 ? 0 : 1]} than ${s.than}` : `The same as ${s.than}`}</p></div>`;
}
function trend(range) {
  const T = H.limits, hub = (H.hubDays || []).map(d => ({ date: d.date, v: d.v })), own = (H.history || []).map(d => ({ date: d.date, v: { score: d.score, ...d.k } }));
  const ids = Object.keys(HUB).filter(id => hub.some(d => d.v[id] != null)), S = ids.map(id => series(hub, range, id, { digits: id === 'orders' ? 0 : 1 })).filter(s => s.bars.length), judged = S.filter(s => s.id !== 'orders' && s.diff != null), up = judged.filter(s => s.good), dn = judged.filter(s => s.good === false), eq = judged.length - up.length - dn.length;
  const P = ['score', ...Object.keys(KPI)].filter(id => own.some(d => d.v[id] != null)).map(id => series(own, range, id, { digits: 0, low: false })).filter(s => s.bars.length);
  const span = D => { const G = groups(D, range).flatMap(g => g.days); return G.length ? `${G.length} working ${G.length === 1 ? 'day' : 'days'}, ${short(G[0].date)}${G.length > 1 ? ` to ${short(G[G.length - 1].date)}` : ''}` : ''; };
  const part = (L, t, c) => L.length ? `<div class="${c}"><h3>${t}</h3>${L.map(s => `<p><b>${HUB[s.id][0]}</b><span>${num(s.from, HUB[s.id][1])} <i aria-label="to">→</i> ${num(s.to, HUB[s.id][1])}</span></p>`).join('')}</div>` : '';
  const fill = !me.local ? '' : `<div class="card fillup"><i>${ICON.chart}</i><div><h2>${hub.length ? 'Add more days' : 'Fill about five weeks at once'}</h2><p class="soft">Choose the PDF "KPI Cockpit" of your hub. The app keeps each day, so the year grows by itself. Money figures are left out.</p></div>${example() ? '' : `<button class="btn${hub.length ? ' alt' : ''}" data-a="pick">Choose PDF</button>`}</div>`;
  return `${S.length ? `<section class="lab sum"><div class="maph"><h2>${judged.length ? `${up.length} better, ${dn.length} worse${eq ? `, ${eq} steady` : ''}` : 'Your hub'}</h2><span>${span(hub)}</span></div>${judged.length ? `<p class="than">${judged[0].now} compared with ${judged[0].than}</p><div class="bw">${part(up, 'Better', 'gd')}${part(dn, 'Worse', 'ws')}</div>` : '<p class="than">More days are needed to compare.</p>'}</section>
    <p class="soft key2"><span><i class="ok"></i>Target met</span><span><i class="no"></i>Not yet</span><span><u></u>Target</span></p><div class="pgs" id="pgs">${S.map(s => bars(s, { name: HUB[s.id][0], unit: HUB[s.id][1], goal: s.id === 'orders' || s.id === 'issue' ? null : T[s.id], low: true, digits: s.id === 'orders' ? 0 : 1 })).join('')}</div>` : fill}
  ${P.length && own.length > 1 ? `<h2 class="sect">People who met their targets</h2><p class="soft pgn">${span(own)}. Hub numbers only, no names.</p><div class="pgs">${P.map(s => bars(s, { name: s.id === 'score' ? 'All targets together' : KPI[s.id].en, unit: '%', goal: null, low: false, digits: 0 })).join('')}</div>` : ''}${S.length ? fill : ''}`;
}
// touch or point at a bar to read it
for (const t of ['pointerover', 'click']) app.addEventListener(t, e => { const b = e.target.closest && e.target.closest('.b1'); if (!b) return; const c = b.closest('.tr'); c.querySelectorAll('.b1').forEach(x => x.classList.toggle('at', x === b)); c.querySelector('.say3').textContent = b.dataset.say; });

// ---- shift briefing: full screen, no names, for a phone, a tablet or the screen on the wall
function briefing() {
  const S = slides(H.run, H.limits, H.history), n = U.brief = Math.min(U.brief, S.length - 1), s = S[n], P = s.days;
  const art = s.kind === 'dots' ? `<div class="bd" aria-hidden="true">${Array.from({ length: s.all }, (_, i) => `<i class="${i < s.met ? 'on' : ''}" style="animation-delay:${i * 28}ms"></i>`).join('')}</div>` : s.kind === 'line' ? line(P, d => d.score, true) : '';
  return `<section class="brief b-${s.kind}${s.good ? ' good' : ''}" aria-live="polite"><div class="bars" aria-hidden="true">${S.map((_, i) => `<i class="${i < n ? 'y' : i === n ? 'now' : ''}${U.play ? ' play' : ''}"></i>`).join('')}</div><div class="bt">${LOGO}<b>Shift briefing</b><button data-a="play" aria-pressed="${!!U.play}">${U.play ? 'Pause' : 'Play on a screen'}</button><button class="x" data-a="up" aria-label="Close">×</button></div>
  <div class="bm" data-a="bnext"><p>${esc(s.small)}</p><h1>${esc(s.big)}</h1>${art}${s.text ? `<p>${esc(s.text)}</p>` : ''}</div>
  <div class="bn"><button data-a="bprev"${n ? '' : ' disabled'}>Back</button><span>${n + 1} of ${S.length}</span><button data-a="bnext">${n < S.length - 1 ? 'Next' : U.play ? 'Again' : 'Done'}</button></div></section>`;
}
let show9 = 0;
function step9(n) { const S = slides(H.run, H.limits, H.history), t = U.brief + n; if (t >= S.length) { if (!U.play) return back(); U.brief = 0; } else U.brief = Math.max(0, t); render(); }

// ---- find or do anything
function palette() {
  if (document.querySelector('dialog[open]') || !H || !me || me.role === 'admin' || !example() && !isReady() || atHome()) return;
  const d = document.createElement('dialog'); d.className = 'pal'; let L = [], at = 0;
  d.innerHTML = `<div class="palq">${ICON.search}<input id="palq" autocomplete="off" placeholder="Find a person, a number or an action" aria-label="Find a person, a number or an action"><button class="x" aria-label="Close">×</button></div><ul></ul>`;
  const q = d.querySelector('input'), ul = d.querySelector('ul'), run = H.run;
  const all = [...(run ? [['Send all messages', 'send', ACT.sendAll], ['Start the shift briefing', 'brief', ACT.brief], ...(spans() ? Object.entries(RANGE).map(([k, t]) => [`See the ${t.toLowerCase()} of the hub`, 'chart', () => { U.page = 'today'; U.seg = k; render(); }]) : []), ...stats(run, H.limits).map(b => [`Map: ${KPI[b.id].en}`, 'today', () => { U.page = 'today'; U.seg = 'overview'; U.kpi = b.id; render(); }])] : []), ...(example() ? [] : [['Upload a PDF', 'file', ACT.pick], ...['today', 'team', 'settings', 'assistant'].map(p => [`Open ${TITLE[p]}`, p, () => open(p)])])];
  const draw = () => { const t = q.value.trim().toLowerCase(); L = [...(run && t ? run.messages.filter(m => (m.name + ' ' + m.badge).toLowerCase().includes(t)).slice(0, 6).map(m => [m.name || 'ID ' + m.badge, null, () => openMsg(m.id), m]) : []), ...all.filter(x => !t || x[0].toLowerCase().includes(t)), ...(t ? [[`Ask: ${q.value.trim()}`, 'assistant', () => { if (example()) U.ask = true; else U.page = 'assistant'; ask(q.value); }]] : [])].slice(0, 9); at = Math.min(at, L.length - 1); ul.innerHTML = L.map(([n, i, , m], k) => `<li><button data-n="${k}" class="${k === at ? 'on' : ''}">${m ? `<span class="av">${initials(m.name)}</span>` : `<i>${ICON[i]}</i>`}<span>${esc(n)}</span></button></li>`).join(''); };
  const pick = k => { const f = L[k]; d.close(); if (f) f[2](); };
  q.oninput = () => { at = 0; draw(); }; d.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : L.length - 1)) % L.length; draw(); } else if (e.key === 'Enter') { e.preventDefault(); pick(at); } };
  d.onclick = e => { if (e.target === d || e.target.closest('.x')) return d.close(); const b = e.target.closest('[data-n]'); if (b) pick(+b.dataset.n); }; d.onclose = () => d.remove();
  document.body.append(d); draw(); d.showModal(); q.focus();
}
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); } else if (U.brief != null && me && ['ArrowRight', 'ArrowLeft', 'Escape'].includes(e.key)) e.key === 'Escape' ? back() : step9(e.key === 'ArrowRight' ? 1 : -1); });
const openMsg = id => { U.page = 'today'; U.ask = false; U.deliver = null; U.brief = null; U.seg = 'people'; U.filter = 'all'; U.q = ''; U.sel = id; U.open = true; render(); scrollTo(0, 0); };

// ---- a picture of one person's day, to paste under the message
async function picture(m) {
  await document.fonts.ready; const de = H.lang === 'de', T = H.limits, j = judge(m.data, T), ids = kpisOf(m.role).filter(id => T[id] != null && has(m.data, id)), c = document.createElement('canvas'), g = c.getContext('2d'), F = (w, z) => { g.font = `${w} ${z}px Manrope,Arial,sans-serif`; }; c.width = 1080; c.height = 330 + ids.length * 124;
  const bg = g.createLinearGradient(0, 0, 0, c.height); bg.addColorStop(0, '#451a3d'); bg.addColorStop(1, '#2d0f28'); g.fillStyle = bg; g.fillRect(0, 0, 1080, c.height); g.fillStyle = '#fff'; F(800, 60); g.fillText(m.name.split(/\s+/)[0], 72, 118, 900); g.fillStyle = '#ecd9e6'; F(600, 34); g.fillText(longDate(H.run.date, H.lang), 72, 172);
  ids.forEach((id, i) => { const y = 262 + i * 124, ok = j.met.includes(id), v = val(m.data.k[id]), w = id === 'rissue' ? (v ? Math.min(1, .5 + v / 20) : .02) : Math.max(.02, Math.min(1, v / T[id] / 2)); g.fillStyle = '#fff'; F(700, 34); g.fillText(KPI[id][H.lang], 72, y); g.textAlign = 'right'; F(800, 38); g.fillText(show(id, m.data.k[id], de), 1008, y); g.textAlign = 'left'; g.fillStyle = '#ffffff26'; g.beginPath(); g.roundRect(72, y + 22, 936, 24, 12); g.fill(); g.fillStyle = ok ? '#74d6a5' : '#ff6fa3'; g.beginPath(); g.roundRect(72, y + 22, 936 * w, 24, 12); g.fill(); if (id !== 'rissue') { g.fillStyle = '#fff'; g.fillRect(538, y + 14, 4, 40); } });
  g.fillStyle = '#ecd9e6'; F(500, 28); g.fillText(de ? 'Weißer Strich: Ziel. Grün: Ziel erreicht.' : 'White line: target. Green: target met.', 72, c.height - 48); return new Promise(ok => c.toBlob(ok, 'image/png'));
}
// on a phone the picture goes to the share sheet, on a computer to the clipboard
const sharing = () => !!window.hubNative || matchMedia('(pointer:coarse)').matches && !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] });
const picWord = () => sharing() ? 'Share picture' : 'Copy picture';
const base64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
async function copyPic(m, b) {
  const o = b.textContent, say = t => { b.textContent = t; setTimeout(() => { b.textContent = o; }, 1800); };
  try {
    if (native) return native.share(await base64(await picture(m)));
    if (sharing()) return await navigator.share({ files: [new File([await picture(m)], 'feedback.png', { type: 'image/png' })] });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture(m) })]); say('Picture copied');
  } catch (e) { if (e.name !== 'AbortError') say('Not possible here'); }
}

const pips = m => { const j = judge(m.data, H.limits), ids = kpisOf(m.role).filter(id => j.met.includes(id) || j.missed.includes(id)); return `<span class="pips" role="img" aria-label="${j.met.length} of ${ids.length} targets met">${ids.map(id => `<i class="${j.met.includes(id) ? 'on' : ''}"></i>`).join('')}</span>`; };
function detail(m) {
  const T = H.limits, de = H.lang === 'de', met = judge(m.data, T).met;
  const ask = { held: !m.name ? `<div class="row"><input id="newname" placeholder="Full name" aria-label="Full name"><button class="btn sm" data-a="name">Save name</button></div>` : !me.local && m.reasons.some(r => /Slack account/.test(r)) ? '<div class="row"><a class="btn sm" href="#team" style="text-decoration:none">Confirm Slack account</a></div>' : '<div class="row"><button class="btn sm" data-do="right">The numbers are right</button><button class="btn alt sm" data-do="skip">Leave out</button></div>',
    failed: '<div class="row"><button class="btn sm" data-do="retry">Try again</button><button class="btn alt sm" data-do="skip">Leave out</button></div>', check: '<div class="row"><button class="btn sm" data-do="arrived">It arrived</button><button class="btn alt sm" data-do="missing">Send it again</button></div>' }[m.state];
  const bars = kpisOf(m.role).filter(id => T[id] > 0 && has(m.data, id)).map(id => `<div class="g${met.includes(id) ? '' : ' miss'}"><span>${KPI[id][H.lang]}</span><div><i style="width:${Math.max(1, Math.min(100, val(m.data.k[id]) / T[id] * 50)) || 1}%"></i></div><b>${esc(show(id, m.data.k[id], de))}</b></div>`).join('');
  return `<div class="card"><div class="row" style="justify-content:space-between"><div><h2>${esc(m.name || 'Name missing')}</h2><span class="soft">${m.role === 'ops' ? 'Ops associate' : 'Rider'}, ID ${esc(m.badge)}</span></div>${pill(m.state)}</div>
  ${ask ? `<div class="ask">${m.reasons.map(esc).join(' ')}${ask}</div>` : m.reasons.length ? `<p class="soft" style="margin-top:10px">${m.reasons.map(esc).join(' ')}</p>` : ''}
  <div class="dm"><div class="from">${LOGO}<b>Hub Feedback</b><span>Private message</span></div><div class="txt">${esc(m.text).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')}</div>${bars ? `<div class="chart">${bars}<small>${de ? 'Die Linie ist das Ziel.' : 'The line is the target.'}</small></div>` : ''}</div>
  <div class="row"><button class="btn alt sm" data-a="copy">Copy text</button>${m.name ? '<button class="btn alt sm" data-a="pic">' + picWord() + '</button>' : ''}${m.state === 'wait' ? '<button class="btn alt sm" data-do="skip">Leave out</button>' : ''}</div></div>`;
}

// ---- assistant
function assistant() {
  const chat = U.chat.map(([q, a], i) => `<div class="q">${esc(q)}</div><div class="a"><i>${ICON.assistant}</i><div>${a.html}${a.copy ? `<button class="btn alt sm" data-ca="${i}">Copy text</button>` : ''}</div></div>`).join('');
  return `<div class="talk"><div class="top"><div><h1>Assistant</h1><p class="soft">${H.run ? `Knows the numbers of ${longDate(H.run.date, 'en')}, your team and your targets.` : 'Knows your team, your targets and how the app works.'}</p></div></div>
  <div class="chat" id="chat" role="log" aria-live="polite">${chat || `<div class="hello"><i>${ICON.assistant}</i><h2>What would you like to know?</h2><p>${H.run ? 'Ask about a person, a KPI or the whole day.' : 'After your first upload I can also answer from the numbers.'}</p></div>`}</div>
  <div class="ideas">${ideas(H.run).map(t => `<button data-idea="${esc(t)}">${t}</button>`).join('')}</div>
  <form class="say" id="say"><input id="question" autocomplete="off" placeholder="${H.run ? 'Ask about a name or a KPI' : 'Ask how something works'}" aria-label="Your question"><button class="btn" aria-label="Ask">${ICON.send}</button></form>
  <p class="soft tiny">Built into the app with fixed rules. No AI account, and your questions stay out of AI services.</p></div>`;
}
function ask(q) { q = q.trim(); if (!q) return; U.chat = [...U.chat, [q.slice(0, 300), answer(q, H)]].slice(-30); render(); const l = document.querySelectorAll('.q'); if (l.length) l[l.length - 1].scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); if (!matchMedia('(pointer:coarse)').matches) $('question').focus({ preventScroll: true }); }

// ---- team: built from the cockpits, named from one employee list
const file = (accept, many, then) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = many; i.hidden = true; i.className = 'chooser'; i.onchange = () => { const f = [...i.files]; i.remove(); if (f.length) then(f); }; document.querySelectorAll('.chooser').forEach(x => x.remove()); document.body.append(i); i.click(); };
async function addPdfs(files) {
  if (U.reading) return; U.reading = files.length; render(); let r;
  try { r = await api.scan(files); } catch (e) { U.reading = 0; render(); return toast(e.message); }
  U.reading = 0; if (r.hub) H = r.hub; for (const p of r.people) { const t = U.draft.find(x => x.id === p.id); if (t) t.role = p.role; else U.draft.push({ name: '', sid: '', ...p }); }
  U.found = r; render(); if (r.bad.length) toast(`Not read: ${r.bad.join(', ')}. Please use the Employee Performance View.`);
}
function useList(text) {
  const l = readList(text); if (!l.people.length && !l.slack.length && !l.noId && !l.twice.length) return toast('No names with an ID were found in this list.');
  const r = addList(U.draft.filter(p => p.id.trim() || p.name.trim()), l); U.draft = r.team; render();
  toast([[r.names && `${r.names} ${r.names === 1 ? 'name' : 'names'} added`, r.slack && `${r.slack} Slack ${r.slack === 1 ? 'account' : 'accounts'} added`].filter(Boolean).join(', ') || (l.people.length || l.slack.length ? 'Everyone in this list is already here' : 'No name was added'), l.noId && `${l.noId} ${l.noId === 1 ? 'row has' : 'rows have'} no ID`, l.twice.length && `${l.twice.join(', ')} ${l.twice.length === 1 ? 'has' : 'have'} two different names, please check`].filter(Boolean).join('. ') + '.');
}
async function useFile(f) { try { const b = await f.arrayBuffer(); useList(/\.xlsx$/i.test(f.name) ? await excelText(b) : fileText(b)); } catch (e) { toast('This list could not be read. Please save it as an Excel file (.xlsx) or CSV.'); } }
// the way a file leaves the app depends on where it runs: phone app, shared page, phone browser, computer
const getList = () => saveFile(employeeList(U.draft.filter(p => p.id.trim() || p.name.trim())), 'employee-list.xlsx', 'Write the names next to the IDs, then upload the list here.');
const copyOut = () => saveFile(new Blob([api.copyOut()], { type: 'application/json' }), `hub-feedback-copy-${new Date().toISOString().slice(0, 10)}.json`, 'Copy saved. It holds your team, so keep it private.');
async function saveFile(blob, filename, done) {
  try {
    if (native && native.save) return native.save(await base64(blob), filename);
    const claudeSave = window.claude && window.claude.use && await window.claude.use('downloads'); if (claudeSave) { await claudeSave.save({ filename, data: blob }); return toast(done); }
    const f = new File([blob], filename, { type: blob.type }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast(done);
  } catch (e) { if (e.name !== 'AbortError') toast('The file was not saved. Please try again.'); }
}
function builder() {
  const D = U.draft.filter(p => p.id.trim() || p.name.trim()), named = D.filter(p => p.name.trim()).length, sl = D.filter(p => p.sid).length, ops = D.filter(p => p.role === 'ops').length, rid = D.filter(p => p.role === 'rider').length, F = U.found;
  return `<div class="build"><section class="card${ops + rid ? ' done' : ''}"><i>${ops + rid ? ICON.check : ICON.file}</i><h2>${ops + rid ? `${ops + rid} people found` : 'Upload your cockpits'}</h2><p class="soft">${U.reading ? `Reading ${U.reading} ${U.reading === 1 ? 'PDF' : 'PDFs'}…` : ops + rid ? `${ops} ops, ${rid} riders${F && F.days ? `, from ${F.days} ${F.days === 1 ? 'day' : 'days'}` : ''}` : 'Choose the PDFs of one week, all at once. Your team is created from them.'}</p><button class="btn${ops + rid ? ' alt' : ''}" data-a="pickPdfs"${U.reading ? ' disabled' : ''}>${ops + rid ? 'Add more PDFs' : 'Choose PDFs'}</button></section>
  <section class="card${D.length && named === D.length ? ' done' : ''}"><i>${D.length && named === D.length ? ICON.check : ICON.team}</i><h2>${D.length ? `${named} of ${D.length} have a name` : 'Employee list'}</h2><p class="soft">${sl ? `${sl} with a Slack account. ` : ''}${D.length && named === D.length ? 'Upload a new list when something changes.' : `Download the list${D.length ? ', the IDs are already in it' : ''}. Write the names, then upload it.`}</p><div class="row"><button class="btn alt" data-a="getList">Download list</button><button class="btn${D.length && named === D.length ? ' alt' : ''}" data-a="pickList">Upload list</button></div><details class="paste"><summary>Or paste a list</summary><textarea id="listtext" rows="3" aria-label="List with IDs and names" placeholder="10012345  Anna Example"></textarea><button class="btn alt sm" data-a="useText">Add names</button></details></section></div>
  <details class="card people" id="rows"${U.rows || D.length && D.length < 4 ? ' open' : ''}><summary>${D.length ? `Check the list, ${D.length} ${D.length === 1 ? 'person' : 'people'}` : 'Or type them in'}</summary>${rowsOf(false)}<button class="btn alt" style="margin-top:14px" data-a="addP">Add person</button>${sidHelp()}</details>`;
}
document.addEventListener('toggle', e => { if (e.target.id === 'rows') U.rows = e.target.open; }, true);
const rowsOf = slack => U.draft.map((p, i) => `<div class="ppl"><span class="av">${initials(p.name)}</span><input data-i="${i}" data-k="name" value="${esc(p.name)}" placeholder="Full name" aria-label="Full name"><input data-i="${i}" data-k="id" value="${esc(p.id)}" placeholder="ID" aria-label="ID" inputmode="numeric">${slack ? `<span class="sl soft">${p.slack ? '✓ ' + esc(p.slackName) : 'No Slack account yet'}</span>` : me.local ? `<input class="sl" data-i="${i}" data-k="sid" value="${esc(p.sid)}" placeholder="Slack member ID, optional" aria-label="Slack member ID, optional">` : '<span class="sl"></span>'}<button class="x" data-x="${i}" aria-label="Remove ${esc(p.name || 'this row')}">×</button></div>`).join('');
const sidHelp = () => me.local ? '<details class="tipbox"><summary>Where is the Slack member ID?</summary><p>In Slack, open the person\'s profile, press the three dots and choose "Copy member ID". It starts with U or W. You can also paste the profile link. With it, the app opens the right person when you send.</p></details>' : '';
function team() {
  if (!U.draft) U.draft = H.people.map(p => ({ ...p }));
  const slack = !me.local, open = H.people.filter(p => !p.slack).length;
  if (!slack) return `<div class="top"><div><h1>Your team</h1><p class="soft">New people appear by themselves when they work. You only add the name.</p></div><button class="btn" data-a="saveP">Save team</button></div>${builder()}`;
  const rows = rowsOf(slack);
  let match = '';
  if (slack && H.connected && open) match = `<div class="card"><h2>${open} ${open === 1 ? 'person needs' : 'people need'} a Slack account</h2><p class="soft">Please check every pair, so nobody gets another person's feedback. You do this once.</p>${!U.match ? '<button class="btn" style="margin-top:14px" data-a="match">Find their Slack accounts</button>' :
    `${U.match.map((p, i) => `<div class="match"><b>${esc(p.name)}</b><div>${p.match ? `<label class="sw"><input type="checkbox" data-c="${i}"${p.on ? ' checked' : ''}> ${esc(p.match.name)}${p.match.nick ? ` (${esc(p.match.nick)})` : ''}</label>` : `<input data-s="${i}" id="s${i}" placeholder="Search in Slack" aria-label="Search Slack account for ${esc(p.name)}" value="${esc(p.q || '')}"><div class="found">${(p.found || []).map((u, n) => `<button class="btn alt sm" data-u="${i}:${n}">${esc(u.name)}${u.nick ? ` (${esc(u.nick)})` : ''}</button>`).join('')}</div>`}</div></div>`).join('')}<button class="btn" style="margin-top:14px" data-a="confirm">These pairs are right</button>`}</div>`;
  return `<div class="top"><div><h1>Your team</h1><p class="soft">Name and ID, as in the cockpit. Or copy both columns from Excel and paste them into a name field.</p></div><div class="row"><button class="btn alt" data-a="addP">Add person</button><button class="btn" data-a="saveP">Save team</button></div></div><div class="stack">${match}<div class="card" id="rows">${rows || '<p>Nobody here yet. Choose "Add person" to start.</p>'}</div></div>`;
}
// ---- settings
const units = [...Object.keys(KPI).filter(id => KPI[id].t != null).map(id => [id, KPI[id].en, KPI[id].unit.trim(), KPI[id].role]), ['design', 'Trip time difference, hub design', 'min', 'rider']];
const targets = () => `<div class="cols">${['ops', 'rider'].map(r => `<div class="card"><h2>${r === 'ops' ? 'Targets for ops associates' : 'Targets for riders'}</h2>${units.filter(u => u[3] === r).map(([id, l, u]) => `<div class="lim"><label for="l-${id}">${l}</label><input id="l-${id}" data-l="${id}" type="number" step="0.1" value="${H.limits[id]}"><span class="soft">${u}</span></div>`).join('')}</div>`).join('')}</div>
  <div class="card"><h2>Messages</h2><div class="row" style="margin:12px 0"><label for="lang">Language</label><select id="lang" style="width:auto"><option value="en">English</option><option value="de"${H.lang === 'de' ? ' selected' : ''}>Deutsch</option></select></div><div${me.local ? ' hidden' : ''}><label class="sw"><input type="checkbox" id="auto"${H.auto ? ' checked' : ''}> Send automatically after the upload</label><p class="soft">Off: you press "Send all" after each upload. On: messages go out by themselves${H.approvedOnce ? '' : ', starting with your second upload'}. Messages with a problem always wait for you.</p></div></div>`;
const slackBox = button => `<div class="row"><input id="slack" style="flex:1 1 260px;width:auto" value="${esc(H.slack)}" placeholder="https://yourhub.slack.com" aria-label="Slack link" inputmode="url">${button}</div>`;
const settings = () => `<div class="top"><h1>Settings</h1></div><div class="stack"><div class="card"><h2>Slack link</h2><p class="soft" style="margin-bottom:12px">${me.local ? 'The app opens this Slack when you send.' : H.connected ? '✓ Connected' : 'Saved. HQ still has to connect this Slack once.'}</p>${slackBox('<button class="btn" data-a="saveS">Save link</button>')}</div>${targets()}
  <div><button class="btn" data-a="saveL">Save targets and messages</button></div>${api.vault ? privacy() : ''}</div>`;
const privacy = () => { const on = api.vault.on(); return `<div class="card"><h2>Your data</h2><p class="soft">Team, PDFs and results stay in this app on this device. Nobody else can open them through the link.</p>${api.vault.can ? `<div class="row" style="margin:16px 0 0">${on ? '<span class="pill ok">PIN is on</span><button class="btn alt" data-a="pinOff">Turn the PIN off</button>' : '<input id="newpin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="New PIN, 6 digits or more" aria-label="New PIN, 6 digits or more" style="flex:1 1 220px;width:auto"><button class="btn" data-a="pinOn">Turn the PIN on</button>'}</div><p class="soft tiny" style="margin-top:8px">${on ? 'The app asks for it when you open it.' : 'Useful when several people use this device. If you forget the PIN, the app starts empty again.'}</p>` : ''}<div class="row" style="margin-top:18px"><button class="btn alt" data-a="copyOut">Save a copy</button><button class="btn alt" data-a="copyIn">Load a copy</button></div><p class="soft tiny" style="margin-top:8px">For a new phone or a second device. The copy holds your team and the history of the hub, not the results of single people.</p><button class="btn alt" style="margin-top:18px" data-a="wipe">Delete all my data</button></div>`; };
async function pinOn() { const v = $('newpin').value; if (!/^\d{6,12}$/.test(v)) { $('newpin').focus(); return toast('Please use 6 to 12 digits.'); } await api.vault.lock(v); render(); toast('The PIN is on.'); }
async function pinOff() { await api.vault.open(); render(); toast('The PIN is off.'); }
async function copyIn(f) {
  let o; try { o = JSON.parse(await f.text()); if (o.app !== 'hub-feedback') throw 0; } catch (e) { return toast('This is not a copy from Hub Feedback.'); }
  const d = document.createElement('dialog'); d.innerHTML = `<h2>Load this copy?</h2><p>It replaces the Slack link, team and targets on this device. Days in the week, month and year view are added to yours.</p><form method="dialog" class="row"><button class="btn" value="yes">Load the copy</button><button class="btn alt" value="">Cancel</button></form>`;
  document.body.append(d); d.onclose = () => { d.remove(); if (d.returnValue === 'yes') { U.draft = null; U.step = null; go(() => api.copyIn(o), 'Copy loaded'); }; }; d.showModal();
}
function wipe() {
  const d = document.createElement('dialog'); d.innerHTML = `<h2>Delete everything on this device?</h2><p>Your Slack link, team, results and progress are removed. This can't be undone. Messages you already sent stay in Slack.</p><form method="dialog" class="row"><button class="btn" value="yes">Delete all my data</button><button class="btn alt" value="">Cancel</button></form>`;
  document.body.append(d); d.onclose = async () => { d.remove(); if (d.returnValue !== 'yes') return; await api.vault.wipe(); location.hash = ''; location.reload(); }; d.showModal();
}

// ---- guided setup: one step at a time, no menu until it is finished
const firstOpen = () => !H.slack ? 0 : !H.people.length ? 1 : 2;
function setup() {
  const last = firstOpen(), n = U.step = Math.min(U.step == null ? last : U.step, last), names = ['Slack link', 'Your team', 'Targets'];
  if (n === 1 && !U.draft) { U.draft = H.people.map(p => ({ ...p })); if (!U.draft.length && !me.local) U.draft.push({ id: '', name: '' }); }
  const text = [['Add your Slack link', 'Open Slack in the browser and copy the address. It looks like https://yourhub.slack.com.'], ['Add your team', me.local ? 'Upload last week\'s KPI cockpits, then one employee list with the names. That is all.' : 'Type each name with the ID from the cockpit. Or copy both columns from Excel and paste them into a name field.'], ['Check your targets', 'These numbers are only examples. Enter the targets of your own hub.']][n];
  const body = [() => `<div class="card">${slackBox('')}</div>`, () => me.local ? builder() : `<div class="card" id="rows">${rowsOf(false)}<button class="btn alt" style="margin-top:14px" data-a="addP">Add person</button></div>`, () => `<div class="stack">${targets()}</div>`][n]();
  return `<ol class="path">${names.map((t, i) => `<li class="${i < n ? 'y' : i === n ? 'now' : ''}"${i === n ? ' aria-current="step"' : ''}><i>${i < n ? '✓' : i + 1}</i>${t}</li>`).join('')}</ol>
  <div class="top"><div><h1>${text[0]}</h1><p class="soft">${text[1]}</p></div></div>${body}
  <div class="row next">${n ? '<button class="btn alt" data-a="up">Back</button>' : ''}<button class="btn" data-a="${['saveS', 'saveP', 'saveL'][n]}">${n === 2 ? 'Finish setup' : 'Save and continue'}</button></div>${n || !api.copyIn ? '' : '<p class="soft" style="margin-top:22px">New phone? <button class="lnk" data-a="copyIn">Load a saved copy</button></p>'}`;
}

// ---- hubs, only for HQ admins
function network() {
  const L = N.hubs, c = s => L.filter(h => h.status === s).length, x = L.find(h => h.id === U.pick) || L[0], word = { done: 'Feedback sent', busy: 'Sending now', wait: 'Waiting for the manager', none: 'No upload yet' }, k = {};
  L.forEach(h => Object.entries(h.k).forEach(([id, [a, b]]) => { k[id] = k[id] || [0, 0]; k[id][0] += a; k[id][1] += b; }));
  const bars = Object.entries(k).map(([id, [a, b]]) => [id, Math.round(a / b * 100)]).sort((a, b) => a[1] - b[1]);
  return `<div class="top"><div><h1>${L.length ? `${c('done')} of ${L.length} ${L.length === 1 ? 'hub is' : 'hubs are'} done` : 'Add your first hubs'}</h1><p class="soft">Hubs only. HQ never sees the feedback of a single person.</p></div></div>
  ${L.length ? `<div class="key"><span><i style="background:var(--ok)"></i>Sent ${c('done')}</span>${c('busy') ? `<span><i style="background:var(--okbg)"></i>Sending ${c('busy')}</span>` : ''}<span><i style="background:var(--warn)"></i>Waiting for the manager ${c('wait')}</span><span><i style="background:var(--soft)"></i>No upload yet ${c('none')}</span></div>
  <div class="cells">${L.map(h => `<button class="${h.status}" data-n="${h.id}" aria-pressed="${x === h}" title="${esc(h.name)}" aria-label="${esc(h.name)}, ${word[h.status]}">${esc(h.name.replace(/^Hub 0*/, ''))}</button>`).join('')}</div>
  <div class="duo"><div class="card"><h2>${esc(x.name)}</h2><p class="soft">${word[x.status]}</p><dl class="facts"><dt>Team</dt><dd>${x.team}</dd><dt>Worked</dt><dd>${x.worked || 'not known'}</dd><dt>Sent</dt><dd>${x.sent}</dd><dt>Targets met</dt><dd>${x.pct == null ? 'not shown' : x.pct + '%'}</dd>${me.local ? '' : `<dt>Slack</dt><dd>${x.connected ? 'connected' : 'not connected'}</dd>`}</dl>${(x.managers || []).map(e => `<div class="row" style="justify-content:space-between;margin-top:10px"><span style="overflow-wrap:anywhere">${esc(e)}</span><button class="btn alt sm" data-rm="${esc(e)}">Remove</button></div>`).join('')}</div>
  <div class="card"><h2>${bars.length ? `Hardest target: ${KPI[bars[0][0]].en.toLowerCase()}` : 'No numbers yet'}</h2><p class="soft" style="margin-bottom:8px">People who met each target, all hubs together</p>${bars.map(([id, v], i) => `<div class="b${i ? '' : ' low'}"><span>${KPI[id].en}</span><div><i style="width:${v}%"></i></div><b>${v}%</b></div>`).join('')}</div></div>` : ''}
  ${me.local ? '' : `<div class="cols"><div class="card"><h2>Add hubs</h2><p class="soft">One per line: name, hub code, manager email</p><textarea id="hubtext" rows="5" style="margin:12px 0" aria-label="Hubs" placeholder="Hub North, de_abc_north, manager@company.com"></textarea><button class="btn" data-a="addH">Save hubs</button></div>
  <div class="card"><h2>Slack</h2><p class="soft">Connect each Slack once. After that, managers only add their link.</p><ul>${N.workspaces.map(w => `<li>${esc(w.name)} (${esc(w.domain)}.slack.com)</li>`).join('') || '<li>Nothing connected yet</li>'}</ul><a class="btn" style="display:inline-block;margin-top:12px;text-decoration:none" href="${api.install}">Connect a Slack</a></div></div>`}`;
}

// ---- start page and sign-in: what an employee gets, next to the way in
const hero = (buttons, line) => `<main class="hero"><div class="pitch"><div class="logo">${LOGO}Hub Feedback</div><h1>Your team's numbers, turned into personal feedback</h1><p>${line}</p><div class="row">${buttons}</div><ol><li><b>Set up once</b>Slack link, team, targets</li><li><b>Upload each morning</b>One PDF, one click</li><li><b>Everyone hears from you</b>Private, fair, with a chart</li></ol></div>
  <div class="stage" aria-hidden="true"><div class="console"><div class="maph"><h2 id="hk"></h2><span>42 people</span></div><div id="heromap"></div><div class="axis"><span>Not yet</span><span>Target met</span></div></div>
  <div class="note"><div class="from">${LOGO}<b>Hub Feedback</b><span>8:02</span></div><p><b>Hi Lena!</b> You met four of five targets on Saturday. Great job!</p><p><b>Focus today</b> Ask for restocking as soon as you see an empty shelf.</p></div></div></main>`;
const demo = new Swarm(); let turn = 0, loop = 0;
function heroMap() {
  clearTimeout(loop); const b = $('heromap'); if (!b) return; if (!b.firstChild) b.append(demo.el);
  const n = turn++ % 4; $('hk').textContent = ['Picking time', 'Missed restocking', 'Trip preparation', 'Time at customer'][n];
  demo.set(Array.from({ length: 42 }, (_, i) => { const v = Math.abs(Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453) % 1, u = Math.min(.97, .12 + v * .8 + (n % 2 ? -.06 : .06)); return { id: i, tag: 'LOMJATENFSRP'[i % 12] + 'BKSMTWHA'[i % 8], u, ok: u > .5 }; }), { burst: turn === 1 });
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) loop = setTimeout(heroMap, 3200);
}

// ---- send all: one question first, because a sent message cannot be taken back
const odd = () => H.run.messages.filter(m => m.state === 'held' && m.name && !m.reasons.some(r => /Slack account/.test(r)));
function sendAll() {
  const ready = H.run.messages.filter(m => m.state === 'wait').length, o = odd(), stuck = H.run.messages.filter(m => m.state === 'held').length - o.length, people = n => `${n} ${n === 1 ? 'person' : 'people'}`, d = document.createElement('dialog');
  d.innerHTML = `<h2>Send feedback to ${people(ready)}?</h2><p>${own() ? 'You send from your own Slack. For each person the app copies the message and opens Slack, then you paste and send.' : 'Everyone gets their own message, in private. Sent messages can\'t be taken back.'}</p>${notes(H.run)}${o.length ? `<label class="sw"><input type="checkbox" id="oddtoo"${ready ? '' : ' checked'}><span>Also send ${o.length === 1 ? 'the message' : `the ${o.length} messages`} with an unusual number: ${esc(o.slice(0, 4).map(m => m.name).join(', '))}${o.length > 4 ? ' and others' : ''}</span></label>` : ''}${stuck ? `<p class="soft">${people(stuck)} can't get a message yet, because a name or a confirmed Slack account is missing.</p>` : ''}${example() ? '<p class="soft">This is the example, so nothing really goes out.</p>' : ''}<form method="dialog" class="row"><button class="btn" value="yes">${own() ? 'Start' : 'Send all'}</button><button class="btn alt" value="">Cancel</button></form>`;
  document.body.append(d); const box = d.querySelector('input'), head = d.querySelector('h2'), yes = d.querySelector('[value=yes]');
  const count = () => { const n = ready + (box && box.checked ? o.length : 0); head.textContent = n ? `Send feedback to ${people(n)}?` : 'Nobody is selected'; yes.disabled = !n; }; if (box) box.onchange = count; count();
  d.onclose = async () => {
    const all = d.returnValue === 'yes', also = box && box.checked; d.remove(); if (!all) return;
    await go(async () => { let h = H; if (also) for (const m of o) h = await api.message(m.id, 'right'); const ids = h.run.messages.filter(m => m.state === 'wait').map(m => m.id); if (own()) { U.deliver = ids; U.opened = null; scrollTo(0, 0); return h; } return ids.length ? api.approve(h.run.id, ids) : h; }, own() ? '' : example() ? 'Done. This is the example, so nothing reached Slack.' : 'Your messages are on their way');
  };
  d.showModal();
}

// ---- no server connected: the app copies each message and opens that person in the manager's own Slack
const own = () => !!me.local && !example();
const slackOf = m => { const p = H.people.find(x => x.id === m.badge), base = H.slack.replace(/\/$/, ''); const L = p && p.sid ? p.sid.split(' ').map(x => base + (x[0] === 'W' && /enterprise/.test(base) ? '/user/@' : '/team/') + x) : []; return { href: L[0] || base + '/', more: L.slice(1), exact: !!L.length }; };
const queue = () => U.deliver ? H.run.messages.filter(m => U.deliver.includes(m.id) && m.state === 'wait') : [];
function deliver() {
  const total = U.deliver.length, q = queue(), m = q[0], n = total - q.length;
  if (!m) return `<div class="card finish">${Array.from({ length: 26 }, (_, i) => `<s style="--x:${(i * 37 % 100) - 50};--d:${i % 7 * 60}ms;--c:${['#ff6fa3', '#74d6a5', '#ffc27a', '#b98cff'][i % 4]}"></s>`).join('')}<i>${ICON.check}</i><h1>All messages are done</h1><p class="soft">Everyone on your list has been taken care of.</p><button class="btn big" data-a="up">Back to today</button></div>`;
  const to = slackOf(m), opened = U.opened === m.id;
  return `<div class="post"><div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}" aria-label="Messages done"><i style="width:${n / total * 100}%"></i></div><p class="soft">${n + 1} of ${total}</p>
  <div class="who"><span class="av">${initials(m.name)}</span><div><h1>${esc(m.name)}</h1><span class="soft">${m.role === 'ops' ? 'Ops associate' : 'Rider'}, ID ${esc(m.badge)}</span></div></div>
  <div class="row acts"><a class="btn big${opened ? ' alt' : ''}" id="toslack" href="${esc(to.href)}" target="_blank" rel="noopener">${ICON.send}${opened ? 'Open Slack again' : 'Copy and open Slack'}</a>${to.more.map(h => `<a class="btn big alt" href="${esc(h)}" target="_blank" rel="noopener">Second account</a>`).join('')}<button class="btn big${opened ? '' : ' alt'}" data-a="sentNext">Sent, next</button><button class="btn alt" data-a="picNext">${picWord()}</button><button class="btn alt" data-a="skipNext">Leave out</button></div>
  <p class="how">${to.exact ? 'Slack opens this person. Press Message, paste and send.' : `Slack opens. Find <b>${esc(m.name)}</b>, paste and send. `}</p>
  <div class="card"><div class="txt" id="posttext">${esc(m.text).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')}</div></div></div>`;
}
const native = window.hubNative || null; // inside the Android or iPhone app
function copyNow(t) {
  if (native) return native.copy(t);
  const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.append(a); a.select(); let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) {} a.remove();
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => {}, () => { if (!ok) toast('Copying was blocked. Please mark and copy the text below.'); }); else if (!ok) toast('Copying was blocked. Please mark and copy the text below.');
}
app.addEventListener('click', e => { if (e.target.closest('#toslack')) { const m = queue()[0]; copyNow(m.text); U.opened = m.id; setTimeout(render, 400); } });
const settle = what => { const m = queue()[0]; if (m && navigator.vibrate) navigator.vibrate(12); if (m) go(() => api.message(m.id, what)).then(() => scrollTo(0, 0)); };

// ---- install on a phone or computer
let prompt = null; const framed = window.top !== window, standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const canInstall = () => !native && !framed && !standalone && isSecureContext;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
function install() {
  if (prompt) { prompt.prompt(); prompt = null; return; }
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, d = document.createElement('dialog');
  d.innerHTML = `<h2>Install Hub Feedback</h2><ol>${(ios ? ['Open this page in Safari.', 'Tap the Share button.', 'Choose "Add to Home Screen", then "Add".'] : ['Open this page in Chrome.', 'Tap the menu with three dots.', 'Choose "Install app" or "Add to Home screen".']).map(t => `<li>${t}</li>`).join('')}</ol><form method="dialog"><button class="btn">Done</button></form>`;
  document.body.append(d); d.onclose = () => d.remove(); d.showModal();
}
if (!native && !framed && 'serviceWorker' in navigator) {
  let had = !!navigator.serviceWorker.controller, seen = Date.now(), fresh1 = false; const calm = () => me && !busy && !U.deliver && !U.draft && !U.reading && !document.querySelector('dialog[open]');
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) fresh1 = true; had = true; if (fresh1 && calm()) location.reload(); }); // a new version is there: show it, but never in the middle of sending
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; if (fresh1 && calm()) return location.reload(); if (Date.now() - seen > 6e5) { seen = Date.now(); try { (await navigator.serviceWorker.getRegistration()).update(); } catch (e) {} } });
}

// ---- frame
const pages = () => me.role === 'admin' ? ['all-hubs'] : ['today', 'assistant', 'team', 'settings'];
const page = () => { const h = U.page, P = pages(); return P.includes(h) ? h : P[0]; };
function render() {
  if (!me) return;
  const p = page(), act = document.activeElement, id = act && act.id, pos = id === 'q' ? act.selectionStart : 0, y = $('list') ? $('list').scrollTop : 0;
  const mode = { dry: 'Practice mode: nothing is sent to Slack.', test: 'Test mode: every message goes to the tester, not to employees.' }[me.mode];
  const foot = api.footer ? `<p class="foot">${api.footer()}</p>` : '', note = mode ? `<div class="banner">${mode}</div>` : '';
  const backer = depth() ? `<button class="backer" data-a="up" aria-label="Back">${ICON.back}<span>Back</span></button>` : '';
  const bare = (inner, button) => `<header class="bar"><div class="lead">${backer}</div><div class="logo">${LOGO}Hub Feedback</div>${button}</header><main class="mid">${note}${inner}${foot}</main>`;
  const out = '<button class="btn sm ghost" data-a="logout">Sign out</button>';
  const inst = canInstall() ? `<button class="btn alt" data-a="install">Install app</button>` : '';
  if (api.view && api.view() === 'home') app.innerHTML = hero(`<button class="btn big" data-a="own">${isReady() ? 'Open my hub' : H.slack ? 'Continue my setup' : 'Set up my hub'}</button><button class="btn big alt" data-a="example">See an example</button>${inst}`, 'For hub managers. No AI account needed.') + foot;
  else if (example()) app.innerHTML = bare(U.ask && H.run ? assistant() : today(), '<button class="btn sm ghost" data-a="leave"><span>Leave<span class="w"> the example</span></span></button>');
  else if (me.role !== 'admin' && !isReady()) app.innerHTML = bare(setup(), api.view ? '' : out);
  else {
    const extra = [canInstall() ? `<button data-a="install">${ICON.phone}<span>Install<span class="w"> app</span></span></button>` : '', api.view ? `<button data-a="example">${ICON.example}<span><span class="w">See the </span>example</span></button>` : `<button data-a="logout">${ICON.out}Sign out</button>`].join('');
    app.innerHTML = `<div class="shell"><aside class="side">${backer}<div class="logo">${LOGO}<span>Hub Feedback${H ? `<small>${esc(H.name)}</small>` : ''}</span></div><nav aria-label="Pages">${pages().map(x => `<a href="#${x}"${x === p ? ' aria-current="page"' : ''}>${ICON[x]}<span>${TITLE[x]}</span></a>`).join('')}</nav><span class="sp"></span><div class="extra"><button data-a="find" aria-label="Find anything">${ICON.search}<span class="w">Find anything</span></button>${extra}</div>${me.email ? `<small class="mail">${esc(me.email)}</small>` : ''}</aside>
    <main>${note}${U.deliver && H.run ? deliver() : { today, assistant, team, settings, 'all-hubs': network }[p]()}${foot}</main></div>`;
  }
  if (U.brief != null && H && H.run) app.insertAdjacentHTML('beforeend', briefing()); else U.brief = null;
  document.body.classList.toggle('still', U.brief != null); clearTimeout(show9); if (U.brief != null && U.play) show9 = setTimeout(() => step9(1), 9000);
  drawMap(); heroMap(); const kon = document.querySelector('.k.on'), ks = kon && kon.parentNode; if (ks && ks.scrollWidth > ks.clientWidth) ks.scrollLeft = kon.offsetLeft - ks.offsetLeft - 20;
  if ($('list')) $('list').scrollTop = y;
  if (id === 'q' && $('q')) { $('q').focus(); $('q').setSelectionRange(pos, pos); }
  track();
  clearTimeout(timer);
  if (p === 'today' && H && H.run && H.run.messages.some(m => ['queued', 'sending'].includes(m.state))) timer = setTimeout(refresh, 2500);
}
async function refresh() { if ($('newname') && $('newname').value) { timer = setTimeout(refresh, 2500); return; } try { H = await api.hub(); render(); } catch (e) { timer = setTimeout(refresh, 8000); } }
async function go(fn, ok) { try { const r = await fn(); if (r && r.limits) H = r; else if (r && r.hubs) N = r; if (ok) toast(ok); } catch (e) { if (e.status === 401) return welcome(); toast(e.message); return false; } render(); return true; }
async function upload(file) { if (!file || busy || !me || !H) return; if (!example() && !isReady()) return toast('Please finish the setup first.'); if (example() && !file.demo) return toast('This is the example. Leave it to upload your own cockpit.'); busy = true; U.chat = []; U.ask = false; U.deliver = null; U.seg = 'overview'; U.kpi = 'all'; U.peek = null; U.brief = null; U.burst = ''; U.sel = null; U.open = false; U.filter = 'all'; U.q = ''; U.page = 'today'; render(); let r, err; try { r = await api.upload(file); } catch (e) { err = e; } busy = false; if (r) H = r; if (r && r.filled) { U.seg = 'month'; setTimeout(() => toast(`${r.filled} days read. New days are added each time.`)); } if (err) toast(err.message); render(); }
async function copy(t, b) { const o = b.textContent; try { if (native) native.copy(t); else await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Copying was blocked'; } setTimeout(() => { b.textContent = o; }, 1500); }
const cur = () => H.run.messages.find(m => m.id === U.sel);
const fresh = () => { U = { ...U, seg: 'overview', kpi: 'all', peek: null, brief: null, burst: '', sel: null, draft: null, step: null, match: null, found: null, rows: false, reading: 0, open: false, filter: 'all', q: '', chat: [], ask: false, deliver: null }; };
const enter = v => { if (busy) return; fresh(); U.page = 'today'; go(() => api.open(v)); scrollTo(0, 0); };
const next = () => { if (U.step != null) U.step = isReady() ? null : U.step + 1; U.draft = null; render(); scrollTo(0, 0); };
const sidOf = v => slackIds(v).join(' '), keepP = p => ({ id: p.id, name: p.name, ...(p.sid && { sid: p.sid }), ...(p.role && { role: p.role }) });
const good = p => (p.name.trim() || me.local && p.role) && /^\d{4,12}$/.test(p.id.trim());
const ACT = {
  pick: () => $('pdf').click(), install, ask: () => { if (example()) { U.ask = !U.ask; render(); scrollTo(0, 0); } else open('assistant'); }, sample: () => upload(api.sample), own: () => enter('own'), example: () => enter('example'), home: () => enter('home'), leave: () => enter('own-or-home'), up: back, again: () => { U.chat = []; U.ask = false; U.deliver = null; go(api.again); },
  copy: b => copy(cur().text, b), copyAll: b => copy(api.copyAll(), b),
  sendAll, find: palette, pic: b => copyPic(cur(), b), picNext: b => copyPic(queue()[0], b),
  brief: () => { U.page = 'today'; U.ask = false; U.deliver = null; U.play = false; U.brief = 0; render(); }, bnext: () => step9(1), bprev: () => step9(-1), play: () => { U.play = !U.play; if (U.play && document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {}); render(); },
  sentNext: () => settle('sent'), skipNext: () => settle('skip'),
  name: () => { const v = $('newname').value.trim(), m = cur(); if (v) { U.draft = null; go(() => api.people([...H.people.filter(p => p.id !== m.badge).map(keepP), { ...keepP(H.people.find(p => p.id === m.badge) || {}), id: m.badge, name: v }]), 'Name saved'); } },
  pickPdfs: () => file('application/pdf,.pdf', true, addPdfs), getList, copyOut, copyIn: () => file('.json,application/json', false, f => copyIn(f[0])), pinOn, pinOff, wipe, pickList: () => file('.csv,.txt,.tsv,.xlsx,text/csv,text/plain', false, f => useFile(f[0])), useText: () => { const v = $('listtext').value; if (v.trim()) useList(v); else $('listtext').focus(); },
  addP: () => { U.rows = true; U.draft.push({ id: '', name: '' }); render(); const a = document.querySelectorAll('[data-k=name]'); a[a.length - 1].focus(); },
  saveP: async () => { const setting = !isReady(), d = U.draft.filter(p => p.name.trim() || p.id.trim()), bad = d.find(p => !good(p)); if (bad) return toast(`"${bad.name || bad.id}" needs a name and a number as ID.`); const odd1 = me.local && d.find(p => p.sid && p.sid.trim() && !sidOf(p.sid)); if (odd1) return toast(`The Slack member ID of ${odd1.name} should start with U or W.`); if (setting && !d.length) return toast(me.local ? 'Upload your cockpits or paste a list first.' : 'Add at least one person.'); U.match = null; if (await go(() => api.people(d.map(p => keepP({ id: p.id.trim(), name: p.name.trim(), sid: me.local && sidOf(p.sid), role: p.role }))), 'Team saved')) { U.draft = null; if (setting) next(); else render(); } },
  match: () => go(async () => { U.match = (await api.match()).list.map(p => ({ ...p, on: !!p.match })); }),
  confirm: async () => { const l = U.match.filter(p => p.match && p.on); if (!l.length) return toast('Choose at least one Slack account.'); if (await go(() => api.confirm(l.map(p => ({ id: p.id, slack: p.match.id }))), 'Slack accounts saved')) { U.match = null; U.draft = null; render(); } },
  saveS: async () => { const setting = !isReady(), v = $('slack').value; if (await go(() => api.slack(v), 'Slack link saved') && setting) next(); },
  saveL: async () => { const setting = !isReady(); const l = {}; document.querySelectorAll('[data-l]').forEach(e => { l[e.dataset.l] = parseFloat(e.value); }); const b = { limits: l, lang: $('lang').value, auto: $('auto').checked }; if (await go(() => api.limits(b), setting ? 'Your hub is ready' : 'Saved') && setting) { U.page = 'today'; next(); } },
  addH: () => { const v = $('hubtext').value; go(() => api.addHubs(v), 'Hubs saved'); }, logout: async () => { await api.logout().catch(() => {}); welcome(); }
};
app.addEventListener('click', e => {
  const b = e.target.closest('button,.bm'); if (!b) return; const d = b.dataset;
  if (d.a) return ACT[d.a](b);
  if (d.open) return openMsg(H.run.messages.find(m => String(m.id) === d.open).id);
  if (d.need != null) { U.seg = 'people'; U.filter = 'todo'; U.sel = null; render(); return scrollTo(0, 0); }
  if (d.kpi) { U.kpi = d.kpi; render(); const k = document.querySelector(`.k[data-kpi="${d.kpi}"]`); if (k) k.focus({ preventScroll: true }); if (d.top != null) document.querySelector('.map').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  if (d.seg) { U.seg = d.seg; U.open = false; render(); const k = document.querySelector(`[data-seg="${d.seg}"]`); if (k) k.focus({ preventScroll: true }); return; }
  if (d.idea) return ask(d.idea);
  if (d.ca) return copy(U.chat[d.ca][1].copy, b);
  if (d.do) return go(() => api.message(U.sel, d.do));
  if (d.rm) return go(() => api.removeManager(d.rm), 'Manager removed');
  if (d.u) { const [i, n] = d.u.split(':'), p = U.match[i]; p.match = p.found[n]; p.on = true; }
  else if (d.m) { U.sel = H.run.messages.find(m => String(m.id) === d.m).id; U.open = true; } else if (d.f) U.filter = d.f; else if (d.n) U.pick = +d.n;
  else if (d.x) U.draft.splice(+d.x, 1); else return;
  render();
  const el = d.m ? document.querySelector(`[data-m="${CSS.escape(d.m)}"]`) : d.n ? document.querySelector(`[data-n="${d.n}"]`) : d.f ? document.querySelector(`[data-f="${d.f}"]`) : null; if (el && el.offsetParent) el.focus({ preventScroll: true });
  if (d.m && matchMedia('(max-width:700px)').matches) document.querySelector('.msg').scrollIntoView();
});
app.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'say') ask($('question').value); });
let wait = 0;
app.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'q') { U.q = t.value; U.sel = null; render(); }
  else if (d.k) U.draft[d.i][d.k] = t.value;
  else if (d.c) U.match[d.c].on = t.checked;
  else if (d.s) { const p = U.match[d.s]; p.q = t.value; clearTimeout(wait); wait = setTimeout(async () => { try { p.found = (await api.find(p.q)).list; } catch (x) { return toast(x.message); } render(); const f = $(t.id); if (f) { f.focus(); f.setSelectionRange(p.q.length, p.q.length); } }, 350); }
});
app.addEventListener('paste', e => { // a whole list goes in at once, wherever it is pasted
  const text = (e.clipboardData.getData('text') || ''), box = e.target.id === 'listtext'; if (!box && !e.target.dataset.k || !box && !/[\t\n;,]/.test(text.trim())) return;
  const l = readList(text); if (!l.people.length && !l.slack.length) return; e.preventDefault(); useList(text);
});
$('pdf').onchange = e => { upload(e.target.files[0]); e.target.value = ''; };
for (const t of ['dragover', 'dragleave', 'drop']) document.addEventListener(t, e => { e.preventDefault(); if ($('drop')) $('drop').classList.toggle('over', t === 'dragover'); if (t !== 'drop' || !me || !H) return; const f = [...e.dataTransfer.files], here = document.querySelector('.build'); if (!here) return upload(f[0]); const pdf = f.filter(x => /\.pdf$/i.test(x.name)); if (pdf.length) addPdfs(pdf); else if (f.length) useFile(f[0]); });
async function open(p) { if (!me) return; U.draft = null; U.match = null; U.open = false; U.deliver = null; U.brief = null; U.page = p; if (page() === 'all-hubs') await go(api.network); else render(); scrollTo(0, 0); }
app.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); open(a.getAttribute('href').slice(1)); } });
addEventListener('hashchange', () => { if (location.hash) open(location.hash.slice(1)); });

// ---- going back: button, swipe, and the phone's own back gesture all do the same
const phone = matchMedia('(max-width:700px)'), inSetup = () => me.role !== 'admin' && !isReady() && !example();
const HOME = () => !!api.view, atHome = () => HOME() && api.view() === 'home';
// how many screens lie behind this one
function depth() {
  if (!me || !H || atHome()) return 0;
  const base = HOME() ? 1 : 0;
  if (inSetup()) return base + (U.step == null ? firstOpen() : U.step);
  const inDay = H.run ? (U.brief != null) + (U.seg !== 'overview') + (U.seg === 'people' && U.open && phone.matches) : !example() && RANGE[U.seg] ? 1 : 0;
  if (example()) return base + (U.ask ? 1 : 0) + inDay;
  return base + (page() !== pages()[0] ? 1 : (U.deliver ? 1 : 0) + inDay);
}
async function up() {
  if (U.brief != null) { U.brief = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  else if (inSetup() && U.step > 0) { U.draft = null; U.step--; }
  else if (U.deliver) U.deliver = null;
  else if (example() && U.ask) U.ask = false;
  else if (page() === pages()[0] && H.run && U.seg === 'people' && U.open && phone.matches) U.open = false;
  else if (!example() && !inSetup() && page() !== pages()[0]) { U.draft = null; U.match = null; U.page = pages()[0]; }
  else if ((H.run || !example()) && U.seg !== 'overview') { U.seg = 'overview'; U.open = false; }
  else if (HOME()) { fresh(); U.page = 'today'; H = await api.open('home'); }
}
async function back() { const d = document.querySelector('dialog[open]'); if (d) return d.close(''); if (busy || !depth()) return; await up(); render(); scrollTo(0, 0); }
window.hubBack = () => { if (!document.querySelector('dialog[open]') && !depth()) return false; back(); return true; }; // the Android back button
// one browser history entry per screen, so the system's back gesture stays inside the app
let level = 0;
function track() { const d = depth(); try { if (d > level) while (level < d) history.pushState({ d: ++level }, ''); else if (d < level) { const n = d - level; level = d; history.go(n); } } catch (e) { level = d; } }
addEventListener('popstate', async e => { if (!me || !e.state || e.state.d == null) return; const to = e.state.d; if (to > depth()) { level = to; return track(); } level = to; if (busy) return track(); if (depth() > to) { while (depth() > to) await up(); render(); scrollTo(0, 0); } });
const pull = document.createElement('div'); pull.id = 'pull'; pull.setAttribute('aria-hidden', 'true'); pull.innerHTML = ICON.back; document.body.append(pull);
const show1 = x => { pull.style.transform = `translate(${Math.min(x, 90) - 56}px,-50%)`; pull.classList.toggle('go', x > 80); pull.classList.toggle('on', x > 0); };
let from = null;
const mid = t => { const a = [...t]; return { x: a.reduce((n, p) => n + p.clientX, 0) / a.length, y: a.reduce((n, p) => n + p.clientY, 0) / a.length, n: a.length, gap: a.length > 1 ? Math.hypot(a[0].clientX - a[1].clientX, a[0].clientY - a[1].clientY) : 0 }; };
addEventListener('touchstart', e => {
  const p = mid(e.touches), side = e.target.closest && e.target.closest('.ideas,.ks,.ln,input:focus,textarea:focus,dialog');
  // outside a frame the first pixels belong to the phone's own gesture
  from = side || p.n > 2 || !depth() || !framed && p.x < 20 ? null : { ...p, x2: p.x, gap2: p.gap };
}, { passive: true });
addEventListener('touchmove', e => {
  if (!from) return; const p = mid(e.touches), dx = p.x - from.x, dy = Math.abs(p.y - from.y);
  if (p.n > from.n || dy > 30 && dy > Math.abs(dx) * .7 || window.visualViewport && visualViewport.scale > 1.05) { from = null; return show1(0); }
  if (p.n < from.n) return; from.x2 = p.x; from.gap2 = p.gap; show1(dx > 12 ? dx : 0);
}, { passive: true });
const drop = e => { if (!from) return; const go = e.type === 'touchend' && from.x2 - from.x > 80 && Math.abs(from.gap2 - from.gap) < 60; from = null; show1(0); if (go) back(); };
addEventListener('touchend', drop); addEventListener('touchcancel', drop);
// two fingers on a trackpad
let slid = 0, rest = 0, used = false;
addEventListener('wheel', e => {
  if (e.ctrlKey || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5 || e.target.closest && e.target.closest('.ideas,.ks,dialog')) return;
  clearTimeout(rest); rest = setTimeout(() => { slid = 0; used = false; show1(0); }, 180);
  if (used || !depth()) return; slid = Math.min(0, slid + e.deltaX); show1(-slid / 2);
  if (slid < -160) { used = true; show1(0); back(); }
}, { passive: true });
function welcome(note = '') { me = null; clearTimeout(timer); setTimeout(heroMap); app.innerHTML = hero(`<a class="btn big" href="${api.login}">Sign in</a>${canInstall() ? '<button class="btn alt big" data-a="install">Install app</button>' : ''}`, note || 'Sign in with your company account. No AI account needed.'); }
async function start(old) {
  try { me = await api.me(); } catch (e) { return welcome(location.search.includes('no-access') ? 'Your account has no access yet. Please ask HQ to add you.' : location.search.includes('failed') ? 'Signing in did not work. Please try again.' : ''); }
  history.replaceState({ d: 0 }, ''); level = 0;
  if (old) U = { ...U, ...old };
  if (me.role !== 'admin') await go(api.hub);
  if (page() === 'all-hubs') await go(api.network);
  const s = { 'slack-connected': 'Slack is connected', 'slack-failed': 'Slack was not connected. Please try again.', 'slack-unsupported': 'This kind of Slack installation is not supported. See the guide.' }, k = Object.keys(s).find(x => location.search.includes(x)); if (k) toast(s[k]);
}
if (api.keep) api.keep(() => U, start); else start();
