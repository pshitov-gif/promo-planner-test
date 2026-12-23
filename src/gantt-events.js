import { hiddenColumns } from './planner-features.js';
import { rangeText } from './assignees.js';
import { statusOf, STATUSES } from './planner-meta.js';
import { LEFT_STORE, touch, ROLES } from './data.js';
import { runtime } from './runtime.js';
import { current } from './navigation.js';
import { snapshot, renderKeep } from './history.js';
import { save } from './sync.js';
import { effectiveRange, tLabel, calendarBase, syncTaskEnd, addDays, workDaysBetween } from './calendar.js';
import { esc } from './utils.js';
import { editModal } from './dialogs.js';

const columnStore=()=>LEFT_STORE+'-columns-v1';
const COL_SPECS={name:[105,640],date:[64,220],responsible:[100,480],status:[96,220],progress:[40,160],comment:[52,100]};
const clampColumn=(id,n)=>Math.round(Math.max(COL_SPECS[id][0],Math.min(COL_SPECS[id][1],n)));
export function columnDefaults(total=640){
  // 5 gaps x 5px + 14px horizontal padding + 1px border.
  const fixed={date:75,status:111,progress:49,comment:52};
  const free=Math.max(225,total-40-Object.values(fixed).reduce((a,b)=>a+b,0));
  return {name:clampColumn('name',free*.60),...fixed,responsible:clampColumn('responsible',free*.40)};
}
export function bindColumnResize(){
  const gantt=document.querySelector('.modernGantt');if(!gantt)return;
  let saved={},old=0;
  try{saved=JSON.parse(localStorage.getItem(columnStore())||'{}')||{};old=Number(localStorage.getItem(LEFT_STORE))||0}catch{}
  const defaults=columnDefaults(Math.max(540,old||Math.min(690,Math.round(window.innerWidth*.48))));
  const hidden=hiddenColumns(),visible=Object.keys(COL_SPECS).filter(id=>!hidden.includes(id));
  const widths=Object.fromEntries(Object.keys(COL_SPECS).map(id=>[id,Number.isFinite(saved[id])?clampColumn(id,saved[id]):defaults[id]]));
  const apply=()=>{
    for(const [id,w] of Object.entries(widths))gantt.style.setProperty('--col-'+id,w+'px');
    gantt.style.setProperty('--active-row-layout',visible.map(id=>widths[id]+'px').join(' '));
    gantt.style.setProperty('--left',(15+5*(visible.length-1)+visible.reduce((sum,id)=>sum+widths[id],0))+'px');
    gantt.querySelectorAll('[data-col-resize]').forEach(h=>h.setAttribute('aria-valuenow',widths[h.dataset.colResize]));
  };
  const persist=()=>{try{localStorage.setItem(columnStore(),JSON.stringify(widths))}catch{}};
  apply();
  gantt.querySelectorAll('[data-col-resize]').forEach(h=>{
    const id=h.dataset.colResize;if(!COL_SPECS[id])return;
    h.setAttribute('aria-valuemin',COL_SPECS[id][0]);h.setAttribute('aria-valuemax',COL_SPECS[id][1]);
    const resize=w=>{widths[id]=clampColumn(id,w);apply()};
    h.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;e.preventDefault();e.stopPropagation();
      const start=e.clientX,initial=widths[id],pointer=e.pointerId;
      h.classList.add('dragging');h.setPointerCapture?.(pointer);
      const move=ev=>{if(ev.pointerId===pointer)resize(initial+ev.clientX-start)};
      const finish=ev=>{
        if(ev.pointerId!==pointer)return;
        h.removeEventListener('pointermove',move);h.removeEventListener('pointerup',finish);h.removeEventListener('pointercancel',finish);h.removeEventListener('lostpointercapture',finish);
        h.classList.remove('dragging');persist();
      };
      h.addEventListener('pointermove',move);h.addEventListener('pointerup',finish);h.addEventListener('pointercancel',finish);h.addEventListener('lostpointercapture',finish);
    });
    h.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();
      resize(widths[id]+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?24:8));persist();
    });
    h.addEventListener('dblclick',e=>{e.preventDefault();resize(defaults[id]);persist()});
  });
}

