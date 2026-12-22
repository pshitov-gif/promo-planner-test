import { assigneeBadge, assigneeFilterActive, directlyAssigned, taskAssigned, visibleSubtasks, groupRange, dateBadge } from './assignees.js';
import { runtime } from './runtime.js';
import { ROLES } from './data.js';
import { esc, groupProgress, taskProgress } from './utils.js';
import { calendarBase, effectiveRange, fmtDate, addDays, tLabel } from './calendar.js';
import { responsibility, groupTeams, teamIds, statusOf, groupStatus, statusControl, compactProgress, commentButton, targetKey, late, groupLate } from './planner-meta.js';

export function selectedTeams(){return (runtime.route.teams||(runtime.route.team?[runtime.route.team]:[])).filter(id=>id in ROLES)}
export function teamFilter(){const ids=selectedTeams();return `<details class=teamFilter ${runtime.route.teamOpen?'open':''}><summary>${ids.length?`Команды: ${ids.length}`:'Команды'} <svg class=toolbarChevron viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden=true><path d="M3.5 6 8 10 12.5 6"/></svg></summary><div class=teamOptions><button class=btn data-team-reset>Все команды / сбросить</button>${Object.entries(ROLES).map(([id,n])=>`<label><input type=checkbox data-team-choice="${esc(id)}" ${ids.includes(id)?'checked':''}>${esc(n)}</label>`).join('')}<button class=btn data-team-close>Готово</button></div></details>`}
export function visibleTasks(d){const q=(runtime.route.search||'').toLowerCase(),teams=selectedTeams();return d.tasks.filter(t=>(!q||t.name.toLowerCase().includes(q)||(t.description||'').toLowerCase().includes(q))&&(!teams.length||teamIds(t).some(id=>teams.includes(id)))&&taskAssigned(t,d.groups.find(g=>g.id===t.groupId)))}
export function tableView(d){
  const vis=visibleTasks(d),by=Object.fromEntries(d.groups.map(g=>[g.id,[]])),collapsed=runtime.route.collapsed||{},subCollapsed=runtime.route.subCollapsed||{},base=calendarBase(d);
  vis.forEach(t=>(by[t.groupId]||(by[t.groupId]=[])).push(t));
  let rows='';
  for(const g of d.groups){
    const isCol=!!collapsed[g.id],gp=groupProgress(g,d),gs=groupStatus(g,d);
    if(assigneeFilterActive()&&!(by[g.id]||[]).length&&!directlyAssigned(g))continue;
    rows+=`<tr class=groupRow draggable=true data-drag-group="${esc(g.id)}"><td><button class=groupToggle data-toggle-group="${esc(g.id)}">${isCol?'▶':'▼'}</button></td><td><span class="groupClickable taskEllipsis" title="${esc(g.name)}" data-group-menu="${esc(g.id)}">${esc(g.name)}</span></td><td>${responsibility(g,groupTeams(g,d))}</td><td colspan=5>${dateBadge(groupRange(g,d),d)}</td><td>${statusControl(g,targetKey('group',g.id),gs,groupLate(g,d))}</td><td>${compactProgress(gp)}</td><td>${commentButton(g,targetKey('group',g.id))}</td></tr>`;
    if(isCol)continue;
    for(const t of by[g.id]||[]){
      const r=effectiveRange(t,d),tp=taskProgress(t),subs=visibleSubtasks(t,g),hasSubs=subs.length>0,isSubCol=!!subCollapsed[t.id];
      rows+=`<tr draggable=true data-drag-task="${esc(t.id)}" data-drop-task="${esc(t.id)}" data-group="${esc(g.id)}"><td class=drag>⋮⋮</td><td class=taskName data-edit="${esc(t.id)}"><div class=tableName>${hasSubs?`<button class=groupToggle data-toggle-sub="${esc(t.id)}">${isSubCol?'▶':'▼'}</button>`:'<span style="width:16px"></span>'}<input class=checkDone type=checkbox data-done-task="${esc(t.id)}" ${tp===100?'checked':''}><span class="taskEllipsis ${tp===100?'doneText':''}" title="${esc(t.name)}">${esc(t.name)}</span></div></td><td>${responsibility(t)}</td><td>${tLabel(r.os)}</td><td>${tLabel(r.oe)}</td><td>${r.workDays}</td><td>${base?fmtDate(addDays(base,r.os)):'—'}</td><td>${base?fmtDate(addDays(base,r.oe)):'—'}</td><td>${statusControl(t,targetKey('task',t.id),null,late(t,d,r))}</td><td>${compactProgress(tp)}</td><td>${commentButton(t,targetKey('task',t.id))}</td></tr>`;
      if(hasSubs&&!isSubCol)for(const st of subs)rows+=`<tr class=subRow><td></td><td class=subName><div class=tableName><input class=checkDone type=checkbox data-done-sub="${esc(t.id+'|'+st.id)}" ${st.done?'checked':''}><span class="subTaskText ${st.done?'doneText':''}" title="${esc(st.name)}" data-edit-sub="${esc(t.id+'|'+st.id)}">${esc(st.name)}</span></div></td><td>${responsibility(st,teamIds(t))}</td><td colspan=5>${dateBadge(r,d,true)}</td><td>${statusControl(st,targetKey('sub',t.id,st.id),null,late(st,d,r))}</td><td>${compactProgress(st.done?100:0)}</td><td>${commentButton(st,targetKey('sub',t.id,st.id))}</td></tr>`;
    }
  }
  if(!rows)rows='<tr><td colspan=11 class=small>Нет задач по выбранным фильтрам</td></tr>';
  return `<div class="panel tableWrap modernTable"><table class=tbl><thead><tr><th></th><th><div class=stageHeader>Группа / этап / подзадача <button class=stageAdd data-act=add-task>+ Этап</button></div></th><th>Ответственные</th><th>Начало</th><th>Конец</th><th>Раб. дней</th><th>Дата начала</th><th>Дата конца</th><th>Статус</th><th>%</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
