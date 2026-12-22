import { runTransaction } from 'https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js';
import { mergeComments, recordPlannerChanges } from './planner-meta.js';
import { recordAssigneeChanges } from './assignees.js';
import { addHistoryEntry } from './data.js';
import { runtime } from './runtime.js';
import { ensureTeamCatalog, STORE, recordTemplateChanges, clone } from './data.js';
import { ensureUserName } from './auth.js';
import { setDoc, getDoc, onSnapshot, CLOUD_REF, db } from './firebase.js';
import { render } from './navigation.js';
import { captureScroll, restoreScroll } from './history.js';

export function setSyncStatus(text, kind="ok"){
  runtime.syncStatus=text; runtime.syncStatusKind=kind;
  document.querySelectorAll("[data-sync-status]").forEach(el=>{
    el.textContent=text; el.dataset.kind=kind;
  });
}

export function save(s=runtime.state){
  ensureTeamCatalog(s);
  let prev=null;try{prev=JSON.parse(localStorage.getItem(STORE)||'null')}catch{}
  if(!runtime.cloudApplying){ensureUserName();recordTemplateChanges(prev,s);recordAssigneeChanges(prev,s,addHistoryEntry);recordPlannerChanges(prev,s)}
  localStorage.setItem(STORE,JSON.stringify(s));
  if(runtime.cloudApplying||!runtime.cloudReady)return;
  clearTimeout(runtime.cloudSaveTimer);
  setSyncStatus('Сохранение…','wait');
  runtime.cloudSaveTimer=setTimeout(async()=>{
    try{
      const payload=clone(s);
      await runTransaction(db,async tx=>{const remote=await tx.get(CLOUD_REF);const merged=mergeComments(clone(payload),remote.exists()?remote.data():null);tx.set(CLOUD_REF,{...merged,_cloudUpdatedAt:Date.now()});});
      setSyncStatus('Общая база синхронизирована','ok');
    }catch(err){
      console.error('Firestore save failed',err);
      setSyncStatus('Ошибка синхронизации','err');
    }
  },180);
}

export async function initCloud(){
  try{
    setSyncStatus('Подключение к общей базе…','wait');
    const snap=await getDoc(CLOUD_REF);
    if(!snap.exists()){
      await setDoc(CLOUD_REF,{...clone(runtime.state),_cloudUpdatedAt:Date.now()});
    }else{
      const remote=snap.data(); delete remote._cloudUpdatedAt;
      if(remote?.templates&&Array.isArray(remote?.plans)){
        runtime.cloudApplying=true; runtime.state=ensureTeamCatalog(remote); localStorage.setItem(STORE,JSON.stringify(runtime.state)); runtime.cloudApplying=false;
        render();
      }
    }
    runtime.cloudReady=true;
    setSyncStatus('Общая база синхронизирована','ok');
    runtime.cloudUnsub=onSnapshot(CLOUD_REF,snap=>{
      if(!snap.exists())return;
      const remote=snap.data(); delete remote._cloudUpdatedAt;
      if(!remote?.templates||!Array.isArray(remote?.plans))return;
      mergeComments(remote,runtime.state);
      const incoming=JSON.stringify(remote), currentJson=JSON.stringify(runtime.state);
      if(incoming===currentJson)return;
      const pos=captureScroll();
      runtime.cloudApplying=true; runtime.state=ensureTeamCatalog(remote); localStorage.setItem(STORE,JSON.stringify(runtime.state)); runtime.cloudApplying=false;
      render(); restoreScroll(pos);
      setSyncStatus('Получены изменения команды','ok');
    },err=>{console.error('Firestore listen failed',err);setSyncStatus('Нет связи с общей базой','err')});
  }catch(err){
    console.error('Firestore init failed',err);
    setSyncStatus('Работаем локально: Firebase недоступен','err');
  }
}
