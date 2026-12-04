import { runtime } from './runtime.js';

export const parseISO=iso=>{const [y,m,d]=String(iso).split('-').map(Number);return new Date(Date.UTC(y,m-1,d))};

export const isoFromDate=d=>`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;

export const fmtDate=iso=>{if(!iso)return'—';return parseISO(iso).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'})};

export const addDays=(iso,n)=>{const d=parseISO(iso);d.setUTCDate(d.getUTCDate()+Number(n));return isoFromDate(d)};

export const tLabel=n=>n===0?'T0':n<0?`T−${Math.abs(n)}`:`T+${n}`;

export const localISODate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

export const daysBetween=(a,b)=>Math.round((parseISO(b)-parseISO(a))/86400000);

export const fmtAxisDate=iso=>{const d=parseISO(iso);return `${String(d.getUTCDate()).padStart(2,'0')}.${String(d.getUTCMonth()+1).padStart(2,'0')}`};

export const HOLIDAYS={'01-01':'Новый год','03-08':'Международный женский день','03-21':'Навруз','05-09':'День памяти и почестей','09-01':'День независимости','10-01':'День учителей и наставников','12-08':'День Конституции'};

export function holidayName(iso){return HOLIDAYS[String(iso).slice(5)]||''}

export function nonWorkInfo(iso){const d=parseISO(iso),dow=d.getUTCDay(),holiday=holidayName(iso);return {nonWork:dow===0||dow===6||!!holiday,weekend:dow===0||dow===6,holiday}}

export function workDaysBetween(startIso,endIso){let a=parseISO(startIso),b=parseISO(endIso);if(a>b)return 0;let n=0;for(let d=new Date(a);d<=b;d.setUTCDate(d.getUTCDate()+1)){if(!nonWorkInfo(isoFromDate(d)).nonWork)n++}return n}

export function endAfterWorkDays(startIso,workDays){let left=Math.max(1,Number(workDays)||1),d=parseISO(startIso);for(let guard=0;guard<3700;guard++){const iso=isoFromDate(d);if(!nonWorkInfo(iso).nonWork){left--;if(left<=0)return iso}d.setUTCDate(d.getUTCDate()+1)}return startIso}

export function taskWorkDays(t,d=null){if(Number(t.workDays)>0)return Math.max(1,Number(t.workDays));const explicit=String(t.result||'').match(/·\s*(\d+)\s*дн/i);if(explicit)return Math.max(1,Number(explicit[1]));if(d&&runtime.route.screen==='plan'&&d.startDate){return Math.max(1,workDaysBetween(addDays(d.startDate,Number(t.os)),addDays(d.startDate,Number(t.oe))))}const span=Number(t.oe)-Number(t.os);return Math.max(1,span>0?span:1)}

export function calendarBase(d){if(runtime.route.screen==='plan')return d.startDate;if(runtime.route.screen==='template'&&runtime.route.simulation&&runtime.route.simDate)return runtime.route.simDate;return ''}

export function effectiveRange(t,d){const base=calendarBase(d),wd=taskWorkDays(t,d);if(!base)return {os:Number(t.os),oe:Number(t.oe),workDays:wd};const startIso=addDays(base,Number(t.os)),endIso=endAfterWorkDays(startIso,wd);return {os:Number(t.os),oe:daysBetween(base,endIso),workDays:wd,startIso,endIso}}

export function syncTaskEnd(t,d){const base=calendarBase(d);t.workDays=taskWorkDays(t,d);if(base){const startIso=addDays(base,Number(t.os));t.oe=daysBetween(base,endAfterWorkDays(startIso,t.workDays))}else{t.oe=Number(t.os)+t.workDays-1}}

export function normalizePlanTasks(plan){if(!plan?.startDate)return;plan.tasks.forEach(t=>{t.workDays=taskWorkDays(t,null);const startIso=addDays(plan.startDate,Number(t.os));t.oe=daysBetween(plan.startDate,endAfterWorkDays(startIso,t.workDays))})}
