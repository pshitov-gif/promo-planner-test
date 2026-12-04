import { visibleTasks } from './table.js';
import { runtime } from './runtime.js';
import { calendarBase, effectiveRange, daysBetween, localISODate, addDays, nonWorkInfo, fmtAxisDate, tLabel } from './calendar.js';
import { esc, groupProgress, taskProgress } from './utils.js';
import { ROLE_COL } from './data.js';

export function ganttView(d){
  const vis=visibleTasks(d),day=Number(runtime.route.zoom||32),base=calendarBase(d),hasCalendar=!!base,collapsed=runtime.route.collapsed||{},subCollapsed=runtime.route.subCollapsed||{},isTpl=runtime.route.screen==='template';
  const ranges=d.tasks.map(t=>effectiveRange(t,d));
  let min=Math.min(-10,...ranges.map(r=>r.os))-5,max=Math.max(10,...ranges.map(r=>r.oe))+5;
  if(hasCalendar){const td=daysBetween(base,localISODate(new Date()));min=Math.min(min,td-2);max=Math.max(max,td+2)}
  const total=max-min+1,track=total*day;
  let ticks='',grid='';
  for(let x=min;x<=max;x++){
    const l=(x-min)*day,week=(x-min)%7===0;let nw={nonWork:false,holiday:''},dateIso='';
    if(hasCalendar){dateIso=addDays(base,x);nw=nonWorkInfo(dateIso);if(nw.nonWork)grid+=`<div class=nonworkBand style="left:${l}px;width:${day}px" title="${esc(nw.holiday||'Выходной')}"></div>`}
    grid+=`<div class="dayline ${week?'week ':''}${x===0?'zero':''}" style="left:${l}px"></div>`;
    const showLabel=day>=24||week||x===0;
    if(showLabel){const label=hasCalendar?fmtAxisDate(dateIso):tLabel(x);ticks+=`<div class="tick ${nw.nonWork?'nonwork':''}" style="left:${l}px" title="${esc(nw.holiday||'')}">${label}</div>`}
  }
  let today='';
  if(hasCalendar){const delta=daysBetween(base,localISODate(new Date()));if(delta>=min&&delta<=max)today=`<div class=todayLine style="left:${(delta-min)*day}px"></div>`}
  let rows='';
  d.groups.forEach(g=>{
    const tasks=vis.filter(t=>t.groupId===g.id),isCol=!!collapsed[g.id],groupRanges=tasks.map(t=>effectiveRange(t,d)),gp=groupProgress(g,d);
    let summary='';if(isCol&&groupRanges.length){const gs=Math.min(...groupRanges.map(r=>r.os)),ge=Math.max(...groupRanges.map(r=>r.oe));summary=`<div class=groupSummary style="left:${(gs-min)*day}px;width:${Math.max(day,(ge-gs+1)*day)}px" title="${esc(g.name)}: ${tLabel(gs)} → ${tLabel(ge)} · ${gp}%"></div>`}
    rows+=`<div class="gRow gGroup" draggable=true data-drag-group="${g.id}"><div class=gLeft><button class=groupToggle data-toggle-group="${g.id}">${isCol?'▶':'▼'}</button><span class="groupClickable taskEllipsis" title="${esc(g.name)}" style="flex:1" ${isTpl?`data-group-menu="${g.id}"`:''}>⋮⋮ &nbsp;${esc(g.name)}</span><span class=small>${gp}%</span></div><div class=gTrack style="width:${track}px">${grid}${today}${summary}</div></div>`;
    if(isCol)return;
    tasks.forEach(t=>{
      const r=effectiveRange(t,d),left=(r.os-min)*day,w=Math.max(day,(r.oe-r.os+1)*day),tp=taskProgress(t),hasSubs=(t.subtasks||[]).length>0,isSubCol=!!subCollapsed[t.id];
      let cols=(t.own||[]).map(x=>ROLE_COL[x]||'#6c7280'),bg=cols.length>1?`linear-gradient(90deg,${cols.map((c,i)=>`${c} ${i/cols.length*100}% ${(i+1)/cols.length*100}%`).join(',')})`:(cols[0]||'#6c7280');
      rows+=`<div class="gRow gTask" data-drop-task="${t.id}" data-group="${g.id}"><div class=gLeft><span class=drag draggable=true data-drag-task="${t.id}">⋮⋮</span>${hasSubs?`<button class=groupToggle data-toggle-sub="${t.id}">${isSubCol?'▶':'▼'}</button>`:'<span style="width:22px"></span>'}<input class=checkDone type=checkbox data-done-task="${t.id}" ${tp===100?'checked':''} title="Отметить этап выполненным"><span data-edit="${t.id}" class="${tp===100?'doneText':''}" title="${esc(t.name)}" style="cursor:pointer;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.name)}</span><span class=small>${tp}%</span></div><div class=gTrack style="width:${track}px">${grid}${today}<div class="bar ${tp===100?'done':''}" data-bar="${t.id}" style="left:${left}px;width:${w}px;background:${bg}"><span class="handle l" data-resize=l title="Изменить начало"></span><span class=barProgress style="width:${tp}%"></span><span class=barLabel>${esc(t.name)} · ${tp}%</span><span class="handle r" data-resize=r title="Изменить конец"></span></div></div></div>`;
      if(hasSubs&&!isSubCol){
        t.subtasks.forEach(st=>{rows+=`<div class="gRow subRow"><div class=gLeft style="padding-left:58px"><div class=subTaskLabel><span style="opacity:.45;font-size:11px">↳</span><input class=checkDone type=checkbox data-done-sub="${t.id}|${st.id}" ${st.done?'checked':''}><span class="subTaskText ${st.done?'doneText':''}" title="${esc(st.name)}">${esc(st.name)}</span></div></div><div class=gTrack style="width:${track}px">${grid}${today}</div></div>`})
      }
    })
  });
  const axisHint=hasCalendar?'Календарные даты · выходные и праздники не считаются рабочими':'Сроки относительно старта промо';
  return `<div class="panel gantt" data-day="${day}" data-min="${min}"><div class=gInner><div class=gHead><div class=gLeft><div class=stageHeader><b>Этап / группа / подзадача</b><button class=stageAdd data-act=add-task>+ Этап</button></div><div class=small>${axisHint}</div><span class=leftResize data-left-resize title="Потяните, чтобы изменить ширину колонки"></span></div><div class="gTrack gAxis" style="width:${track}px">${grid}${ticks}${today}</div></div>${rows}</div></div>`
}
