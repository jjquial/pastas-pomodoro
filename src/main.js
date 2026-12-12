import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { t, getLang, setLang, applyStatic } from './i18n.js';
import { signInGoogle, finishRedirect, watchAuth } from './firebase.js';
import { startApp } from './app.js';

registerSW({ immediate: true });

const logo = document.getElementById('logoTpl');
document.querySelectorAll('.logo-slot').forEach((el) => el.appendChild(logo.content.cloneNode(true)));
applyStatic();

const loginScreen = document.getElementById('loginScreen');
const appScreen = document.getElementById('appScreen');
const googleBtn = document.getElementById('googleBtn');
const loginError = document.getElementById('loginError');
const loginLoading = document.getElementById('loginLoading');

function paintLangButtons() {
  document.querySelectorAll('#loginLang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
  });
}
document.querySelectorAll('#loginLang button').forEach((b) => {
  b.addEventListener('click', () => { setLang(b.dataset.lang); paintLangButtons(); });
});
paintLangButtons();

function showLoginError(e) {
  if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
  console.warn('Pastas Pomodoro: login', e);
  loginError.textContent = t('login.error');
}

googleBtn.addEventListener('click', async () => {
  loginError.textContent = '';
  try { await signInGoogle(); } catch (e) { showLoginError(e); }
});

finishRedirect().catch(showLoginError);

let started = false;
watchAuth((user) => {
  if (user) {
    if (started) return;
    started = true;
    loginScreen.hidden = true;
    appScreen.hidden = false;
    startApp(user);
  } else {
    if (started) { location.reload(); return; }
    loginLoading.hidden = true;
    googleBtn.hidden = false;
    loginScreen.hidden = false;
    appScreen.hidden = true;
  }
});
