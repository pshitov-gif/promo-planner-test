import { effectiveRange, addDays } from './calendar.js';
import { ROLES, ensureTeamCatalog } from './data.js';
import { current, render } from './navigation.js';
import { runtime } from './runtime.js';
import { modal, closeModal } from './dialogs.js';
import { snapshot } from './history.js';
import { save } from './sync.js';

export function planExportRows(plan){
  const groupMap=Object.fromEntries((plan.groups||[]).map(g=>[g.id,g.name]));
  const taskMap=Object.fromEntries((plan.tasks||[]).map(t=>[t.id,t.name]));
  const base=plan.startDate;
  return (plan.tasks||[]).map(t=>{
    const r=effectiveRange(t,plan);
    return {
      group:groupMap[t.groupId]||'',
      stage:t.name||'',
      teams:(t.own||[]).map(id=>ROLES[id]||id).join(' + '),
      startDate:base?addDays(base,r.os):'',
      endDate:base?addDays(base,r.oe):'',
      workDays:r.workDays,
      dependencies:(t.deps||[]).map(id=>taskMap[id]||id).join('; ')
    };
  });
}

export function safeFileName(s){return String(s||'promo-plan').trim().replace(/[\\/:*?\"<>|]+/g,'-').replace(/\s+/g,'-').slice(0,80)||'promo-plan'}

export function downloadText(name,text,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)}

export function csvCell(v){const s=String(v??'');return '"'+s.replace(/"/g,'""')+'"'}

export function exportPlanCsv(){const plan=current();if(!plan||runtime.route.screen!=='plan')return;const rows=planExportRows(plan),headers=['Группа','Этап','Команда','Дата начала','Дата окончания','Рабочих дней','Зависимости'];const body=rows.map(r=>[r.group,r.stage,r.teams,r.startDate,r.endDate,r.workDays,r.dependencies].map(csvCell).join(';')).join('\n');downloadText(`${safeFileName(plan.name)}-${plan.startDate||'plan'}.csv`,'\ufeff'+headers.map(csvCell).join(';')+'\n'+body,'text/csv;charset=utf-8')}

export function exportPlanJson(){const plan=current();if(!plan||runtime.route.screen!=='plan')return;const payload={version:1,exportedAt:new Date().toISOString(),plan:{name:plan.name,scenario:plan.scenarioLabel,startDate:plan.startDate},groups:(plan.groups||[]).map(g=>({name:g.name,stages:planExportRows(plan).filter(r=>r.group===g.name).map(r=>({name:r.stage,teams:r.teams,startDate:r.startDate,endDate:r.endDate,workDays:r.workDays,dependencies:r.dependencies?r.dependencies.split('; ').filter(Boolean):[]}))}))};downloadText(`${safeFileName(plan.name)}-${plan.startDate||'plan'}.json`,JSON.stringify(payload,null,2),'application/json;charset=utf-8')}

export function planExportModal(){const plan=current();if(!plan||runtime.route.screen!=='plan')return;modal(`<h2>Экспорт плана</h2><p class=notice>Экспортируются только группы и этапы текущего плана с реальными датами. Подзадачи и служебные данные не включаются.</p><div class=field><label>В экспорт попадут</label><div class=notice>Группа · Этап · Команда · Дата начала · Дата окончания · Рабочих дней · Зависимости</div></div><div class=modalActions><button class=btn type=button data-close>Отмена</button><button class=btn type=button data-plan-export-json>JSON</button><button class="btn primary" type=button data-plan-export-csv>CSV / Excel</button></div>`);document.querySelector('[data-plan-export-csv]')?.addEventListener('click',()=>{exportPlanCsv();closeModal()},{once:true});document.querySelector('[data-plan-export-json]')?.addEventListener('click',()=>{exportPlanJson();closeModal()},{once:true})}

export function exportBackup(){const payload={version:3,exportedAt:new Date().toISOString(),data:runtime.state};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`promo-planner-backup-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)}

export function importBackup(e){const file=e.target.files?.[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const parsed=JSON.parse(r.result),next=parsed.data||parsed;if(!next.templates||!Array.isArray(next.plans))throw new Error('Неверный формат');if(!confirm('Заменить текущие планы и шаблоны данными из резервной копии?'))return;snapshot();runtime.state=ensureTeamCatalog(next);save();render()}catch(err){alert('Не удалось загрузить резервную копию: '+err.message)}finally{e.target.value=''}};r.readAsText(file)}
