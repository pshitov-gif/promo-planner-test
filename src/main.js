import { doUndo } from './history.js';
import { onAuthStateChanged, auth } from './firebase.js';
import { runtime } from './runtime.js';
import { USER_STORE, initState } from './data.js';
import { initCloud, setSyncStatus } from './sync.js';
import { render } from './navigation.js';

runtime.state = initState();

addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){e.preventDefault();doUndo()}});

onAuthStateChanged(auth,async user=>{runtime.authUser=user;runtime.authReady=true;if(user){localStorage.setItem(USER_STORE,user.displayName||user.email||'');await initCloud()}else{runtime.cloudReady=false;runtime.cloudUnsub?.();runtime.cloudUnsub=null;setSyncStatus('Требуется вход','wait')}render()});

render();
