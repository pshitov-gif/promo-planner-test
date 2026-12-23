import { highlightColor,highlightStyle,hiddenColumns,barLabelsVisible } from './planner-features.js';
import { materialButton } from './material-links.js';
import { assigneeFilterActive, directlyAssigned, visibleSubtasks, groupRange, dateBadge, rangeText } from './assignees.js';
import { visibleTasks } from './table.js';
import { runtime } from './runtime.js';
import { calendarBase, effectiveRange, daysBetween, localISODate, addDays, nonWorkInfo, parseISO, tLabel } from './calendar.js';
import { esc, groupProgress, taskProgress } from './utils.js';
import { ROLE_COL } from './data.js';
import { responsibility, groupTeams, teamIds, statusControl, statusOf, groupStatus, compactProgress, commentButton, targetKey, late, groupLate, hardstopGroups, STATUSES } from './planner-meta.js';

function toggle(id,collapsed,kind){return `<button type=button class="groupToggle ${collapsed?'isCollapsed':''}" data-toggle-${kind}="${esc(id)}" aria-label="${collapsed?'Развернуть':'Свернуть'}" aria-expanded="${!collapsed}"><svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3 4.5 3 3 3-3"/></svg></button>`}
function rowMeta(item,key,r,d,p,teams,computed=null,lateFlag=late(item,d,r),hidden=[],descendants=false){
  const cells={date:()=>dateBadge(r,d,key.startsWith('sub|')),responsible:()=>responsibility(item,teams),status:()=>statusControl(item,key,computed,lateFlag),progress:()=>compactProgress(p)};
  return Object.entries(cells).filter(([id])=>!hidden.includes(id)).map(([,draw])=>draw()).join('')+`<div class=rowActions>${materialButton(d,key,descendants)}${commentButton(item,key)}</div>`;
}
function hardstopDots(tasks,d,min,day,action='',options={}){
  return hardstopGroups(tasks,d,options).map(([end,entries])=>{
    const details=entries.map(({item,name})=>name+' · '+rangeText({os:end,oe:end},d,true)+' · '+STATUSES[statusOf(item)]).join('\n');
    const statuses=entries.map(({item})=>statusOf(item)),s=statuses.includes('blocked')?'blocked':statuses.every(x=>x==='done')?'done':statuses.includes('review')?'review':statuses.includes('doing')?'doing':'todo';
    const content=entries.length>1?`<span class=hardstopCount>${entries.length}</span>`:'';
    const attrs=`class="hardstopDot st-${s}" style="left:${(end-min+.5)*day}px" title="${esc(details)}" aria-label="${esc(details)}"`;
    return action?`<button type=button ${attrs} ${action}>${content}</button>`:`<span ${attrs}>${content}</span>`;
  }).join('');
}
function colHeader(key,label,content=`<span title="${esc(label)}">${esc(label)}</span>`){
  return `<div class=gColHead>${content}<span class=colResize data-col-resize="${key}" role=separator aria-orientation=vertical tabindex=0 title="Изменить ширину: ${esc(label)}" aria-label="Изменить ширину: ${esc(label)}"></span></div>`;
}
export function ganttView(d){
  const labels=barLabelsVisible(),barLabel=name=>labels?`<span class=barLabel>${esc(name)}</span>`:'',hidden=hiddenColumns(),vis=visibleTasks(d),day=Number(runtime.route.zoom||32),base=calendarBase(d),hasCalendar=!!base,collapsed=runtime.route.collapsed||{},subCollapsed=runtime.route.subCollapsed||{};
  const ranges=d.tasks.map(t=>effectiveRange(t,d));
  let min=Math.min(-10,...ranges.map(r=>r.os))-5,max=Math.max(10,...ranges.map(r=>r.oe))+5;
  if(hasCalendar){const td=daysBetween(base,localISODate(new Date()));min=Math.min(min,td-2);max=Math.max(max,td+2)}
  const total=max-min+1,track=total*day;
  let ticks='',grid='',monthCells='',month=null;
  const monthFmt=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
  const appendMonth=(m,end)=>{if(!m)return;monthCells+=`<div class=monthCell style="left:${(m.start-min)*day}px;width:${(end-m.start)*day}px"><span class=monthLabel>${esc(m.label)}</span></div>`};
  for(let x=min;x<=max;x++){
    const l=(x-min)*day;
    let nw={nonWork:false,holiday:''},dateIso='',week=(x-min)%7===0,dayLabel=tLabel(x);
    if(hasCalendar){
      dateIso=addDays(base,x);const date=parseISO(dateIso);
      week=date.getUTCDay()===1;dayLabel=String(date.getUTCDate()).padStart(2,'0');
      const key=dateIso.slice(0,7);
      if(month?.key!==key){appendMonth(month,x);month={key,start:x,label:monthFmt.format(date).replace(/\sг\.$/,'')}}
      nw=nonWorkInfo(dateIso);
      if(nw.nonWork)grid+=`<div class=nonworkBand style="left:${l}px;width:${day}px" title="${esc(nw.holiday||'Выходной')}"></div>`;
    }
    grid+=`<div class="dayline ${week?'week ':''}${x===0?'zero':''}" style="left:${l}px"></div>`;
    if(day>=24||week||x===0||x===min)ticks+=`<div class="tick ${nw.nonWork?'nonwork':''}" style="left:${l}px;width:${day}px" title="${esc([dateIso,nw.holiday].filter(Boolean).join(' · '))}">${esc(dayLabel)}</div>`;
  }
  appendMonth(month,max+1);
  let today='';
  if(hasCalendar){const delta=daysBetween(base,localISODate(new Date()));if(delta>=min&&delta<=max)today=`<div class=todayLine style="left:${(delta-min)*day}px"></div>`}
  let rows='';
  for(const g of d.groups){
    const tasks=vis.filter(t=>t.groupId===g.id),all=d.tasks.filter(t=>t.groupId===g.id),isCol=!!collapsed[g.id],groupR=groupRange(g,d),groupColor=highlightColor(g),gp=groupProgress(g,d),gs=groupStatus(g,d);
    if(assigneeFilterActive()&&!tasks.length&&!directlyAssigned(g))continue;
    let summary='';
    if(isCol&&groupR){
      const start=groupR.os,end=groupR.oe;
      summary=`<div class="groupSummary${groupColor?' customGroupSummary':''}" style="left:${(start-min+(labels?0:.5))*day}px;width:${labels?Math.max(day,(end-start+1)*day):Math.max(5,(end-start)*day)}px${groupColor?';background:'+groupColor:''}" title="${esc(g.name)}: ${esc(rangeText(groupR,d,true))} · ${gp}%"><i style="width:${gp}%"></i>${barLabel(g.name)}</div>`+hardstopDots(all,d,min,day,`data-expand-hardstops="${esc(g.id)}"`);
    }
    rows+=`<div class="gRow gGroup${groupColor?' highlightedGroup':''}"${highlightStyle(g)} draggable=true data-drag-group="${esc(g.id)}"><div class=gLeft><div class=nameCell>${toggle(g.id,isCol,'group')}<span class="groupClickable rowName" title="${esc(g.name)}" data-group-menu="${esc(g.id)}">${esc(g.name)}</span></div>${rowMeta(g,targetKey('group',g.id),groupR,d,gp,groupTeams(g,d),gs,groupLate(g,d),hidden,isCol)}</div><div class=gTrack style="width:${track}px">${grid}${today}${summary}</div></div>`;
    if(isCol)continue;
    for(const t of tasks){
      const r=effectiveRange(t,d),left=(r.os-min)*day,w=Math.max(day,(r.oe-r.os+1)*day),tp=taskProgress(t),subs=visibleSubtasks(t,g),hasSubs=subs.length>0,isSubCol=!!subCollapsed[t.id];
      const custom=highlightColor(t),cols=teamIds(t).map(x=>ROLE_COL[x]||'#818796'),bg=custom||(cols.length>1?`linear-gradient(90deg,${cols.map((c,i)=>`${c} ${i/cols.length*100}% ${(i+1)/cols.length*100}%`).join(',')})`:(cols[0]||'#818796'));
      const title=esc(t.name+' · '+rangeText(r,d,true)+' · '+STATUSES[statusOf(t)]);
      rows+=`<div class="gRow gTask${custom?' highlightedStage':''}"${highlightStyle(t)} data-drop-task="${esc(t.id)}" data-group="${esc(g.id)}"><div class=gLeft><div class=nameCell><span class=drag draggable=true data-drag-task="${esc(t.id)}" title="Переместить этап">⋮⋮</span>${hasSubs?toggle(t.id,isSubCol,'sub'):'<span class=toggleBlank></span>'}<input class=checkDone type=checkbox data-done-task="${esc(t.id)}" ${tp===100?'checked':''} title="Отметить этап выполненным"><span data-edit="${esc(t.id)}" class="rowName ${tp===100?'doneText':''}" title="${esc(t.name)}">${esc(t.name)}</span></div>${rowMeta(t,targetKey('task',t.id),r,d,tp,teamIds(t),null,late(t,d,r),hidden,isSubCol)}</div><div class=gTrack style="width:${track}px">${grid}${today}<div class="bar ${tp===100?'done':''}" data-bar="${esc(t.id)}" aria-label="${title}" style="left:${left}px;width:${w}px;background:${bg}"><span class="handle l" data-resize=l title="Изменить начало"></span><span class=barProgress style="width:${tp}%"></span>${barLabel(t.name)}<span class="handle r" data-resize=r title="Изменить конец"></span></div>${hardstopDots([t],d,min,day,hasSubs&&isSubCol?`data-expand-sub-hardstops="${esc(t.id)}"`:"",{subtasks:hasSubs&&isSubCol})}</div></div>`;
      if(hasSubs&&!isSubCol){
        for(const st of subs)rows+=`<div class="gRow subRow"><div class=gLeft><div class=nameCell><span class=subIndent></span><input class=checkDone type=checkbox data-done-sub="${esc(t.id+'|'+st.id)}" ${st.done?'checked':''}><span class="rowName subTaskText ${st.done?'doneText':''}" title="${esc(st.name)}" data-edit-sub="${esc(t.id+'|'+st.id)}">${esc(st.name)}</span></div>${rowMeta(st,targetKey('sub',t.id,st.id),r,d,st.done?100:0,teamIds(t),null,late(st,d,r),hidden)}</div><div class=gTrack style="width:${track}px">${grid}${today}${st.hardstop===true?hardstopDots([{...t,subtasks:[st]}],d,min,day,"",{stages:false}):""}</div></div>`;
      }
    }
  }
  if(!rows)rows=`<div class="gRow noRows"><div class=gLeft><span>Нет задач по выбранным фильтрам</span></div><div class=gTrack style="width:${track}px">${grid}${today}</div></div>`;
  const axisHint=hasCalendar?'Календарные даты · выходные и праздники не считаются рабочими':'Сроки относительно старта промо';
  return `<div class="panel gantt modernGantt${labels?' showBarLabels':''}${hasCalendar?' hasCalendar':''}" data-day="${day}" data-min="${min}"><div class=gInner><div class=gHead><div class=gLeft>${colHeader('name','Этап','<div class=nameCell><span>Этап</span><button class=stageAdd data-act=add-task title="Добавить этап" aria-label="Добавить этап">+</button></div>')}${hidden.includes('date')?'':colHeader('date','Срок')}${hidden.includes('responsible')?'':colHeader('responsible','Ответственные')}${hidden.includes('status')?'':colHeader('status','Статус')}${hidden.includes('progress')?'':colHeader('progress','Прогресс','<span title="Прогресс">%</span>')}${colHeader('comment','Материалы и комментарии','')}</div><div class="gTrack gAxis" style="width:${track}px" title="${axisHint}">${grid}${hasCalendar?`<div class=monthRow>${monthCells}</div>`:''}<div class=dayRow>${ticks}</div>${today}</div></div>${rows}</div></div>`;
}