export function bindDnD(){document.querySelectorAll('[data-drag-task]').forEach(h=>{h.addEventListener('dragstart',e=>{runtime.dragInfo={type:'task',id:h.dataset.dragTask};e.dataTransfer.effectAllowed='move';e.stopPropagation()})});document.querySelectorAll('[data-drop-task]').forEach(row=>{row.addEventListener('dragover',e=>e.preventDefault());row.addEventListener('drop',e=>{e.preventDefault();if(!runtime.dragInfo||runtime.dragInfo.type!=='task')return;let d=current(),src=d.tasks.find(x=>x.id===runtime.dragInfo.id),target=d.tasks.find(x=>x.id===row.dataset.dropTask);if(!src||!target||src.id===target.id)return;snapshot();src.groupId=target.groupId;d.tasks=d.tasks.filter(x=>x.id!==src.id);let i=d.tasks.findIndex(x=>x.id===target.id);d.tasks.splice(i,0,src);touch(d);save();renderKeep()})});document.querySelectorAll('[data-drag-group]').forEach(row=>{row.addEventListener('dragstart',e=>{if(e.target.closest('[data-drag-task]'))return;runtime.dragInfo={type:'group',id:row.dataset.dragGroup}});row.addEventListener('dragover',e=>e.preventDefault());row.addEventListener('drop',e=>{e.preventDefault();let d=current();if(!runtime.dragInfo)return;if(runtime.dragInfo.type==='task'){let t=d.tasks.find(x=>x.id===runtime.dragInfo.id);if(t){snapshot();t.groupId=row.dataset.dragGroup;touch(d);save();renderKeep()}}else if(runtime.dragInfo.type==='group'&&runtime.dragInfo.id!==row.dataset.dragGroup){snapshot();let g=d.groups.find(x=>x.id===runtime.dragInfo.id),arr=d.groups.filter(x=>x.id!==runtime.dragInfo.id),i=arr.findIndex(x=>x.id===row.dataset.dragGroup);arr.splice(i,0,g);d.groups=arr;touch(d);save();renderKeep()}})})}

export function bindBars(){const tip=document.getElementById('tip');document.querySelectorAll('[data-bar]').forEach(bar=>{let id=bar.dataset.bar;bar.addEventListener('mouseenter',()=>{let d=current(),t=d.tasks.find(x=>x.id===id),r=effectiveRange(t,d);tip.innerHTML=`<b>${esc(t.name)}</b><br>${esc(rangeText(r,d,true))} · ${r.workDays} раб. дн. · ${esc((t.own||[]).map(x=>ROLES[x]).join(' + '))}<br>${esc(STATUSES[statusOf(t)])}`;tip.hidden=false});bar.addEventListener('mousemove',e=>{tip.style.left=(e.clientX+10)+'px';tip.style.top=(e.clientY+10)+'px'});bar.addEventListener('mouseleave',()=>tip.hidden=true);bar.addEventListener('click',e=>{if(e.target.closest('[data-resize]'))return;editModal(id)});bar.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();tip.hidden=true;let d=current(),t=d.tasks.find(x=>x.id===id),r0=effectiveRange(t,d),handle=e.target.closest('[data-resize]'),mode=handle?.dataset.resize||'move',sx=e.clientX,os=r0.os,oe=r0.oe,wd=r0.workDays,last=0,changed=false,gantt=bar.closest('.gantt'),day=Number(gantt?.dataset.day||14),minBase=Number(gantt?.dataset.min??(Math.min(-10,...d.tasks.map(x=>effectiveRange(x,d).os))-5)),base=calendarBase(d);snapshot();bar.setPointerCapture?.(e.pointerId);const move=ev=>{let dd=Math.round((ev.clientX-sx)/day);if(dd===last)return;last=dd;changed=true;if(mode==='move'){t.os=os+dd;t.workDays=wd;syncTaskEnd(t,d)}else if(mode==='l'){const newOs=Math.min(oe,os+dd);t.os=newOs;if(base){const sIso=addDays(base,newOs),eIso=addDays(base,oe);t.workDays=Math.max(1,workDaysBetween(sIso,eIso));syncTaskEnd(t,d)}else{t.oe=oe;t.workDays=Math.max(1,oe-newOs+1)}}else if(mode==='r'){const candidate=Math.max(os,oe+dd);if(base){const sIso=addDays(base,os),eIso=addDays(base,candidate);t.workDays=Math.max(1,workDaysBetween(sIso,eIso));syncTaskEnd(t,d)}else{t.oe=candidate;t.workDays=Math.max(1,candidate-os+1)}}const rr=effectiveRange(t,d),left=(rr.os-minBase)*day,w=Math.max(day,(rr.oe-rr.os+1)*day);bar.style.left=left+'px';bar.style.width=w+'px'};const up=()=>{document.removeEventListener('pointermove',move,true);document.removeEventListener('pointerup',up,true);if(!changed){runtime.undo.pop();return}touch(d);save();renderKeep()};document.addEventListener('pointermove',move,true);document.addEventListener('pointerup',up,true)})})}

export function bindMonthHeader(){
  const gantt=document.querySelector('.modernGantt');if(!gantt)return;
  const months=[...gantt.querySelectorAll('.monthCell')];
  const update=()=>{for(const month of months){const label=month.querySelector('.monthLabel');if(!label)continue;const max=Math.max(0,month.clientWidth-label.offsetWidth-10),x=Math.max(0,Math.min(max,gantt.scrollLeft-month.offsetLeft));label.style.transform='translateX('+x+'px)'}};
  gantt.addEventListener('scroll',update,{passive:true});requestAnimationFrame(update);
}
