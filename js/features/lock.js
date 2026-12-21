'use strict';
// App lock: a 4–6 digit PIN, stored only as a salted PBKDF2 hash on this device.

let LOCKED = false, pinBuf = '', hiddenAt = 0;
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function pinHash(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({name: 'PBKDF2', salt: unb64(salt), iterations: 150000, hash: 'SHA-256'}, key, 256));
}

function showLock(msg = '') {
  LOCKED = true; pinBuf = '';
  $('#lock')?.remove();
  const el = document.createElement('div');
  el.id = 'lock';
  el.innerHTML = `<div class="lock-box"><div class="lock-icon">${icon('lock', 30)}</div><h2>${esc(t('lock.enter'))}</h2>
    <div class="pin-dots" aria-live="polite">${'<i></i>'.repeat(PREFS.lock.len || 4)}</div><p class="lock-msg">${esc(msg)}</p>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}" aria-label="${k === 'del' ? esc(t('lock.delete')) : k}">${k === 'del' ? '⌫' : k}</button>`).join('')}</div>
    ${PREFS.lock.cred ? `<button class="btn block" data-bio>${icon('fingerprint')} ${esc(t('bio.use'))}</button>` : ''}
    <button class="link" data-forgot>${esc(t('lock.forgot'))}</button></div>`;
  document.body.appendChild(el);
  el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => pinKey(b.dataset.k));
  el.querySelector('[data-forgot]').onclick = forgotPin;
  const bio = el.querySelector('[data-bio]');
  if (bio) { bio.onclick = bioUnlock; if (document.visibilityState === 'visible') setTimeout(bioUnlock, 300); }
}
function unlockNow() { LOCKED = false; $('#lock')?.remove(); render(); }

// ---- fingerprint / face unlock (WebAuthn platform authenticator). The PIN always stays as the fallback.
let BIO_OK = false;
(async () => { try { BIO_OK = !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { BIO_OK = false; } })();
async function enableBio(box) {
  if (!box.checked) { delete PREFS.lock.cred; savePrefs(); return; }
  try {
    const cred = await navigator.credentials.create({publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: {name: 'Ravenkeep'},
      user: {id: crypto.getRandomValues(new Uint8Array(16)), name: 'ravenkeep', displayName: 'Ravenkeep'},
      pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}],
      authenticatorSelection: {authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged'}, timeout: 60000,
    }});
    PREFS.lock.cred = b64(cred.rawId); await savePrefs(); toast(t('bio.on'));
  } catch { box.checked = false; toast(t('bio.failed')); }
}
async function bioUnlock() {
  if (!LOCKED || !PREFS.lock?.cred) return;
  try {
    await navigator.credentials.get({publicKey: {challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{type: 'public-key', id: unb64(PREFS.lock.cred)}], userVerification: 'required', timeout: 60000}});
    unlockNow();
  } catch { /* cancelled: the PIN pad stays */ }
}
async function pinKey(k) {
  if (k === 'del') pinBuf = pinBuf.slice(0, -1); else if (pinBuf.length < 6) pinBuf += k;
  const dots = $$('#lock .pin-dots i'); dots.forEach((d, i) => d.classList.toggle('on', i < pinBuf.length));
  if (pinBuf.length === (PREFS.lock.len || 4)) {
    if (await pinHash(pinBuf, PREFS.lock.salt) === PREFS.lock.hash) unlockNow();
    else { pinBuf = ''; const d = $('#lock .pin-dots'); d.classList.add('shake'); setTimeout(() => d.classList.remove('shake'), 400); dots.forEach(x => x.classList.remove('on')); $('#lock .lock-msg').textContent = t('lock.wrong'); }
  }
}
function forgotPin() {
  const el = openSheet(t('lock.forgot'), `<p class="muted">${esc(t('lock.forgotText'))}</p>
    <form>${field(t('lock.typeErase'), textInput('word', '', 'autocomplete="off"'))}<button class="btn danger block">${esc(t('lock.eraseAll'))}</button></form>`);
  bindForm(el, async f => {
    if (f.word.trim().toUpperCase() !== t('lock.eraseWord').toUpperCase()) { toast(t('lock.typeErase')); return false; }
    await kv.del('data'); await kv.del('prefs'); location.reload();
  });
}

function setupPin() {
  let first = null;
  const ask = (title) => {
    const el = openSheet(title, `<form>${field(t('lock.pin'), `<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required autofocus autocomplete="off">`, t('lock.pinHint'))}<button class="btn primary block">${esc(t('common.continue'))}</button></form>`);
    bindForm(el, async f => {
      if (!/^\d{4,6}$/.test(f.pin)) return false;
      if (!first) { first = f.pin; setTimeout(() => ask(t('lock.repeat')), 200); return; }
      if (f.pin !== first) { toast(t('lock.mismatch')); first = null; return; }
      const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
      PREFS.lock = {salt, hash: await pinHash(f.pin, salt), len: f.pin.length, after: PREFS.lock?.after ?? 1};
      await savePrefs(); toast(t('lock.on')); render();
    });
  };
  ask(t('lock.choose'));
}
function removePin() { delete PREFS.lock; savePrefs(); toast(t('lock.off')); render(); }

document.addEventListener('visibilitychange', () => {
  if (!PREFS.lock) return;
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (!LOCKED && hiddenAt && Date.now() - hiddenAt >= (+PREFS.lock.after || 0) * 60e3) { closeAllSheets(); showLock(); }
});
document.addEventListener('keydown', e => { if (!LOCKED) return; if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinKey('del'); });
