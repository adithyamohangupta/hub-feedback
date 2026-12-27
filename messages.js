// KPIs, limits, the message and the checks. Used by the server and the page.
// The targets (t) are example values. Every hub enters its own in the setup.
const KPI = {
  pick:   { role: 'ops', unit: ' s', en: 'Picking time per item', de: 'Pickzeit pro Artikel', t: 10 },
  pack:   { role: 'ops', unit: ' s', en: 'Pick-pack time per item', de: 'Pick-Pack-Zeit pro Artikel', t: 12 },
  react:  { role: 'ops', unit: ' s', en: 'Picker reaction time', de: 'Reaktionszeit', t: 30 },
  missed: { role: 'ops', unit: '%', en: 'Missed restocking', de: 'Verpasstes Nachfüllen', t: 1 },
  issue:  { role: 'ops', unit: '%', en: 'Issue rate', de: 'Fehlerquote', t: 1 },
  ask:    { role: 'ops', unit: '', en: 'Asked for restocking', de: 'Nachfüllen angefragt' },
  prep:   { role: 'rider', unit: ' min', en: 'Trip preparation', de: 'Fahrtvorbereitung', t: 1 },
  cust:   { role: 'rider', unit: ' min', en: 'Time at customer', de: 'Zeit beim Kunden', t: 3 },
  rissue: { role: 'rider', unit: '%', en: 'Order issues', de: 'Probleme mit Bestellungen', t: 1 },
  diff:   { role: 'rider', unit: ' min', en: 'Trip time difference', de: 'Fahrzeit-Differenz' },
  ride:   { role: 'rider', unit: ' min', en: 'Riding to customer', de: 'Fahrt zum Kunden' }
};
const TIPS = {
  en: {
    pick: 'Plan your route through the shelves before you start picking.',
    pack: 'Have your bags ready and pack as soon as picking is done.',
    react: 'Start each order as soon as it appears on your device.',
    missed: 'Ask for restocking as soon as you see an empty shelf.',
    issue: 'Check item, quantity and condition before you close the bag.',
    prep: 'When an order arrives, select the containers and slide to en route straight away.',
    cust: 'Have the order and the delivery notes ready, so the handover at the door is smooth.',
    care: 'Please handle every container with care and keep it upright and secure on the way.'
  },
  de: {
    pick: 'Plane deinen Weg durch die Regale, bevor du mit dem Picken anfängst.',
    pack: 'Lege die Tüten bereit und packe, sobald du fertig gepickt hast.',
    react: 'Starte jede Bestellung, sobald sie auf deinem Gerät erscheint.',
    missed: 'Frag nach Nachfüllung, sobald du ein leeres Regal siehst.',
    issue: 'Prüfe Artikel, Menge und Zustand, bevor du die Tüte schließt.',
    prep: 'Wenn eine Bestellung kommt, wähle gleich die Container aus und wische auf „en route“.',
    cust: 'Halte Bestellung und Lieferhinweise bereit, damit die Übergabe an der Tür glatt läuft.',
    care: 'Bitte behandle jeden Container vorsichtig und halte ihn unterwegs aufrecht und sicher.'
  }
};
const dec = (s, de) => de ? String(s).replace('.', ',') : String(s);
const val = s => parseFloat(String(s).replace(/,/g, ''));
const show = (id, raw, de) => dec(String(raw).replace('%', ''), de) + KPI[id].unit.replace('%', de ? ' %' : '%');
const has = (p, id) => p.k[id] != null && p.k[id] !== '';
const kpisOf = role => Object.keys(KPI).filter(id => KPI[id].role === role);

// Met or missed, and the one focus. Trip time difference and numbers without a target are never judged.
function judge(p, T) {
  const met = [], missed = [];
  for (const id of kpisOf(p.role)) if (has(p, id) && T[id] != null)
    (id === 'rissue' ? val(p.k[id]) <= T[id] : val(p.k[id]) < T[id]) ? met.push(id) : missed.push(id);
  const ranked = missed.filter(id => id !== 'rissue').sort((a, b) => val(p.k[b]) / T[b] - val(p.k[a]) / T[a]);
  return { met, missed, focus: ranked[0] || null, care: missed.includes('rissue') };
}
const longDate = (iso, lang) => new Date(iso + 'T12:00:00Z').toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const joinList = (a, w) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + w + ' ' + a[a.length - 1];

