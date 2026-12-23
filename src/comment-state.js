// A deletion is a versioned tombstone, rather than absence from an array.
// This prevents offline/reconnecting clients from restoring deleted comments.
export function commentRecords(item){return (Array.isArray(item?.comments)?item.comments:[]).filter(c=>c&&typeof c.text==='string')}
export function commentsOf(item){return commentRecords(item).filter(c=>!c.deletedAt)}
export function canEditComment(c,user){
 if(!c||!user||!c.id||c.deletedAt)return false;
 if(c.uid&&user.uid)return c.uid===user.uid;
 return !!c.email&&!!user.email&&c.email.toLowerCase()===user.email.toLowerCase();
}
export function commentVersion(c){return Math.max(Number(c.ts)||0,Number(c.editedAt)||0,Number(c.deletedAt)||0)}
export function updateComment(item,id,user,text,now=Date.now()){
 const c=commentRecords(item).find(x=>x.id===id);
 if(!canEditComment(c,user))return false;
 const v=Math.max(now,commentVersion(c)+1);
 if(text===null){c.text='';c.deletedAt=v}
 else {const value=String(text).trim();if(!value||value.length>1500)return false;c.text=value;c.editedAt=v}
 return true;
}
function newest(a,b){
 // Deletion is final for a comment ID, regardless of racing edits.
 if(!!a.deletedAt!==!!b.deletedAt)return a.deletedAt?a:b;
 const av=commentVersion(a),bv=commentVersion(b);
 if(av!==bv)return av>bv?a:b;
 return JSON.stringify(a)>=JSON.stringify(b)?a:b;
}
export function mergeComments(local,remote){
 if(!local||!remote)return local;
 const merge=(dst,src)=>{
  if(!dst||!src)return;
  const known=new Map();
  for(const c of [...commentRecords(dst),...commentRecords(src)]){
   const key=c.id||'legacy:'+JSON.stringify(c);
   known.set(key,known.has(key)?newest(known.get(key),c):c);
  }
  if(known.size)dst.comments=[...known.values()].sort((a,b)=>(a.ts||0)-(b.ts||0)||String(a.id||'').localeCompare(String(b.id||'')));
 };
 const docs=(a,b)=>{
  if(!a||!b)return;
  const groups=new Map((b.groups||[]).map(x=>[x.id,x])),tasks=new Map((b.tasks||[]).map(x=>[x.id,x]));
  for(const g of a.groups||[])merge(g,groups.get(g.id));
  for(const t of a.tasks||[]){const r=tasks.get(t.id);merge(t,r);const subs=new Map((r?.subtasks||[]).map(x=>[x.id,x]));for(const s of t.subtasks||[])merge(s,subs.get(s.id))}
 };
 for(const [k,d] of Object.entries(local.templates||{}))docs(d,remote.templates?.[k]);
 const plans=new Map((remote.plans||[]).map(p=>[p.id,p]));
 for(const p of local.plans||[])docs(p,plans.get(p.id));
 return local;
}
