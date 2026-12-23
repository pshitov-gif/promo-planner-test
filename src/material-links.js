import { esc } from './utils.js';
import { current } from './navigation.js';
import { modal,closeModal } from './dialogs.js';
import { materialModal } from './documents.js';
import { touch } from './data.js';
import { snapshot,renderKeep } from './history.js';
import { save } from './sync.js';

export function graphKey(kind,id,sub=''){return [kind,id,...(sub?[sub]:[])].join('|')}
export function materialTarget(m){return m?.target||(m?.stage?graphKey('task',m.stage):'')}
export function graphTargetName(d,key){
 if(!key)return 'Без привязки';
 const [kind,id,sub]=key.split('|');
 if(kind==='group')return d.groups.find(g=>g.id===id)?.name||'Привязка к удалённой группе';
 const t=d.tasks.find(t=>t.id===id);if(!t)return 'Привязка к удалённому этапу';
 const g=d.groups.find(g=>g.id===t.groupId);
 const path=[g?.name,t.name];if(kind==='sub'){const s=t.subtasks?.find(s=>s.id===sub);if(!s)return 'Привязка к удалённой подзадаче';path.push(s.name)}
 return path.filter(Boolean).join(' / ');
}
export function targetField(d,m={}){
 const key=materialTarget(m),opts=[],available=new Set();
 for(const g of d.groups){
  let content=`<option value="${esc(graphKey('group',g.id))}" ${key===graphKey('group',g.id)?'selected':''}>Вся группа · ${esc(g.name)}</option>`;
  available.add(graphKey('group',g.id));
  for(const t of d.tasks.filter(t=>t.groupId===g.id)){
   const k=graphKey('task',t.id);available.add(k);
   content+=`<option value="${esc(k)}" ${key===k?'selected':''}>— ${esc(t.name)}</option>`;
   for(const s of t.subtasks||[]){const k=graphKey('sub',t.id,s.id);available.add(k);content+=`<option value="${esc(k)}" ${key===k?'selected':''}>　↳ ${esc(t.name+' / '+s.name)}</option>`}
  }
  opts.push(`<optgroup label="${esc(g.name)}">${content}</optgroup>`);
 }
 return `<div class=field><label>Привязать к графику</label><select name=target><option value="">Без привязки</option>${key&&!available.has(key)?`<option value="${esc(key)}" selected>${esc(graphTargetName(d,key))}</option>`:''}${opts.join('')}</select></div>`;
}
export function setMaterialTarget(m,key){
 // Keep the old stage reference for existing exports and template creation.
 if(key){m.target=key;m.stage=key.startsWith('task|')?key.split('|')[1]:''}
 else{delete m.target;m.stage=''}
}
function keysForRow(d,key,descendants){
 const keys=new Set([key]);if(!descendants)return keys;
 const [kind,id]=key.split('|'),ts=kind==='group'?d.tasks.filter(t=>t.groupId===id):kind==='task'?d.tasks.filter(t=>t.id===id):[];
 for(const t of ts){keys.add(graphKey('task',t.id));for(const s of t.subtasks||[])keys.add(graphKey('sub',t.id,s.id))}
 return keys;
}
export function linkedMaterials(d,key,descendants=false){
 const keys=keysForRow(d,key,descendants);
 return (d.materials||[]).map((m,i)=>({m,i})).filter(({m})=>keys.has(materialTarget(m)));
}
const clip='<svg viewBox="0 0 20 20" width=13 height=13 fill=none stroke=currentColor stroke-width=1.6 stroke-linecap=round stroke-linejoin=round><path d="m7 11 5-5a2 2 0 0 1 3 3l-6 6a4 4 0 0 1-6-6l7-7"/></svg>';
export function materialButton(d,key,descendants=false){
 const list=linkedMaterials(d,key,descendants);if(!list.length)return '';
 const tip='Материалы: '+list.map(({m})=>m.name).join(', ');
 return `<button type=button class=materialMini data-row-materials="${esc(key)}" data-descendants="${descendants?'1':'0'}" title="${esc(tip)}" aria-label="${esc(tip)}">${clip}${list.length>1?`<span>${list.length>99?'99+':list.length}</span>`:''}</button>`;
}
export function rowMaterialsModal(key,descendants=false){
 const d=current();if(!d)return;
 const list=linkedMaterials(d,key,descendants);
 closeModal();
 modal(`<h2>Материалы</h2><p class=small>${esc(graphTargetName(d,key))}</p><div class=linkedMaterials>${list.map(({m,i})=>`<div><span><b>${esc(m.name)}</b><small>${esc(graphTargetName(d,materialTarget(m)))}</small></span><button type=button class=btn data-linked-open="${i}">Открыть</button></div>`).join('')||'<p class=small>Нет привязанных материалов.</p>'}</div><div class=modalActions><button class=btn type=button data-close>Закрыть</button><button class="btn primary" type=button data-add-linked>+ Материал</button></div>`);
 document.querySelectorAll('[data-linked-open]').forEach(b=>b.onclick=()=>materialModal(Number(b.dataset.linkedOpen)));
 document.querySelector('[data-add-linked]').onclick=()=>materialModal(-1,{target:key});
}
export function materialLinkModal(i){
 const d=current(),m=d?.materials?.[i];if(!m)return;closeModal();
 modal(`<h2>Привязка материала</h2><p class=small>${esc(m.name)}</p><form id=materialLinkForm>${targetField(d,m)}<div class=modalActions><button type=button class=btn data-close>Отмена</button><button class="btn primary" type=submit>Сохранить</button></div></form>`);
 document.getElementById('materialLinkForm').onsubmit=e=>{
  e.preventDefault();const live=current(),item=live?.materials?.[i];if(!item||item.name!==m.name||item.type!==m.type){alert('Список материалов изменился. Откройте привязку ещё раз.');closeModal();return;}
  snapshot();setMaterialTarget(item,e.target.elements.target.value);touch(live);save();closeModal();renderKeep();
 };
}
export function bindRowMaterials(){
 document.querySelectorAll('[data-row-materials]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();rowMaterialsModal(b.dataset.rowMaterials,b.dataset.descendants==='1')});
}
