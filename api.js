// This edition needs no server. A hub's setup and its newest day stay on the device, and the manager sends from their own Slack.
import { BASE, judge, writeMessage, checkPerson, longDate } from './messages.js';
import { pdfItems, parseCockpit } from './reader.js';
import { demoHub, demoDays, demoHubDays, DEMO_DATE } from './demo.js';
import { dayOf } from './insight.js';
import { parseHub } from './trends.js';
import { store, vault } from './lock.js';
const PDF = 'vendor/', KEY = 'hub-feedback-setup', D = demoHub(42);
// home: start page, own: the manager's hub, example: a made-up hub
const fresh = { slack: '', people: [], limits: { ...BASE }, limitsOk: false, lang: 'en', auto: false };
const mk = set => ({ set, run: null, st: {} });
let where = 'home', A = mk({ slack: 'https://demo-hub.slack.com', people: Object.entries(D.names).map(([id, name]) => ({ id, name })), limits: { ...BASE }, limitsOk: true, lang: 'en', auto: false }), B = mk({ ...fresh });
try { const o = JSON.parse(store.getItem(KEY)); if (o && Array.isArray(o.people)) B.set = { ...fresh, ...o, auto: !!(o.v === 4 && o.auto), people: o.people.filter(p => p && p.id && (p.name || p.role)).map(p => ({ ...p, name: p.name || '' })), limits: { ...BASE, ...(o.limits || o.lim) }, limitsOk: !!(o.limitsOk || o.limOk) }; } catch (e) {}
const save = () => { try { store.setItem(KEY, JSON.stringify({ ...B.set, v: 4 })); } catch (e) {} };
const DAY = KEY + '-day', keepDay = () => { if (example()) return; try { if (B.run) store.setItem(DAY, JSON.stringify({ at: Date.now(), run: B.run, st: B.st })); else store.removeItem(DAY); } catch (e) {} };
// the newest day is kept for three days, so closing the app loses nothing
try { const o = JSON.parse(store.getItem(DAY)); if (o && Date.now() - o.at < 3 * 864e5 && Array.isArray(o.run.people)) { B.run = o.run; B.st = o.st || {}; } else store.removeItem(DAY); } catch (e) {}
// the hub's own progress: one line of percentages per day, never a name
const PAST = KEY + '-days'; let past = []; try { const o = JSON.parse(store.getItem(PAST)); if (Array.isArray(o)) past = o.filter(d => d && d.date && d.k); } catch (e) {}
const keepPast = d => { past = [...past.filter(x => x.date !== d.date), d].sort((a, b) => a.date < b.date ? -1 : 1).slice(-400); try { store.setItem(PAST, JSON.stringify(past)); } catch (e) {} };
// the hub's own numbers per day from the KPI Cockpit: times, issues and orders, for a bit more than a year
const HUB = KEY + '-hub'; let hub = { code: '', days: [] }; try { const o = JSON.parse(store.getItem(HUB)); if (o && Array.isArray(o.days)) hub = o; } catch (e) {}
function keepHub(h) {
  if (hub.code && hub.days.length && hub.code !== h.code) no('This KPI Cockpit is from another hub.');
  const m = new Map(hub.days.map(d => [d.date, d])); for (const d of h.days) m.set(d.date, d);
  hub = { code: h.code, days: [...m.values()].sort((a, b) => a.date < b.date ? -1 : 1).slice(-400) }; try { store.setItem(HUB, JSON.stringify(hub)); } catch (e) {}
}
const example = () => where === 'example', cur = () => example() ? A : B, ready = () => !!(B.set.slack && B.set.people.length && B.set.limitsOk), wait = ms => new Promise(r => setTimeout(r, ms)), no = t => { throw new Error(t); };
function view() {
  const h = cur(), s = h.set, names = Object.fromEntries(s.people.map(p => [p.id, p.name]));
  const all = { name: example() ? 'Example hub' : 'My hub', ...s, local: true, connected: example(), approvedOnce: true, run: h.run && { id: 1, date: h.run.date, notes: h.run.problems, messages: staff(h.run).map(p => {
    const id = p.role + p.badge, name = names[p.badge] || '', first = name ? name.split(/\s+/)[0] : '…', text = writeMessage(p, first, h.run.date, s.limits, s.lang), c = checkPerson(p, first, text, s.limits, h.run.date), st = h.st[id];
    const hold = [...(name ? [] : ['This ID has no name yet.']), ...(['right', 'ok', 'sent'].includes(st) ? [] : c.hold)];
    const state = st === 'skip' ? 'skip' : hold.length ? 'held' : st === 'sent' || st === 'ok' && example() ? 'sent' : 'wait';
    return { id, badge: p.badge, role: p.role, name, state, reasons: state === 'held' ? hold : c.note, text, data: p };
  }) } };
  all.history = example() ? [] : past; all.hubDays = example() ? demoHubDays() : hub.days;
  if (all.run) { const d = dayOf(all.run, s.limits); all.history = example() ? [...demoDays(d), d] : past; if (!example() && h.log) { h.log = false; keepPast(d); all.history = past; } }
  return all;
}
const staff = r => r.people.filter(p => !/hub manager/.test(p.position || ''));
const load = src => new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = err; document.head.append(s); });
async function read(f) {
  try { if (!window.pdfjsLib) { await load(PDF + 'pdf.min.js'); await load(PDF + 'pdf.worker.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = PDF + 'pdf.worker.min.js'; } } catch (e) { no('The PDF reader could not load. Please try again.'); }
  try { const items = await pdfItems(pdfjsLib, new Uint8Array(await f.arrayBuffer())), h = parseHub(items); return h ? h.error ? h : { hubDays: h } : parseCockpit(items); } catch (e) { no('This file could not be read. Please choose the Employee Performance View or the KPI Cockpit as a PDF.'); }
}
if (ready()) where = 'own';
try { if (navigator.storage && navigator.storage.persist && ready()) navigator.storage.persist().catch(() => {}); } catch (e) {} // asks the browser to keep the history
export const api = {
  sample: { demo: true }, me: async () => ({ email: '', role: 'manager', local: true }), hub: async () => view(),
  slack: async l => { const m = /^(?:https?:\/\/)?([a-z0-9-]+(?:\.enterprise)?)\.slack\.com(?:\/.*)?$/i.exec(l.trim()); if (!m) no('A Slack link looks like https://yourhub.slack.com'); cur().set.slack = `https://${m[1].toLowerCase()}.slack.com`; save(); return view(); },
  people: async p => { const s = new Set(); for (const x of p) { if (s.has(x.id)) no(`ID ${x.id} is in the list twice.`); s.add(x.id); } cur().set.people = [...p].sort((a, b) => a.name.localeCompare(b.name)); save(); return view(); },
  limits: async b => { for (const k in BASE) { const v = b.limits[k]; if (!isFinite(v) || k !== 'design' && v < 0 || v === 0 && !['rissue', 'design'].includes(k)) no('Every limit needs a number above zero.'); } Object.assign(cur().set, b, { limitsOk: true }); save(); return view(); },
  async upload(f) {
    let r;
    if (f.demo) { await wait(1500); r = D; } else { r = await read(f); if (r.error) no(r.error); if (r.hubDays) { keepHub(r.hubDays); return { ...view(), filled: r.hubDays.days.length }; } if (!r.date) no('The cockpit does not clearly cover one day.'); if (r.date !== DEMO_DATE) r.problems.push(`This cockpit is from ${longDate(r.date, 'en')}, not from the last working day. Is it the right file?`); }
    cur().run = r; cur().st = {}; cur().log = true; keepDay(); return view();
  },
  // several cockpits at once: everyone who worked, and one line of progress for each day
  async scan(files) {
    const found = {}, days = new Set(), bad = []; let newest = null, filled = 0;
    for (const f of files) {
      let r; try { r = await read(f); } catch (e) { r = { error: true }; } if (r.error) { bad.push(f.name); continue; } if (r.hubDays) { try { keepHub(r.hubDays); filled++; } catch (e) { bad.push(f.name); } continue; }
      for (const p of staff(r)) { const x = found[p.badge] = found[p.badge] || { ops: 0, rider: 0 }; x[p.role]++; }
      if (r.date) { days.add(r.date); keepPast(dayOf({ date: r.date, messages: staff(r).map(data => ({ data })) }, B.set.limits)); if (r.date === DEMO_DATE) newest = r; }
    }
    if (!Object.keys(found).length) no(filled ? 'The KPI Cockpit is saved for the month view. For the team, please add the Employee Performance View.' : 'No people were found. Please choose the Employee Performance View as PDF.');
    if (newest && !B.run) { B.run = newest; B.st = {}; keepDay(); } // yesterday's cockpit is ready as soon as the setup is done
    return { people: Object.entries(found).map(([id, x]) => ({ id, role: x.rider > x.ops ? 'rider' : 'ops' })), days: days.size, bad, hub: view() };
  },
  approve: async (run, ids) => { ids.forEach(i => { cur().st[i] = 'ok'; }); keepDay(); return view(); },
  message: async (id, what) => { cur().st[id] = what; keepDay(); return view(); },
  view: () => where, open: async v => { where = v === 'own-or-home' ? ready() ? 'own' : 'home' : v; if (v === 'example') { A.run = null; A.st = {}; } return view(); },
  again: async () => { cur().run = null; cur().st = {}; keepDay(); return view(); },
  vault,
  copyOut: () => JSON.stringify({ app: 'hub-feedback', v: 1, set: { ...B.set, v: 4 }, past, hub }),
  async copyIn(o) {
    const day = d => d && /^\d{4}-\d\d-\d\d$/.test(d.date), s = o.set || {}, code = o.hub && Array.isArray(o.hub.days) && o.hub.days.length ? o.hub : null; if (!Array.isArray(s.people)) no('This copy is damaged.');
    if (code) keepHub({ code: String(code.code), days: code.days.filter(d => day(d) && d.v).map(d => ({ date: d.date, v: Object.fromEntries(['orders', 'issue', 'pick', 'react', 'prep', 'cust'].map(k => [k, typeof d.v[k] === 'number' ? d.v[k] : null])) })) });
    for (const d of Array.isArray(o.past) ? o.past : []) if (day(d) && d.k && typeof d.score === 'number') keepPast({ date: d.date, score: d.score, worked: +d.worked || 0, k: Object.fromEntries(Object.entries(d.k).filter(([k, v]) => k in BASE && typeof v === 'number')) });
    const link = /^https:\/\/[a-z0-9-]+(\.enterprise)?\.slack\.com$/.test(s.slack) ? s.slack : B.set.slack;
    B.set = { ...fresh, slack: link, lang: s.lang === 'de' ? 'de' : 'en', limitsOk: !!s.limitsOk, limits: Object.fromEntries(Object.keys(BASE).map(k => [k, isFinite(parseFloat((s.limits || {})[k])) ? +s.limits[k] : BASE[k]])), people: s.people.filter(p => p && /^\d{4,12}$/.test(p.id)).map(p => ({ id: String(p.id), name: String(p.name || '').slice(0, 80), ...(/^[UW][A-Z0-9 ]+$/.test(p.sid) && { sid: p.sid }), ...(['ops', 'rider'].includes(p.role) && { role: p.role }) })) }; save(); return view();
  },
  copyAll: () => view().run.messages.filter(m => m.state === 'wait').map(m => `${m.name} (${m.badge})\n${m.text}`).join('\n\n----------\n\n'),
  footer: () => example() ? 'Example with made-up people and numbers. Nothing is sent.' : 'Your team, targets and numbers stay on this device.',
  keep(ui, start) {
    const hot = window.claude && window.claude.hot, on = d => { if (d && d.A && d.B) { where = d.where || where; A = d.A; B = d.B; } start(d && d.ui); };
    if (hot && hot.snapshot) hot.snapshot(() => ({ where, A, B, ui: { ...ui(), match: null } }));
    if (hot && hot.ready) hot.ready(on); else on(hot && hot.data);
  }
};
