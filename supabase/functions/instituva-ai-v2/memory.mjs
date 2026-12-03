// Encrypted conversation capsule: stateless, short-lived, user+museum+role-bound.
// No conversation content is persisted by the chat server or in a repository.
const utf=new TextEncoder();
const decoder=new TextDecoder();
const encode=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const decode=s=>{
  if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error("INVALID_MEMORY");
  return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
};
async function keyFromBase64(secret){
  if(!secret)throw Error("MEMORY_NOT_CONFIGURED");
  const bytes=decode(secret);
  if(bytes.length!==32)throw Error("MEMORY_NOT_CONFIGURED");
  return crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["encrypt","decrypt"]);
}
export async function readMemory(token,secret,actor,now=Date.now()){
  if(!token||typeof token!=="string"||token.length>14000||!secret)return [];
  try {
    const all=decode(token);
    if(all.length<29)return [];
    const iv=all.slice(0,12),cipher=all.slice(12);
    const data=await crypto.subtle.decrypt({name:"AES-GCM",iv},await keyFromBase64(secret),cipher);
    const doc=JSON.parse(decoder.decode(data));
    if(doc.user!==actor.userId||doc.museum!==actor.museumId||doc.role!==actor.role||
       !Number.isInteger(doc.exp)||now>=doc.exp||now<doc.exp-86400000||
       !Array.isArray(doc.turns))return [];
    return doc.turns.filter(t=>typeof t.q==="string"&&typeof t.a==="string")
      .slice(-4).map(t=>({q:t.q.slice(0,700),a:t.a.slice(0,850)}));
  }catch{return [];}
}
export async function sealMemory(turns,secret,actor,now=Date.now()){
  if(!secret)return null;
  const document={user:actor.userId,museum:actor.museumId,role:actor.role,
    exp:now+86400000,turns:turns.slice(-4).map(t=>({q:t.q.slice(0,700),a:t.a.slice(0,850)}))};
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=new Uint8Array(await crypto.subtle.encrypt(
    {name:"AES-GCM",iv},await keyFromBase64(secret),utf.encode(JSON.stringify(document))));
  return encode(Uint8Array.from([...iv,...cipher]));
}
