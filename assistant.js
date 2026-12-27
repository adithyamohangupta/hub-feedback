// The assistant. It answers from the hub's own numbers with fixed rules: no AI service, no account, nothing leaves the app.
import { KPI, TIPS, judge, kpisOf, has, show, longDate } from './messages.js';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const low = id => KPI[id].en.toLowerCase(), list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const who = m => m.name || 'ID ' + m.badge, plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// words people use for each KPI
const WORDS = { pack: /pack/, pick: /pick(?!er)/, react: /react/, missed: /restock|shel(f|ves)|refill/, issue: /issue|mistake|error/, prep: /prep|en route|container/, cust: /customer|door|handover/, rissue: /rider issue|order issue|damage/, diff: /trip time|difference|design/ };
export const ideas = run => run ? ['Who needs support?', 'Who met every target?', 'Write a text for the shift briefing', 'Which target is hardest?', 'What still needs me?'] : ['What do I do each morning?', 'How do I add my team?', 'What are my targets?', 'Is this private?'];

export function stats(run, T) {
  const k = {};
  for (const m of run.messages) { const j = judge(m.data, T); for (const id of [...j.met, ...j.missed]) { k[id] = k[id] || { id, met: 0, all: 0 }; k[id].all++; if (j.met.includes(id)) k[id].met++; } }
  return Object.values(k).map(x => ({ ...x, pct: Math.round(x.met / x.all * 100) })).sort((a, b) => a.pct - b.pct);
}
const person = (m, T) => {
  const j = judge(m.data, T), tips = [j.focus && TIPS.en[j.focus], j.care && TIPS.en.care].filter(Boolean);
  return `<p><b>${esc(who(m))}</b>, ${m.role === 'ops' ? 'ops associate' : 'rider'}, ${esc(m.data.orders)} orders. ${j.met.length} of ${j.met.length + j.missed.length} targets met.</p><ul>${kpisOf(m.role).filter(id => has(m.data, id)).map(id => `<li>${KPI[id].en}: <b>${esc(show(id, m.data.k[id]))}</b>${j.met.includes(id) ? ', on target' : j.missed.includes(id) ? ', not on target yet' : ''}</li>`).join('')}</ul>${tips.length ? `<p>Tip: ${esc(tips.join(' '))}</p>` : '<p>All targets met. A thank you is well deserved.</p>'}`;
};
const HOW = [
  [/private|data|safe|secure|cloud|claude|\bai\b/, () => '<p>I am built into the app and work with fixed rules. No AI service and no AI account is used, and your question is not sent to one.</p>'],
  [/week|month|year|progress|trend|compare/, () => '<p>On Today, choose Week, Month or Year. Upload the PDF "KPI Cockpit" of your hub once to fill about five weeks.</p>'],
  [/morning|every day|daily|upload|which pdf|cockpit|start/, () => '<p>Each morning:</p><ol><li>Download the newest KPI cockpit (Employee Performance View) as a PDF.</li><li>Open Today and choose the file.</li><li>Check the messages that need you.</li></ol><p>The PDF covers the last working day.</p>'],
  [/add|team|employee|people|name|excel/, H => `<p>${H.local ? 'Open Team and upload one week of cockpits. Then download the employee list, write the names next to the IDs and upload it.' : 'Open Team, add the full name and the ID from the cockpit, then save. You can also copy both columns from Excel and paste them into a name field.'}</p><p>Your team has ${plural(H.people.length, 'person', 'people')} now.</p>`],
  [/slack/, () => '<p>The Slack link is in Settings. After the upload, press "Send all" on Today.</p>'],
  [/language|german|english|automatic/, () => '<p>Open Settings, then Messages. There you choose the language and whether messages go out automatically.</p>']
];
export function answer(question, H) {
  const q = question.toLowerCase(), T = H.limits, run = H.run, M = run ? run.messages : [], S = run ? stats(run, T) : [];
  const all = M.map(m => ({ m, j: judge(m.data, T) })), day = run ? longDate(run.date, 'en') : '';
  const asked = Object.keys(WORDS).filter(id => WORDS[id].test(q)), need = '<p>Upload a cockpit first. Then I can answer that from the numbers.</p>';
  const named = M.filter(m => m.name).filter(m => q.includes(m.name.toLowerCase()) || q.split(/[^\p{L}\d]+/u).some(w => w.length > 2 && w === m.name.toLowerCase().split(/\s+/)[0]));
  const byId = M.filter(m => q.includes(m.badge));
  if (named.length || byId.length) return { html: [...new Set([...byId, ...named])].slice(0, 4).map(m => person(m, T)).join('') };
  if (/what are.*target|my target|show.*target|limits/.test(q)) return { html: `<p>Your targets:</p><ul>${Object.keys(KPI).filter(id => T[id] != null).map(id => `<li>${KPI[id].en}: <b>${id === 'rissue' ? '' : 'under '}${esc(show(id, T[id]))}</b></li>`).join('')}</ul><p>You can change them in Settings.</p>` };
  if (/brief|shift text|team (message|text)|write|announce/.test(q)) {
    if (!run) return { html: need };
    const best = S[S.length - 1], worst = S[0]; if (!best) return { html: '<p>There are no targets to compare in this cockpit.</p>' };
    const text = `Good morning team!\n\nThank you for your work on ${day}. ${M.length} of you were on shift.\n\nWent well: ${low(best.id)}. ${best.met} of ${best.all} met the target.\n${worst.pct < 100 && worst.id !== best.id ? `Focus today: ${low(worst.id)}. ${TIPS.en[worst.id === 'rissue' ? 'care' : worst.id]}\n` : ''}\nHave a good shift!`;
    return { html: `<p>Here is a text without names, ready to read out or post:</p><div class="quote">${esc(text)}</div>`, copy: text };
  }
  if (/still need|needs? me|open|waiting|problem|to do|todo/.test(q)) {
    if (!run) return { html: need };
    const o = M.filter(m => ['held', 'failed', 'check'].includes(m.state)), w = M.filter(m => m.state === 'wait').length;
    return { html: o.length ? `<p>${plural(o.length, 'message needs', 'messages need')} you:</p><ul>${o.slice(0, 8).map(m => `<li><b>${esc(who(m))}</b>: ${esc(m.reasons.join(' '))}</li>`).join('')}</ul>${o.length > 8 ? `<p>And ${o.length - 8} more. Choose "Needs you" on Today to see them all.</p>` : ''}` : w ? `<p>${plural(w, 'message is', 'messages are')} ready. Press "Send all" on Today.</p>` : '<p>Nothing. Every message is done.</p>' };
  }
  if (/every target|all targets|best|top|praise|great|well|proud/.test(q)) {
    if (!run) return { html: need };
    const g = all.filter(x => x.j.met.length && !x.j.missed.length).map(x => who(x.m));
    return { html: g.length ? `<p>${plural(g.length, 'person', 'people')} met every target on ${day}:</p><p><b>${esc(list(g))}</b></p><p>A short thank you in person means a lot.</p>` : `<p>Nobody met every target on ${day}. The strongest target was ${S.length ? `${low(S[S.length - 1].id)}, met by ${S[S.length - 1].met} of ${S[S.length - 1].all}` : 'not measured'}.</p>` };
  }
  if (/support|help|struggl|worst|focus on|coach|behind|low/.test(q) && !/help me$|^help/.test(q)) {
    if (!run) return { html: need };
    const l = all.filter(x => x.j.missed.length > 1).sort((a, b) => b.j.missed.length - a.j.missed.length).slice(0, 5);
    return { html: l.length ? `<p>These people missed the most targets on ${day}. One day is only a snapshot, so ask how the shift went first.</p><ul>${l.map(x => `<li><b>${esc(who(x.m))}</b>: ${esc(list(x.j.missed.map(low)))}</li>`).join('')}</ul>` : '<p>Nobody missed more than one target. A good day.</p>' };
  }
  if (/hardest|weakest|biggest|which target|overview|summary|how (was|did)|result/.test(q)) {
    if (!run) return { html: need };
    return { html: S.length ? `<p>On ${day} the hardest target was <b>${low(S[0].id)}</b>. ${S[0].met} of ${S[0].all} people met it.</p><ul>${S.map(x => `<li>${KPI[x.id].en}: ${x.pct}%</li>`).join('')}</ul><p>Tip: ${esc(TIPS.en[S[0].id === 'rissue' ? 'care' : S[0].id])}</p>` : '<p>There are no targets to compare in this cockpit.</p>' };
  }
  if (asked.length) {
    const id = asked[0], s = S.find(x => x.id === id), miss = all.filter(x => x.j.missed.includes(id)).map(x => who(x.m)), tip = TIPS.en[id === 'rissue' ? 'care' : id];
    return { html: `<p><b>${KPI[id].en}</b>${T[id] != null ? `: the target is ${id === 'rissue' ? '' : 'under '}${esc(show(id, T[id]))}.` : ` is only shown, never judged. The hub is designed for ${esc(T.design)} min.`}</p>${s ? `<p>${s.met} of ${s.all} met it on ${day}.${miss.length ? ` Not yet: ${esc(list(miss.slice(0, 10)))}${miss.length > 10 ? ` and ${miss.length - 10} more` : ''}.` : ''}</p>` : ''}${tip ? `<p>Tip: ${esc(tip)}</p>` : ''}` };
  }
  const how = HOW.find(([r]) => r.test(q)); if (how) return { html: how[1](H) };
  return { html: '<p>I can\'t answer that one. I know your cockpit, your team, your targets and how the app works. Try a person\'s name, a KPI or one of the questions below.</p>' };
}
