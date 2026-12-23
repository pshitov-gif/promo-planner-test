import { commentsOf,canEditComment,updateComment } from './comment-state.js';
export { commentsOf, mergeComments } from './comment-state.js';
import { HIGHLIGHTS } from './planner-features.js';
import { runtime } from './runtime.js';
import { esc, taskProgress, groupProgress, uniqueId } from './utils.js';
import { ROLES, touch, addHistoryEntry } from './data.js';
import { getAssignees, rangeText } from './assignees.js';
import { effectiveRange, calendarBase, daysBetween, localISODate } from './calendar.js';
import { current } from './navigation.js';
import { snapshot, renderKeep } from './history.js';
import { save } from './sync.js';

export const STATUSES=Object.freeze({
  todo:'Не начато', doing:'В работе', review:'На согласовании', blocked:'Блок', done:'Готово'
});
export const STATUS_SHORT={...STATUSES,review:'Согласов.'};

export function statusOf(item){
  if(!item)return 'todo';
  if(taskProgress(item)===100)return 'done';
  const status=item.status;
  if(status==='blocked'||status==='review'||status==='doing')return status;
  if((item.subtasks||[]).some(x=>statusOf(x)==='blocked'))return 'blocked';
  if((item.subtasks||[]).some(x=>statusOf(x)==='review'))return 'review';
  if((item.subtasks||[]).some(x=>statusOf(x)!=='todo'))return 'doing';
  return 'todo';
}
export function groupStatus(g,d){
  const tasks=d.tasks.filter(t=>t.groupId===g.id);
  const statuses=tasks.map(statusOf);
  if(tasks.some(t=>(t.subtasks||[]).some(s=>statusOf(s)==='blocked')))return 'blocked';
  if(!statuses.length)return 'todo';
  if(statuses.includes('blocked'))return 'blocked';
  if(statuses.every(x=>x==='done'))return 'done';
  if(statuses.includes('doing'))return 'doing';
  if(statuses.includes('review'))return 'review';
  return statuses.some(x=>x==='done')?'doing':'todo';
}
export function setStatus(item,status){
  if(!Object.hasOwn(STATUSES,status))return;
  item.status=status;
  item.done=status==='done';
  if((item.subtasks||[]).length){
    if(status==='done'||status==='todo')item.subtasks.forEach(x=>setStatus(x,status));
    else if(item.subtasks.every(x=>x.done))item.subtasks.forEach(x=>setStatus(x,'todo'));
  }
}
export function updateFromChildren(t){
  if(!(t.subtasks||[]).length)return;
  t.done=t.subtasks.every(x=>x.done);
  if(t.done)t.status='done';
  else if(t.status==='done'||((!t.status||t.status==='todo')&&t.subtasks.some(s=>statusOf(s)!=='todo')))t.status='doing';
}
export function groupTeams(g,d){
  return [...new Set(d.tasks.filter(t=>t.groupId===g.id).flatMap(teamIds))];
}
export function teamIds(item){
  return [...new Set([...(Array.isArray(item?.own)?item.own:[]),...(!item?.own?.length&&item?.r?[item.r]:[])])].filter(Boolean);
}
export function responsibility(item,teams=teamIds(item)){
  const names=teams.map(id=>ROLES[id]||id),people=getAssignees(item);
  const team=names.length?names.slice(0,2).join(', '):'—';
  const user=people.map(x=>x.split('@')[0]).join(', ')||'—';
  const tooltip=(names.join(', ')||'Команда не указана')+' — '+(people.join(', ')||'Ответственные не указаны');
  return `<span class="responsibility${people.length?'':' noPeople'}" title="${esc(tooltip)}"><b>${esc(team)}</b>${names.length>2?`<span class=teamExtra>+${names.length-2}</span>`:''}${people.length?`<span class=respDash> — </span><span class=respPeople>${esc(user)}</span>`:''}</span>`;
}
export function targetKey(kind,id,sub=''){return [kind,id,...(sub?[sub]:[])].join('|')}
export function findTarget(d,key){
  if(!d||!key)return null;
  const [kind,id,sub]=key.split('|');
  if(kind==='group')return {item:d.groups.find(g=>g.id===id),kind};
  const task=d.tasks.find(t=>t.id===id);
  if(kind==='task')return {item:task,task,kind};
  if(kind==='sub')return {item:task?.subtasks?.find(s=>s.id===sub),task,kind};
  return null;
}
export function statusControl(item,key,computed=null,overdue=''){
  const value=computed||statusOf(item), label=STATUSES[value]||STATUSES.todo;
  const tip=typeof overdue==='string'?overdue:(overdue?'Срок выполнения истёк, но задача не завершена.':'');
  return `<span class="statusCell st-${value}${tip?' isLate':''}"><i aria-hidden=true></i>${computed!==null?`<span class=statusRead title="${esc(label)}">${esc(STATUS_SHORT[value])}</span>`:`<select class=statusSelect data-status="${esc(key)}" title="${esc(label)}" aria-label="Статус задачи">${Object.entries(STATUSES).map(([id,n])=>`<option value="${id}" ${id===value?'selected':''}>${esc(n)}</option>`).join('')}</select>`}${tip?`<span class=lateMark tabindex=0 aria-label="${esc(tip)}" data-late-tip="${esc(tip)}">!</span>`:'<span class=latePlaceholder aria-hidden=true></span>'}</span>`;
}
export function late(item,d,range){
  const base=calendarBase(d);
  if(runtime.route.screen!=='plan'||!base||!Number.isFinite(range?.oe)||statusOf(item)==='done')return '';
  const days=daysBetween(base,localISODate(new Date()))-range.oe;
  if(days<=0)return '';
  return 'Просрочено: срок '+rangeText({os:range.oe,oe:range.oe},d,true)+' прошёл. Задача не завершена. Дней просрочки (календарных): '+days+'.';
}
export function groupLate(g,d){
  const tasks=d.tasks.filter(t=>t.groupId===g.id).map(t=>({t,r:effectiveRange(t,d)})).filter(({t,r})=>late(t,d,r));
  if(!tasks.length)return '';
  const end=Math.min(...tasks.map(({r})=>r.oe));
  return 'Просрочено этапов в группе: '+tasks.length+'. Самый ранний пропущенный срок: '+rangeText({os:end,oe:end},d,true)+'.';
}
export function compactProgress(p){
  return `<span class=compactProgress title="Выполнено ${p}%"><span class=progressRail><i style="width:${p}%"></i></span><span>${p}%</span></span>`;
}
export function commentButton(item,key){
  const n=commentsOf(item).length;
  return `<button type=button class="commentMini${n?' hasComments':''}" data-comments="${esc(key)}" title="${n?'Комментарии: '+n:'Оставить комментарий'}" aria-label="${n?'Комментарии: '+n:'Оставить комментарий'}"><svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"><path d="M4 3.5h12a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z"/></svg>${n?`<span>${n>99?'99+':n}</span>`:''}</button>`;
}
export function isHardstop(task,d){return typeof task.hardstop==='boolean'?task.hardstop:effectiveRange(task,d).workDays===1}
export function hardstopField(task,d){
  return `<div class=field><label>Хардстоп</label><select name=hardstop><option value=auto ${typeof task.hardstop!=='boolean'?'selected':''}>Авто (однодневный этап)</option><option value=yes ${task.hardstop===true?'selected':''}>Да</option><option value=no ${task.hardstop===false?'selected':''}>Нет</option></select></div>`;
}
// Подзадачи наследуют срок этапа; хардстоп подзадачи включается только явно.
export function hardstopGroups(tasks,d,{stages=true,subtasks=true}={}){
  const by=new Map();
  for(const t of tasks){
    const r=effectiveRange(t,d);if(!Number.isFinite(r.oe))continue;
    const entries=[];
    if(stages&&isHardstop(t,d))entries.push({item:t,name:t.name});
    if(subtasks)for(const st of t.subtasks||[])if(st.hardstop===true)entries.push({item:st,name:t.name+' / '+st.name});
    if(entries.length)by.set(r.oe,[...(by.get(r.oe)||[]),...entries]);
  }
  return [...by].sort((a,b)=>a[0]-b[0]);
}
const commentIcons={
 edit:'<svg viewBox="0 0 16 16" width=12 height=12 fill=none stroke=currentColor stroke-width=1.5 stroke-linecap=round stroke-linejoin=round><path d="m10 3 3 3M3 13l1-4L11 2l3 3-7 7-4 1Z"/></svg>',
 delete:'<svg viewBox="0 0 16 16" width=12 height=12 fill=none stroke=currentColor stroke-width=1.5 stroke-linecap=round stroke-linejoin=round><path d="M3 4h10M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4M9 7v4"/></svg>'
};
export function commentPanel(d){
  const target=findTarget(d,runtime.route.commentTarget);
  if(!target?.item)return '';
  const item=target.item,list=commentsOf(item).slice().sort((a,b)=>(a.ts||0)-(b.ts||0));
  const fmt=ts=>Number.isFinite(ts)?new Date(ts).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tashkent'}):'—';
  const editing=runtime.route.editingComment;
  return `<aside class=commentPanel aria-label="Комментарии"><header><div><strong>Комментарии</strong><div class=commentSubject title="${esc(item.name)}">${esc(item.name)}</div></div><button type=button class=commentClose data-close-comments aria-label="Закрыть комментарии">×</button></header><div class=commentList>${list.length?list.map(c=>`<article><div class=commentMeta><b title="${esc(c.email||'')}">${esc(c.author||c.email||'Пользователь')}</b><time title="Время Ташкента">${esc(fmt(c.ts))}</time></div>${editing===c.id&&canEditComment(c,runtime.authUser)?`<form class=commentEditForm data-comment-edit-form="${esc(c.id)}"><textarea name=text maxlength=1500 rows=3 required aria-label="Редактировать комментарий">${esc(runtime.route.editCommentDraft??c.text)}</textarea><div><button type=button class=btn data-comment-cancel>Отмена</button><button type=submit class="btn primary">Сохранить</button></div></form>`:`<p>${esc(c.text)}</p>${c.editedAt?`<span class=commentEdited title="${esc(fmt(c.editedAt))}">Изменён</span>`:''}${canEditComment(c,runtime.authUser)?`<div class=commentActions><button type=button data-comment-edit="${esc(c.id)}" title="Редактировать комментарий" aria-label="Редактировать комментарий">${commentIcons.edit}</button><button type=button data-comment-delete="${esc(c.id)}" title="Удалить комментарий" aria-label="Удалить комментарий">${commentIcons.delete}</button></div>`:''}`}</article>`).join(''):'<div class=commentEmpty>Комментариев пока нет</div>'}</div><form id=commentForm><textarea name=comment maxlength=1500 rows=2 placeholder="Написать комментарий…" aria-label="Комментарий" required>${esc(runtime.route.commentDraft||'')}</textarea><button type=submit title="Отправить" aria-label="Отправить комментарий">↑</button></form></aside>`;
}
export function bindPlannerMeta(){
  const tip=document.getElementById('tip');
  if(tip)tip.hidden=true;
  if(tip)document.querySelectorAll('[data-late-tip]').forEach(el=>{
    const show=()=>{
      tip.textContent=el.dataset.lateTip;tip.hidden=false;
      const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
      tip.style.left=Math.max(8,Math.min(r.left,window.innerWidth-w-8))+'px';
      tip.style.top=(r.bottom+h+8>window.innerHeight?Math.max(8,r.top-h-5):r.bottom+5)+'px';
    };
    el.addEventListener('mouseenter',show);el.addEventListener('focus',show);
    el.addEventListener('mouseleave',()=>tip.hidden=true);el.addEventListener('blur',()=>tip.hidden=true);
    el.addEventListener('click',e=>e.stopPropagation());
  });
  document.querySelectorAll('[data-status]').forEach(el=>el.onchange=()=>{
    const d=current(),target=findTarget(d,el.dataset.status);
    if(!target?.item)return;
    snapshot();setStatus(target.item,el.value);if(target.kind==='sub')updateFromChildren(target.task);
    touch(d);save();renderKeep();
  });
  document.querySelectorAll('[data-comments]').forEach(el=>el.onclick=e=>{
    e.preventDefault();e.stopPropagation();
    runtime.route.editingComment=null;runtime.route.editCommentDraft=null;
    if(runtime.route.commentTarget===el.dataset.comments){runtime.route.commentTarget=null;runtime.route.commentDraft=''}
    else{runtime.route.commentTarget=el.dataset.comments;runtime.route.commentDraft=''}
    renderKeep();
  });
  document.querySelector('[data-close-comments]')?.addEventListener('click',()=>{
    runtime.route.commentTarget=null;runtime.route.commentDraft='';runtime.route.editingComment=null;runtime.route.editCommentDraft=null;renderKeep();
  });
  const form=document.getElementById('commentForm');
  if(form){
    const input=form.elements.comment;
    input.oninput=()=>{runtime.route.commentDraft=input.value};
    form.onsubmit=e=>{
      e.preventDefault();
      const d=current(),target=findTarget(d,runtime.route.commentTarget),user=runtime.authUser,value=input.value.trim();
      if(!target?.item||!user||!value||value.length>1500)return;
      const entry={id:globalThis.crypto?.randomUUID?.()||uniqueId('c-'),uid:user.uid||'',author:user.displayName||user.email||'Пользователь',email:user.email||'',ts:Date.now(),text:value};
      target.item.comments=[...(target.item.comments||[]),entry];runtime.route.commentDraft='';
      touch(d);save();renderKeep();
    };
    const list=document.querySelector('.commentList');if(list&&!runtime.route.editingComment)list.scrollTop=list.scrollHeight;
  }
  const commentTarget=()=>findTarget(current(),runtime.route.commentTarget)?.item;
  const cancelEdit=()=>{runtime.route.editingComment=null;runtime.route.editCommentDraft=null;renderKeep()};
  document.querySelectorAll('[data-comment-edit]').forEach(el=>el.onclick=()=>{
    const c=commentsOf(commentTarget()).find(x=>x.id===el.dataset.commentEdit);
    if(!canEditComment(c,runtime.authUser))return;
    runtime.route.editingComment=c.id;runtime.route.editCommentDraft=c.text;renderKeep();
    const input=document.querySelector('.commentEditForm textarea');input?.focus();input?.setSelectionRange(input.value.length,input.value.length);
  });
  document.querySelector('[data-comment-cancel]')?.addEventListener('click',cancelEdit);
  const editForm=document.querySelector('[data-comment-edit-form]');
  if(editForm){
    editForm.elements.text.oninput=()=>{runtime.route.editCommentDraft=editForm.elements.text.value};
    editForm.onsubmit=e=>{e.preventDefault();const d=current();if(!updateComment(commentTarget(),editForm.dataset.commentEditForm,runtime.authUser,editForm.elements.text.value))return;runtime.route.editingComment=null;runtime.route.editCommentDraft=null;touch(d);save();renderKeep()};
  }
  document.querySelectorAll('[data-comment-delete]').forEach(el=>el.onclick=()=>{
    const c=commentsOf(commentTarget()).find(x=>x.id===el.dataset.commentDelete);
    if(!canEditComment(c,runtime.authUser)||!confirm('Удалить этот комментарий?'))return;
    const d=current();if(updateComment(commentTarget(),c.id,runtime.authUser,null)){
      runtime.route.editingComment=null;runtime.route.editCommentDraft=null;touch(d);save();renderKeep();
    }
  });
  document.querySelectorAll('[data-expand-hardstops]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();runtime.route.collapsed=runtime.route.collapsed||{};runtime.route.collapsed[el.dataset.expandHardstops]=false;renderKeep();
  });
  document.querySelectorAll('[data-expand-sub-hardstops]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();runtime.route.subCollapsed=runtime.route.subCollapsed||{};runtime.route.subCollapsed[el.dataset.expandSubHardstops]=false;renderKeep();
  });
}
export function resetExecution(item){
  delete item.comments;delete item.status;item.done=false;
  (item.subtasks||[]).forEach(resetExecution);
}
export function recordPlannerChanges(prev,next){
  for(const [key,d] of Object.entries(next.templates||{})){
    const before=prev?.templates?.[key];if(!before)continue;
    for(const g of d.groups||[]){
      const old=before.groups?.find(x=>x.id===g.id);
      if(old&&g.highlight!==old.highlight)addHistoryEntry({scenario:d.label,kind:'group',item:g.name,change:'Цвет выделения изменён',before:HIGHLIGHTS[old.highlight]?.[0]||'Без выделения',after:HIGHLIGHTS[g.highlight]?.[0]||'Без выделения'},next);
    }
    for(const t of d.tasks||[]){
      const old=before.tasks?.find(x=>x.id===t.id);if(!old)continue;
      const log=(item,prior,name)=>{
        if(!prior)return;
        if(statusOf(item)!==statusOf(prior))addHistoryEntry({scenario:d.label,kind:'task',item:name,change:'Статус изменён',before:STATUSES[statusOf(prior)],after:STATUSES[statusOf(item)]},next);
      };
      log(t,old,t.name);
      if(t.highlight!==old.highlight)addHistoryEntry({scenario:d.label,kind:'task',item:t.name,change:'Цвет выделения изменён',before:HIGHLIGHTS[old.highlight]?.[0]||'Без выделения',after:HIGHLIGHTS[t.highlight]?.[0]||'Без выделения'},next);
      if(t.hardstop!==old.hardstop)addHistoryEntry({scenario:d.label,kind:'task',item:t.name,change:'Хардстоп изменён',before:old.hardstop===undefined?'Авто':old.hardstop?'Да':'Нет',after:t.hardstop===undefined?'Авто':t.hardstop?'Да':'Нет'},next);
      for(const s of t.subtasks||[]){
        const prior=old.subtasks?.find(x=>x.id===s.id),name=t.name+' / '+s.name;
        log(s,prior,name);
        if(prior&&!!s.hardstop!==!!prior.hardstop)addHistoryEntry({scenario:d.label,kind:'task',item:name,change:'Хардстоп изменён',before:prior.hardstop?'Да':'Нет',after:s.hardstop?'Да':'Нет'},next);
      }
    }
  }
}
