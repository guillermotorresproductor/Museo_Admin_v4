// Native application adapter, installed only after existing app permission and Finance gate.
import {mountOperationalWorkspace} from './operational-workspace.mjs';
const maps=Object.freeze({announcements:Object.freeze({workspace:'institutional_announcements_workspace',publish:'institutional_announcement_publish',archive:'institutional_announcement_archive',mark_read:'institutional_announcement_mark_read'}),tickets:Object.freeze({workspace:'ticket_reconciliation_workspace',approve:'ticket_reconciliation_approve',post:'ticket_reconciliation_post'})});
export function bindNativeOperations({host,mode,headers,baseUrl,getActor,access}){
 if(!host||!Object.hasOwn(maps,mode))throw Error('INVALID_WORKSPACE');
 let controller=null,owner=null,disposed=false;
 const root=host.querySelector('[data-operations-workspace]'),message=host.querySelector('[data-operations-message]'),reload=host.querySelector('[data-operations-reload]');
 const activate=host.querySelector('[data-operations-open]');
 function close(){controller?.dispose();controller=null;owner=null;root.replaceChildren();reload.hidden=true;activate.hidden=false;}
 const permitted=()=>!disposed&&access()&&!!getActor()&&(!owner||owner===getActor());
 async function transport(action,body){
  if(!permitted()||!Object.hasOwn(maps[mode],action))throw Object.assign(Error('FORBIDDEN'),{status:403});
  const auth=await headers();
  if(!permitted())throw Object.assign(Error('FORBIDDEN'),{status:403});
  const response=await fetch(baseUrl+'/rest/v1/rpc/'+maps[mode][action],{method:'POST',headers:auth,body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Object.assign(Error('REQUEST_FAILED'),{status:response.status});
  const data=await response.json();
  if(!permitted())throw Object.assign(Error('FORBIDDEN'),{status:403});
  return data;
 }
 function open(){if(!permitted()){close();return;}if(controller)return;owner=getActor();activate.hidden=true;reload.hidden=false;controller=mountOperationalWorkspace({root,message,reload,mode,transport,access:permitted});}
 function check(){if(controller&&!permitted())close();}
 function onVisibility(){if(document.hidden)close();else check();}
 activate.addEventListener('click',open);document.addEventListener('visibilitychange',onVisibility);window.addEventListener('pagehide',close);window.addEventListener('storage',check);
 return {close,dispose(){disposed=true;close();activate.removeEventListener('click',open);document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('pagehide',close);window.removeEventListener('storage',check);}};
}
