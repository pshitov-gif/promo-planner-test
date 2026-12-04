import { runtime } from './runtime.js';
import { render } from './navigation.js';
import { save } from './sync.js';

export function snapshot(){runtime.undo.push(JSON.stringify(runtime.state));if(runtime.undo.length>80)runtime.undo.shift()}

export function captureScroll(){const g=document.querySelector('.gantt');return {y:window.scrollY,x:window.scrollX,gTop:g?.scrollTop||0,gLeft:g?.scrollLeft||0}}

export function restoreScroll(pos){requestAnimationFrame(()=>{window.scrollTo(pos.x,pos.y);const g=document.querySelector('.gantt');if(g){g.scrollTop=pos.gTop;g.scrollLeft=pos.gLeft}})}

export function renderKeep(){const pos=captureScroll();render();restoreScroll(pos)}

export function doUndo(){if(!runtime.undo.length)return;runtime.state=JSON.parse(runtime.undo.pop());save();renderKeep()}
