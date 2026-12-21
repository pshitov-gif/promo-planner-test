import { runtime } from './runtime.js';
import { esc, normName } from './utils.js';
import { calendarBase, effectiveRange, addDays, fmtAxisDate, fmtDate, tLabel } from './calendar.js';

export const CORPORATE_DOMAIN = 'uzum.com';

// Persist canonical emails, rather than names or auth UIDs; old documents need no migration.
export function normalizeAssignee(value) {
  const v=String(value??'').trim().toLowerCase();
  if (!v) return '';
  const email=v.includes('@')?v:v+'@'+CORPORATE_DOMAIN;
  return /^[a-z0-9][a-z0-9._+-]*@uzum\.com$/.test(email)?email:'';
}
export function getAssignees(item) {
  return [...new Set((Array.isArray(item?.assignees)?item.assignees:[]).map(normalizeAssignee).filter(Boolean))];
}
export function parseAssignees(value) {
  const tokens=String(value??'').split(/[\s,;]+/).filter(Boolean);
  return {emails:[...new Set(tokens.map(normalizeAssignee).filter(Boolean))],invalid:tokens.filter(v=>!normalizeAssignee(v))};
}
export function validateAssigneeInputs(form) {
  for(const input of form.querySelectorAll('[name=assignees],[name=subtaskAssignees]')){
    input.setCustomValidity('');
    const parsed=parseAssignees(input.value);
    if(parsed.invalid.length){
      input.setCustomValidity('Допустимы только логины или адреса @uzum.com: '+parsed.invalid.join(', '));
      input.reportValidity();
      return false;
    }
  }
  return true;
}
export function assigneeField(item={},sub=false){
  const name=sub?'subtaskAssignees':'assignees',v=getAssignees(item).map(e=>e.split('@')[0]).join(', ');
  return `<div class="field assigneeField"><label>${sub?'Ответственные подзадачи':'Ответственные (пользователи)'}</label><input name="${name}" aria-label="${sub?'Ответственные подзадачи':'Ответственные'}" value="${esc(v)}" placeholder="name.surname, name.surname" autocomplete="off" spellcheck="false">${sub?'':'<span class=notice>Логины или почта @uzum.com через запятую. Можно указать несколько.</span>'}</div>`;
}
export function allAssignees(d){
  return [...new Set([...d.groups,...d.tasks,...d.tasks.flatMap(t=>t.subtasks||[])].flatMap(getAssignees))].sort();
}
export function selectedAssignee(){
  return runtime.route.mine?normalizeAssignee(runtime.authUser?.email):normalizeAssignee(runtime.route.assignee);
}
export function assigneeFilterActive(){return !!runtime.route.mine||!!selectedAssignee()}
export function directlyAssigned(item){const p=selectedAssignee();return !!p&&getAssignees(item).includes(p)}
export function taskAssigned(t,g){return !assigneeFilterActive()||directlyAssigned(g)||directlyAssigned(t)||(t.subtasks||[]).some(directlyAssigned)}
export function visibleSubtasks(t,g){
  const subs=t.subtasks||[];
  return !assigneeFilterActive()||directlyAssigned(g)||directlyAssigned(t)?subs:subs.filter(directlyAssigned);
}
export function assigneeFilter(d){
  const picked=normalizeAssignee(runtime.route.assignee),emails=allAssignees(d);
  if(picked&&!emails.includes(picked))emails.push(picked);
  return `<select id=assigneeFilter class=personFilter aria-label="Фильтр по ответственному" title="Фильтр по ответственному" ${runtime.route.mine?'disabled':''}><option value="">Все ответственные</option>${emails.map(e=>`<option value="${esc(e)}" ${picked===e?'selected':''}>${esc(e.split('@')[0])}</option>`).join('')}</select><button class="btn mineBtn ${runtime.route.mine?'on':''}" data-act=mine aria-pressed="${!!runtime.route.mine}" ${normalizeAssignee(runtime.authUser?.email)?'':'disabled'} title="Показать мои назначения по корпоративной почте">Мои задачи</button>`;
}
export function assigneeBadge(item){
  const a=getAssignees(item);
  if(!a.length)return '<span class=personBadge title="Ответственный не указан">—</span>';
  const label=a[0].split('@')[0];
  return `<span class=personBadge title="${esc(a.join(', '))}"><span class=personName>${esc(label)}</span>${a.length>1?`<span class=personMore>+${a.length-1}</span>`:''}</span>`;
}
export function groupRange(g,d){
  const ranges=d.tasks.filter(t=>t.groupId===g.id).map(t=>effectiveRange(t,d)).filter(r=>Number.isFinite(r.os)&&Number.isFinite(r.oe));
  return ranges.length?{os:Math.min(...ranges.map(r=>r.os)),oe:Math.max(...ranges.map(r=>r.oe))}:null;
}
export function rangeText(r,d,full=false){
  if(!r||!Number.isFinite(r.os)||!Number.isFinite(r.oe))return '—';
  const base=calendarBase(d),fmt=base?(n=>(full?fmtDate:fmtAxisDate)(addDays(base,n))):tLabel;
  return r.os===r.oe?fmt(r.os):fmt(r.os)+'–'+fmt(r.oe);
}
export function dateBadge(r,d,inherited=false){
  return `<span class=rowDates title="${esc((inherited?'Сроки родительского этапа: ':'')+rangeText(r,d,true))}">${esc(rangeText(r,d))}</span>`;
}
// History extension lives outside data.js to leave environment-specific storage untouched.
export function recordAssigneeChanges(prev,next,log){
  if(!prev?.templates||!next?.templates)return;
  for(const [key,after] of Object.entries(next.templates)){
    const before=prev.templates[key];if(!before)continue;
    const record=(old,item,kind,name)=>{
      const a=getAssignees(old),b=getAssignees(item);
      if(a.join(',')!==b.join(','))log({scenario:after.label,kind,item:name,change:'Ответственные изменены',before:a.join(', ')||'—',after:b.join(', ')||'—'},next);
    };
    for(const g of after.groups||[])record((before.groups||[]).find(x=>x.id===g.id),g,'group',g.name);
    for(const t of after.tasks||[]){
      const old=(before.tasks||[]).find(x=>x.id===t.id);
      record(old,t,'task',t.name);
      for(const st of t.subtasks||[]){
        const previous=(old?.subtasks||[]).find(x=>x.id===st.id)||(old?.subtasks||[]).find(x=>normName(x.name)===normName(st.name));
        record(previous,st,'task',t.name+' / '+st.name);
      }
    }
  }
}
