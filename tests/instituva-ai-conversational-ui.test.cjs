"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("asistente-ia.html","utf8");
const js=fs.readFileSync("js/instituva-ai.js","utf8");
test("chat has one visible composer, no department or date selectors",()=>{
 assert.match(html,/<input type="hidden" name="mode" value="auto">/);
 assert.doesNotMatch(html,/Tipo de consulta<\/label>|<select id="ai-mode"/);
 assert.match(html,/data-ai-new-chat/);
 assert.match(html,/name="employee_name"[^>]*>/);
 assert.match(html,/data-ai-private hidden style="display:none"/);
 assert.match(html,/data-ai-finance hidden style="display:none"/);
 assert.match(html,/data-ai-schedules hidden style="display:none"/);
 assert.match(html,/Escribe tu mensaje/);
});
test("messages use only bounded, server-validated context, never replay raw history",()=>{
 assert.match(js,/request\.conversation_context=conversationContext/);
 assert.match(js,/conversationContext=validatedContext\(body\.conversation_context\)/);
 assert.match(js,/conversationContext=validatedContext\(stored\.conversationContext\)/);
 assert.match(js,/stored\.user!==mountedUserId/);
 assert.match(js,/stored\.museum!==verifiedMuseum/);
 assert.match(js,/stored\.grants!==mountedGrants/);
 assert.match(js,/mode\.value="auto"/);
 assert.match(js,/queryMode!=="auto" && body\.mode!==queryMode/);
 assert.doesNotMatch(js,/request\.history\s*=|request\.messages\s*=/);
});
test("selected name ambiguity and backend authorizations are retained",()=>{
 assert.match(js,/request\.employee_id=selectedId/);
 assert.match(js,/body\.diagnostic_contract!=="read_only_v1"/);
 assert.match(js,/body\.read_only!==true \|\| body\.actions_executed!==false/);
 assert.match(html,/js\/instituva-ai\.js\?v=20261203-qa-only-1/);
});


