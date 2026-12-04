

export const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));

export function ensureExtras(d){if(!d)return;d.groups.forEach(g=>{if(g.done===undefined)g.done=false});d.tasks.forEach(t=>{if(!Array.isArray(t.subtasks))t.subtasks=[];if(t.done===undefined)t.done=false;t.subtasks.forEach(st=>{if(st.done===undefined)st.done=false})})}

export function taskProgress(t){if((t.subtasks||[]).length)return Math.round(100*t.subtasks.filter(x=>x.done).length/t.subtasks.length);return t.done?100:0}

export function groupProgress(g,d){const a=d.tasks.filter(t=>t.groupId===g.id);if(!a.length)return 0;return Math.round(a.reduce((n,t)=>n+taskProgress(t),0)/a.length)}

export function progressHtml(p){return `<div class=progress><i style="width:${p}%"></i></div><div class=progressText>${p}%</div>`}

export function normName(x){return String(x||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ')}

export function uniqueId(prefix){return prefix+Date.now()+Math.random().toString(36).slice(2,6)}
