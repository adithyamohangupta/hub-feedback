// Everything the app keeps stays in this browser. With a PIN it is stored encrypted, and the PIN itself is never stored.
const PRE = 'hub-feedback', LOCK = PRE + '-lock', $ = localStorageOr();
function localStorageOr() { try { localStorage.getItem(LOCK); return localStorage; } catch (e) { return null; } } // some private windows have none
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const mine = () => $ ? Object.keys($).filter(k => k.startsWith(PRE)) : [];
let mem = null, key = null, salt = null, turn = Promise.resolve();

const derive = async (pin, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function seal() {
  if (!mem) return; const iv = crypto.getRandomValues(new Uint8Array(12)), text = new TextEncoder().encode(JSON.stringify(mem)), data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, text)); let s = '';
  for (let i = 0; i < data.length; i += 8192) s += String.fromCharCode(...data.subarray(i, i + 8192));
  if (mem) $.setItem(LOCK, JSON.stringify({ salt: b64(salt), iv: b64(iv), data: btoa(s) }));
}
const later = () => turn = turn.then(seal).catch(() => {});

export const store = {
  getItem: k => mem ? k in mem ? mem[k] : null : $ && $.getItem(k),
  setItem(k, v) { if (mem) { mem[k] = v; later(); } else if ($) $.setItem(k, v); },
  removeItem(k) { if (mem) { delete mem[k]; later(); } else if ($) $.removeItem(k); }
};
export const vault = {
  can: !!($ && window.crypto && crypto.subtle), on: () => !!mem,
  async lock(pin) { salt = crypto.getRandomValues(new Uint8Array(16)); key = await derive(pin, salt); mem = mem || Object.fromEntries(mine().filter(k => k !== LOCK).map(k => [k, $.getItem(k)])); await seal(); mine().filter(k => k !== LOCK).forEach(k => $.removeItem(k)); },
  async open() { await turn; const all = mem || {}; mem = key = null; for (const k in all) $.setItem(k, all[k]); $.removeItem(LOCK); },
  /** Removes team, results, settings and the app's own saved files from this browser. */
  async wipe() { await turn; mem = key = null; mine().forEach(k => $.removeItem(k)); try { for (const k of await caches.keys()) if (k.startsWith(PRE)) await caches.delete(k); } catch (e) {} }
};

// a locked app shows nothing before the right PIN
if ($ && $.getItem(LOCK)) {
  const o = JSON.parse($.getItem(LOCK)), app = document.getElementById('app');
  app.innerHTML = '<main class="pin"><form><img src="icon-192.png" alt="" width="72" height="72"><h1>Enter your PIN</h1><input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" aria-label="PIN"><button class="btn big">Unlock</button><p role="status"></p><button type="button" class="lost">Forgot the PIN?</button></form></main>';
  const form = app.querySelector('form'), box = form.querySelector('input'), say = form.querySelector('p'); box.focus();
  await new Promise(ok => {
    form.onsubmit = async e => {
      e.preventDefault(); const go = form.querySelector('.btn'); if (go.disabled) return; go.disabled = true; say.textContent = '';
      try { salt = raw(o.salt); key = await derive(box.value, salt); mem = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(o.iv) }, key, raw(o.data)))); app.innerHTML = '<p class="boot">Loading…</p>'; ok(); } catch (x) { key = null; say.textContent = 'This PIN is not right.'; box.value = ''; go.disabled = false; box.focus(); }
    };
    form.querySelector('.lost').onclick = async e => { if (e.target.dataset.sure) { await vault.wipe(); location.reload(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Delete all data and start again'; say.textContent = 'Nobody can restore the PIN. You can only start again with an empty app.'; } };
  });
}
// away for a while: ask for the PIN again
let left = 0;
document.addEventListener('visibilitychange', async () => { if (document.hidden) left = Date.now(); else if (mem && left && Date.now() - left > 15 * 60000) { await turn; location.reload(); } });