test("step-by-step guidance is conversational, never a permanent toolbar",()=>{
 assert.doesNotMatch(html,/data-ai-guide|Comenzar guía|¿Quieres que te guíe paso a paso\?/);
 assert.doesNotMatch(js,/data-ai-guide|guideSteps|guidePanel|showGuideStep|resetGuide/);
 assert.match(html,/data-ai-history/);
 assert.match(html,/data-ai-answer/);
 assert.match(html,/data-ai-new-chat/);
 assert.match(html,/ai-chat-composer/);
});
test("modernized chat presentation stays within assistant-specific selectors",()=>{
 assert.match(html,/ai-title-accent/);
 assert.match(html,/ai-status-dot/);
 assert.match(html,/ai-visually-hidden/);
 assert.doesNotMatch(html,/data-ai-sources-details|data-ai-evidence|data-ai-sources|Fuentes documentales consultadas/);
 assert.match(html,/aria-label="Enviar mensaje"/);
 assert.match(html,/20261203-qa-only-1/);
 assert.match(html,/>Enviar <span aria-hidden="true">↑<\/span>/);
 assert.match(html,/ai-chat-composer-actions \.submit-button \{[\s\S]*?background:#0096FF/);
 assert.match(html,/ai-chat-composer-actions \.submit-button:hover \{[^}]*background:#007EE6/);
 assert.match(html,/ai-chat-composer-actions \.submit-button:active \{[^}]*background:#006FD0/);
 assert.match(html,/ai-chat-composer-actions \.submit-button:disabled[\s\S]*?background:#8CCBFF/);
 assert.match(html,/height:28px; min-height:28px; max-height:28px/);
 assert.match(html,/padding:0 12px/);
 assert.match(html,/font-size:13px; font-weight:500/);
 assert.match(html,/border-radius:6px/);
 assert.match(html,/width:fit-content; min-width:0/);
 assert.match(html,/submit-button:focus-visible/);
 assert.match(html,/@media \(pointer:coarse\)/);
 assert.doesNotMatch(html,/min-width:100px|#185b46|#104732/);
});

test("diagnostic history has conversational presentation without changing source contract",()=>{
 assert.match(js,/const historyAnswer=\(raw\)=>/);
 assert.match(js,/role==="assistant"\?historyAnswer\(message\)/);
 assert.match(js,/headings\.every\(\(heading,index\)=>chunks\[index\+1\]\.startsWith\(heading\+"\\n"\)\)/);
 assert.match(js,/labels=\["","Posibles causas","Qué comprobar","Qué puedes hacer","Lo que falta confirmar"\]/);
 assert.match(js,/appendMessage\("assistant",stripVisibleProvenance\(answer\.textContent\)\)/);
});

test("Markdown bold is rendered as safe DOM text and strong only",()=>{
 const vm=require("node:vm");
 const match=js.match(/const renderInlineBold=\(target,raw\)=>\{[\s\S]*?\n  \};/);
 assert.ok(match,"renderer exists");
 const node=(kind,text="")=>({
  kind,textContent:text,children:[],
  replaceChildren(){this.children=[];},
  appendChild(child){this.children.push(child);}
 });
 const document={
  createTextNode:text=>node("text",String(text)),
  createElement:tag=>{assert.equal(tag,"strong");return node("strong");}
 };
 const expression=match[0].replace(/^const renderInlineBold=/,"").replace(/;$/,"");
 const render=vm.runInNewContext("("+expression+")",{document});
 const target=node("root");
 render(target,'Registraron **5 empleados**. <img src=x onerror="bad()">');
 assert.equal(target.children.filter(c=>c.kind==="strong").length,1);
 assert.equal(target.children.map(c=>c.textContent).join(""),'Registraron 5 empleados. <img src=x onerror="bad()">');
 assert.equal(target.children[1].textContent,"5 empleados");
 render(target,"Marcador ** incompleto");
 assert.equal(target.children[0].textContent,"Marcador ** incompleto");
 render(target,"**0 trabajadores**");
 assert.equal(target.children[1].textContent,"0 trabajadores");
 assert.doesNotMatch(js,/\.innerHTML\s*=/);
});

test("all assistant layouts show questions and answers only, not provenance or evidence",()=>{
 assert.doesNotMatch(html,/(?:data-ai-evidence|data-ai-sources(?:-details)?|Fuentes documentales consultadas)/);
 assert.doesNotMatch(js,/(?:sourceDetails|appendSource|evidence\.textContent|sources\.replaceChildren)/);
 assert.match(js,/body\.read_only!==true \|\| body\.actions_executed!==false/);
 assert.match(js,/!Array\.isArray\(body\.sources\)/); // Keep backend integrity validation.
 assert.match(js,/const currentResult=result\.hidden\?null:\{\s*answer:stripVisibleProvenance/);
 assert.match(js,/version:2,user:mountedUserId/);
 assert.match(js,/!\[1,2\]\.includes\(stored\.version\)/); // Restore source-era chats safely.
 assert.match(js,/appendMessage\("assistant",stripVisibleProvenance\(answer\.textContent\)\)/);
 assert.match(js,/status\.textContent="Preparando respuesta\.\.\."/);
});
test("historical source blocks are removed while answers remain intact",()=>{
 const vm=require("node:vm");
 const match=js.match(/const stripVisibleProvenance=\(raw\)=>[\s\S]*?\.trim\(\);/);
 assert.ok(match,"source-free response formatter exists");
 const source=match[0].replace(/^const stripVisibleProvenance=/,"").replace(/;$/,"");
 const cleaner=vm.runInNewContext("("+source+")");
 assert.equal(cleaner("Hay 3 piezas.\n\nFuentes consultadas:\nsupabase:collection_items\ngithub:foo"),"Hay 3 piezas.");
 assert.equal(cleaner("Arian entró a las 8:17 a. m.\n\nFuente: asistencia de Arian; fecha 2026-12-03."),"Arian entró a las 8:17 a. m.");
 assert.equal(cleaner("El museo ofrece experiencias culturales. Fuente: https://guaynabocity.gov.pr/pronto-museo-musica/"),"El museo ofrece experiencias culturales.");
 assert.equal(cleaner("La respuesta tiene **5 turnos**."),"La respuesta tiene **5 turnos**.");
});
