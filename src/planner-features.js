import { runtime } from './runtime.js';
import { esc,uniqueId } from './utils.js';
import { LEFT_STORE } from './data.js';

export const HIGHLIGHTS=Object.freeze({purple:['Фиолетовый','#8250df'],blue:['Синий','#3578d3'],teal:['Бирюзовый','#168f8b'],green:['Зелёный','#31965e'],amber:['Янтарный','#d49222'],red:['Красный','#d95761'],pink:['Розовый','#c45c9c']});
export function highlightColor(item){return Object.hasOwn(HIGHLIGHTS,item?.highlight)?HIGHLIGHTS[item.highlight][1]:''}
export function highlightStyle(item){const c=highlightColor(item);return c?' style="--stage-highlight:'+c+'"':''}
export function highlightField(item={},kind='task'){
  return '<div class=field><label>Цвет выделения '+(kind==='group'?'группы':'этапа')+'</label><div class=highlightPicker>'+[['','Без выделения','#fff'],...Object.entries(HIGHLIGHTS).map(([id,[name,c]])=>[id,name,c])].map(([id,name,c])=>`<label title="${esc(name)}"><input type=radio name=highlight value="${id}" ${(item.highlight||'')===id?'checked':''}><span class="highlightSwatch ${id?'':'noHighlight'}" style="--swatch:${c}" aria-label="${esc(name)}"></span><span class=swatchName>${esc(name)}</span></label>`).join('')+'</div><p class=small>'+(kind==='group'?'Цвет применяется к строке и полоске свёрнутой группы. Цвета этапов не меняются.':'Без выделения полоска Ганта сохраняет цвета ответственных команд.')+'</p></div>';
}
export function applyHighlight(item,value){if(Object.hasOwn(HIGHLIGHTS,value))item.highlight=value;else delete item.highlight}

export const OPTIONAL_COLUMNS=Object.freeze({date:'Сроки',responsible:'Ответственные',status:'Статус',progress:'Прогресс'});
const visibilityKey=()=>LEFT_STORE+'-visibility-v1';
export function hiddenColumns(){
  try{const raw=JSON.parse(localStorage.getItem(visibilityKey())||'[]');return Array.isArray(raw)?raw.filter(x=>Object.hasOwn(OPTIONAL_COLUMNS,x)):[]}catch{return []}
}
export function visibleColumn(id){return !hiddenColumns().includes(id)}
export function setHiddenColumns(ids){try{localStorage.setItem(visibilityKey(),JSON.stringify(ids.filter(x=>Object.hasOwn(OPTIONAL_COLUMNS,x))))}catch{}}
// A view preference, not shared plan data; separate TEST and PROD storage namespaces.
const labelsKey=()=>LEFT_STORE+'-bar-labels-v1';
let labelsFallback=false;
export function barLabelsVisible(){try{const value=localStorage.getItem(labelsKey());return value===null?labelsFallback:value==='1'}catch{return labelsFallback}}
export function setBarLabelsVisible(value){labelsFallback=!!value;try{localStorage.setItem(labelsKey(),value?'1':'0')}catch{}}
export function columnsMenu(){
 const hidden=hiddenColumns();
 return `<details class="teamFilter columnFilter" ${runtime.route.columnsOpen?'open':''}><summary title="Настройки отображения"><svg class=columnsIcon viewBox="0 0 20 20" width=15 height=15 fill=none stroke=currentColor stroke-width=1.6><rect x=3 y=4 width=14 height=12 rx=2/><path d="M8 4v12M12 4v12"/></svg>Вид${hidden.length?' · '+hidden.length:''}<svg class=toolbarChevron viewBox="0 0 16 16" width=14 height=14 fill=none stroke=currentColor stroke-width=1.6 stroke-linecap=round stroke-linejoin=round><path d="M3.5 6 8 10 12.5 6"/></svg></summary><div class=teamOptions><span class=viewMenuHeading>Колонки</span>${Object.entries(OPTIONAL_COLUMNS).map(([id,label])=>`<label><input type=checkbox data-column-choice="${id}" ${hidden.includes(id)?'':'checked'}>${label}</label>`).join('')}<button class=btn data-column-reset>Показать все колонки</button><div class=viewMenuDivider></div><label title="Показывать названия этапов и свёрнутых групп внутри полосок Ганта"><input type=checkbox data-bar-labels ${barLabelsVisible()?'checked':''}>Названия на полосках</label><button class=btn data-column-close>Готово</button></div></details>`;
}
// The new plan has a unique ID, while nested IDs remain scoped to their plan.
export function duplicatePlan(source,name,{reset=false}={}){
 const next=JSON.parse(JSON.stringify(source));
 next.id=uniqueId('p-copy-');next.name=name;next.updatedAt=Date.now();
 // Group/stage/subtask identifiers are already scoped by plan ID. Keeping them avoids
 // breaking references in legacy material definitions and structured documents.
 if(reset){
   for(const item of [...next.groups,...next.tasks,...next.tasks.flatMap(t=>t.subtasks||[])]){
     item.done=false;delete item.status;delete item.comments;
   }
 }
 return next;
}
// Current architecture stores the entire state in one Firestore document.
// Estimate the encoded document footprint, leaving headroom for metadata and small concurrent edits.
const bytes=s=>new TextEncoder().encode(s).length+1;
export function firestoreSize(value){
 if(value===null||typeof value==='boolean')return 1;
 if(typeof value==='number')return 8;
 if(typeof value==='string')return bytes(value);
 if(Array.isArray(value))return value.reduce((sum,v)=>sum+firestoreSize(v),0);
 if(value&&typeof value==='object')return 32+Object.entries(value).reduce((sum,[k,v])=>sum+bytes(k)+firestoreSize(v),0);
 return 0;
}
export const COPY_SAFE_LIMIT=1000000;