function writeMessage(p, name, date, T, lang) {
  const de = lang === 'de', j = judge(p, T), L = id => KPI[id][lang], tip = TIPS[lang], out = [];
  out.push(de ? `👋 Hallo ${name}!` : `👋 Hi ${name}!`);
  out.push(de ? `Dein persönliches Feedback für ${longDate(date, lang)} (${p.orders} Bestellungen):` : `Your personal feedback for ${longDate(date, lang)} (${p.orders} orders):`, '');
  for (const id of kpisOf(p.role)) {
    if (!has(p, id)) continue;
    const v = show(id, p.k[id], de);
    if (id === 'diff') out.push(de ? `ℹ️ ${L(id)}: Dieser Hub ist auf ${dec(T.design, 1)} min ausgelegt, du warst bei ${v}` : `ℹ️ ${L(id)}: this hub is designed for ${T.design} min, and you were at ${v}`);
    else if (T[id] == null) out.push(`ℹ️ ${L(id)}: ${v}`);
    else {
      const goal = show(id, T[id], de), count = id === 'issue' && p.k.count != null ? (de ? `, Fehler: ${p.k.count}` : `, issues: ${p.k.count}`) : '';
      out.push(`${j.met.includes(id) ? '✅' : '🎯'} ${L(id)}: ${v} (${de ? 'Ziel' : 'target'}: ${id === 'rissue' ? goal : (de ? 'unter ' : 'under ') + goal}${count})`);
    }
  }
  out.push('');
  {
    if (j.met.length) out.push(de ? `🌟 *Gut gemacht:* Ziel erreicht bei ${joinList(j.met.map(L), 'und')}. Stark!` : `🌟 *Went well:* you met the target for ${joinList(j.met.map(id => L(id).toLowerCase()), 'and')}. Great job!`);
    const f = [j.focus && `${L(j.focus)}. ${tip[j.focus]}`, j.care && tip.care].filter(Boolean);
    if (f.length) out.push(`💡 *${de ? 'Heute im Fokus' : 'Focus today'}:* ${f.join(' ')}`);
    else if (p.role === 'ops') out.push(de ? '💡 *Heute im Fokus:* Mach weiter so und frag nach Nachfüllung, wenn ein Regal leer ist.' : '💡 *Focus today:* keep it up, and ask for restocking when a shelf is empty.');
  }
  out.push('', de ? '🙏 Danke für deinen Einsatz! Bei Fragen antworte einfach hier.' : '🙏 Thank you for your work! Any questions? Just reply here.');
  return out.join('\n');
}

// Reasons a message must wait for a person, and smaller notes.
function checkPerson(p, name, text, T, date) {
  const hold = [], note = [];
  
  for (const id of kpisOf(p.role)) {
    if (!has(p, id)) { note.push(`${KPI[id].en} is missing in the cockpit, so it is left out.`); continue; }
    if (!isFinite(val(p.k[id]))) hold.push(`${KPI[id].en} is not a readable number.`);
    else if (['pick', 'pack', 'react', 'prep', 'cust'].includes(id) && (val(p.k[id]) > T[id] * 6 || val(p.k[id]) <= 0)) hold.push(`${KPI[id].en} is ${p.k[id]}, which looks wrong. Compare it with the cockpit.`);
  }
  // every number in the text must come from the cockpit, the targets, the date or the name
  const ok = new Set([...Object.values(p.k), p.orders, ...Object.values(T), ...(date.split('-').map(Number))].filter(v => v != null).map(v => Math.abs(val(v))));
  const bad = ((text || '').replace(name || '\0', '').match(/\d+(?:[.,]\d+)*/g) || []).filter(n => !ok.has(parseFloat(n.replace(',', '.'))) && !ok.has(val(n)));
  if (bad.length) hold.push(`The text has a number that is not in the cockpit: ${bad.join(', ')}.`);
  if (text && text.split(/\s+/).length > 150) hold.push('The message is longer than 150 words.');
  return { hold, note };
}

const BASE = Object.fromEntries(Object.entries(KPI).filter(([, k]) => k.t != null).map(([id, k]) => [id, k.t]).concat([['design', -5]]));
export { KPI, TIPS, BASE, judge, kpisOf, has, val, show, longDate, writeMessage, checkPerson };
