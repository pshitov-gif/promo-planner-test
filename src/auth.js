import { runtime } from './runtime.js';
import { USER_STORE } from './data.js';
import { renderKeep } from './history.js';
import { setSyncStatus } from './sync.js';
import { signInWithPopup, auth, googleProvider, signOut } from './firebase.js';

export function getUserName(){return runtime.authUser?.displayName || runtime.authUser?.email || (localStorage.getItem(USER_STORE)||'').trim()}

export function ensureUserName(force=false){if(runtime.authUser)return getUserName();let name=(localStorage.getItem(USER_STORE)||'').trim();if(name&&!force)return name;const next=prompt('Как вас подписать в истории изменений?',name||'');if(next&&next.trim()){name=next.trim();localStorage.setItem(USER_STORE,name)}return name||'Без имени'}

export function setUserName(){if(runtime.authUser)return;ensureUserName(true);renderKeep()}

export async function signInGoogle(){try{setSyncStatus('Вход через Google…','wait');await signInWithPopup(auth,googleProvider)}catch(err){console.error('Google sign-in failed',err);alert('Не удалось войти через Google: '+(err?.message||err));setSyncStatus('Ошибка входа','err')}}

export async function signOutGoogle(){try{await signOut(auth)}catch(err){console.error('Sign out failed',err)}}

export function authGate(){const a=document.getElementById('app');a.innerHTML=`<div style="min-height:70vh;display:flex;align-items:center;justify-content:center"><div class="panel" style="max-width:460px;padding:28px;text-align:center"><div class=brand style="font-size:24px;margin-bottom:8px">Promo Planner</div><p class=sub>Войдите рабочим Google-аккаунтом Uzum, чтобы получить доступ к общим шаблонам и планам.</p><button class="btn primary" data-act=login-google>Войти через Google</button></div></div>`;document.querySelector('[data-act=login-google]')?.addEventListener('click',signInGoogle)}
