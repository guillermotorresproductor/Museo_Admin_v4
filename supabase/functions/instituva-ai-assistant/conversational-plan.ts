import {validAttendanceDay,nextAttendanceDay} from "./attendance-day.ts";

export type ConversationPlan={
  mode:"attendance"|"finance"|"collections"|"inventory"|"assets"|"schedules"|"notifications"|"product"|"payroll"|"staff";
  attendanceIntent:"hours"|"arrival"|"incidents"|"absence"|"overtime"|"general";
  employeeName:string|null;
  day:string|null;
  range:{start:string;endExclusive:string}|null;
  financeYear:number|null;
  purpose:"payroll_comparison"|"attendance"|null;
  period:{start:string;endExclusive:string}|null;
  previousPeriod:{start:string;endExclusive:string}|null;
  reasoning:boolean;
  // A rule, procedure or "how does it work" question. It does not by itself
  // authorize reading a person's, object's or transaction's records.
  institutional:boolean;
  // Both intents: explain the procedure, then investigate the named instance.
  procedure:boolean;
  // A museum-wide count, not one person's record.
  collective:boolean;
  // How many people are on payroll, not one employee's attendance or a comparison.
  payrollHeadcount:boolean;
};
const normalized=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
// Clearly external personal requests are never sent to the model or any data-read route.
// This conservative filter does not classify ambiguous questions or museum operations.
export const isClearlyExternalQuestion=(question:string):boolean=>{
 const q=normalized(question);
 if(/\b(instituva|museo|nomina|asistencia|finanzas|colecciones|inventario|horarios|emplead[oa]s?|ponche|sistema|modulo)\b/.test(q))return false;
 return /\b(?:restaurantes?|receta de cocina|preparar una cena|pronostico del tiempo|clima de hoy|horoscopo|signo zodiacal|resultado del partido|marcador de futbol|reservar hotel|vuelos baratos|mi automovil|mi carro|mi vehiculo|cambiar aceite del carro|contrato de arrendamiento de mi apartamento)\b/.test(q);
};
const isContextualFollowup=(q:string)=>{
 if(q.length>110)return false;
 return /^(?:[¿¡]\s*)?(?:y\b|entonces\b|tambien\b|en ese caso\b|de esos\b|de esas\b|los mismos\b|las mismas\b|cuantos hay\b|cuantas hay\b|que ocurre con eso\b|que paso con eso\b|encontraste alguna irregularidad\b|hay alguna irregularidad\b|que debo revisar\b|que significa eso\b|puedes explicar (?:eso|esa diferencia)\b|por que (?:ocurrio|paso eso)\b|que recomiendas\b)/.test(q);
};
// A cause, recommendation or resolution question continues the open
// investigation in whichever module it belongs to. It is not tied to one
// sentence or one employee. A cold question, with no investigation open,
// does not become a private lookup.
const isReasoningFollowup=(q:string,hasInvestigation:boolean)=>hasInvestigation && q.length<=280 &&
  /\b(?:recomend\w*|suger\w*|propon\w*|solucion\w*|resolv\w*|causas?|por que (?:paso|ocurrio|sucedio)|que debo hacer|que hago|que hacer|como (?:proceder|lo resuelvo|se resuelve|se corrige|corregirlo))\b/.test(q);
// A reply to the assistant's employee-name request is not a new subject.
// Reuse only the existing private domain label; authorization, museum and
// employee identity are always checked again at the server boundary.
const isEmployeeNameReply=(question:string)=>
 /^[\p{Lu}][\p{L}\p{M}.'-]{1,50}(?:\s+[\p{Lu}][\p{L}\p{M}.'-]{1,50}){0,2}$/u.test(question.trim());
const months=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const nameStops=new Set(["de","del","en","desde","hasta","durante","noviembre","octubre","septiembre","diciembre","enero","febrero","marzo","abril","mayo","junio","julio","agosto","trabajo","trabajado","trabajaron","trabajados","horas","dias","dia","cuantas","cuantos","el","la","los","las","a","y","este","mes","ano","mismo","periodo"]);
const localToday=(now:Date)=>{
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Puerto_Rico",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const p=(t:string)=>parts.find(v=>v.type===t)?.value||"";
 return validAttendanceDay(p("year")+"-"+p("month")+"-"+p("day"));
};
const investigationKeys=["employee_name","day","start_day","end_day","purpose","previous_start","previous_end"];
const boundedPeriod=(start:string,end:string)=>{
 const count=(Date.parse(end)-Date.parse(start))/86400000;
 return Number.isInteger(count)&&count>0&&count<=32;
};
const safeContext=(v:unknown):{mode:string;employee_name:string;start_day:string;end_day:string;day:string;year:number|null;purpose:"payroll_comparison"|"attendance"|null;previous_start:string;previous_end:string}|null=>{
 if(!v||typeof v!=="object"||Array.isArray(v))return null;
 const c=v as Record<string,unknown>;
 if(typeof c.mode!=="string" || !["attendance","finance","collections","inventory","assets","schedules","notifications","product","payroll","staff"].includes(c.mode))return null;
 if(!["attendance","payroll","finance"].includes(c.mode) && Object.keys(c).some(key=>key!=="mode"))return null;
 if(c.mode==="finance" && Object.keys(c).some(key=>!["mode","year"].includes(key)))return null;
 if(c.mode==="finance" && c.year!==undefined &&
    (!Number.isInteger(c.year)||(c.year as number)<2020||(c.year as number)>2100))
   return null;
 if((c.mode==="payroll" || c.mode==="attendance") && Object.keys(c).some(key=>["mode",...investigationKeys].includes(key)===false))return null;
 const purpose=c.purpose===undefined||c.purpose===""?null:c.purpose==="payroll_comparison"||c.purpose==="attendance"?c.purpose:null;
 if(c.purpose!==undefined && c.purpose!=="" && !purpose)return null;
 const name=typeof c.employee_name==="string" && c.employee_name.length<=120 && /^[\p{L}\p{M}.' -]*$/u.test(c.employee_name)?c.employee_name:"";
 const day=typeof c.day==="string"?c.day:"";
 const start=typeof c.start_day==="string"?c.start_day:"";
 const end=typeof c.end_day==="string"?c.end_day:"";
 const previousStart=typeof c.previous_start==="string"?c.previous_start:"";
 const previousEnd=typeof c.previous_end==="string"?c.previous_end:"";
 if(Boolean(start)!==Boolean(end) || Boolean(previousStart)!==Boolean(previousEnd))return null;
 try{
  if(day)validAttendanceDay(day);if(start)validAttendanceDay(start);if(end)validAttendanceDay(end);
  if(previousStart)validAttendanceDay(previousStart);if(previousEnd)validAttendanceDay(previousEnd);
 }
 catch{return null;}
 if((start&&!boundedPeriod(start,end))||(previousStart&&!boundedPeriod(previousStart,previousEnd)))return null;
 return {mode:c.mode,employee_name:name,start_day:start,end_day:end,day,purpose,
  previous_start:previousStart,previous_end:previousEnd,
  year:c.mode==="finance"&&typeof c.year==="number"?c.year:null};
};
const weekdays=["domingo","lunes","martes","miercoles","jueves","viernes","sabado"];
const weekdayDates=(name:string,start:string,endExclusive:string)=>{
 const target=weekdays.indexOf(name);
 const found:string[]=[];
 for(let time=Date.parse(start+"T00:00:00Z");time<Date.parse(endExclusive+"T00:00:00Z");time+=86400000){
  const current=new Date(time);
  if(current.getUTCDay()===target)found.push(current.toISOString().slice(0,10));
 }
 return found;
};
export function planNaturalQuery(question:string,input:Record<string,unknown>,now=new Date()):ConversationPlan {
 const text=normalized(question);
 const context=safeContext(input.conversation_context);
 const reasoningFollowup=isReasoningFollowup(text,Boolean(context && context.mode!=="product"));
 const explicit=typeof input.mode==="string"?input.mode:"auto";
 const modes=["attendance","finance","collections","inventory","assets","schedules","notifications","product","payroll","staff"];
 if(explicit!=="auto"&&!modes.includes(explicit))throw Error("INVALID_REQUEST");
 // An explicit correction drops the previous interpretation. Domain words that
 // only appear inside that denial are not a new selection.
 const rejectsPrior=/\b(?:no\s+(?:es|era|quise\s+decir|me\s+refiero|te\s+pedi|pregunte)|me\s+referia|corrijo|te\s+equivoc|mal\s+interpret|olvida\s+(?:eso|la\s+asistencia|el\s+empleado|esa\s+interpretacion))\b/.test(text);
 const subject=rejectsPrior?text
   .replace(/\bno\s+(?:es|era)\s+(?:eso|asistencia|la\s+asistencia|un\s+empleado|una\s+persona|nomina|la\s+nomina|finanzas|inventario|colecciones|horarios)\b/g," ")
   .replace(/\b(?:no\s+(?:quise\s+decir|me\s+refiero(?:\s+a)?|te\s+pedi|pregunte(?:\s+eso)?)|me\s+referia(?:\s+a)?|corrijo|te\s+equivoc\w*|mal\s+interpret\w*|olvida\s+(?:eso|la\s+asistencia|el\s+empleado|esa\s+interpretacion))\b/g," ")
   :text;
 const payrollPolicy=/\b(?:como se calcula|como funciona|reglas de|procedimiento de|politica de)\s+(?:la\s+)?nomina\b/.test(subject);
 const payrollCompare=/\bnomina\b/.test(subject) &&
   /\b(?:mayor|menor|mas|menos|diferencia|diferente|aumento|comparar|comparacion|esta semana|semana pasada)\b/.test(subject);
 const attendance=/\b(?:horas?\s+trabajad[ao]s?|trabaj[oó]|ponch\w*|asistencia|almuerzo|llegad\w*|llego tarde|llegaron tarde|tardanz\w*|jornad\w*|entrad\w*|salid\w*|turno trabajado|horas adicionales|sobretiempo|ausencia(?:s)?|ausente(?:s)?|falt[oó])\b/.test(subject) ||
   /\b(cuantas|cuantos)\s+(horas|dias)\b/.test(subject);
 const finance=/\b(presupuest\w*|ingresos|gastos|balance|finanzas|cuentas por pagar)\b/.test(subject);
 const collections=/\b(colecciones|piezas museograficas|obras de la coleccion)\b/.test(subject);
 const inventory=/\b(inventario|equipos|mobiliario|activos fisicos)\b/.test(subject);
 const schedules=/\b(horarios|turnos programados|solapamientos)\b/.test(subject);
 const notifications=/\b(notificaciones|avisos internos|mis alertas)\b/.test(subject);
 // Aggregate personnel totals only. Never infer access to individual employee records.
 const staffCount=/\b(?:empleados|empleadas|personal|plantilla)\b/.test(subject) &&
   /\b(?:cuantos|cuantas|cantidad|total|numero|activos|activas|inactivos|inactivas|registrados|registradas)\b/.test(subject);
 // A count of people is collective. It does not identify one employee.
 const namedPerson=/\b(?:de|del)\s+[\p{Lu}][\p{L}\p{M}.'-]{1,40}/u.test(question);
 const collective=/\b(?:cuantos|cuantas|cantidad|numero)\b/.test(subject) &&
   /\b(?:empleados|empleadas|personal|plantilla)\b/.test(subject) && !namedPerson;
 const payrollHeadcount=collective && /\bnomina\b/.test(subject) && !payrollCompare;
 const attendanceHeadcount=collective && !payrollHeadcount &&
   /\b(?:falt\w*|ausenc\w*|ausente\w*|ponch\w*|asistencia|jornad\w*|llegad\w*|tardanz\w*|trabaj\w*|almuerzo|entrada\w*|salida\w*)\b/.test(subject);
 // Questions about the general correction policy do not authorize a private
 // employee lookup. Date-specific requests retain the guarded attendance route.
 const policyQuestion=/\b(?:quien(?:es)?|por que|porque|permiso(?:s)?|autorizad\w*|regla(?:s)?|politica(?:s)?|procedimiento(?:s)?|puede(?:n)?|debe(?:n)?)\b/.test(text) &&
   /\b(?:corregir|correccion(?:es)?|editar|modificar)\b/.test(text) &&
   /\b(?:ponch\w*|asistencia|marcacion(?:es)?)\b/.test(text);
 // Possibility, procedure and operating questions are institutional in every
 // module. They are not a request to open one employee, object or transaction.
 const asksProcedure=/\b(?:como (?:funciona|se (?:hace|calcula|corrige|registra|concilia|publica|aprueba|libera|anula|edita|modifica|cierra|resuelve))|(?:es|seria) posible|se puede|puedo|posibilidad|que (?:ocurre|pasa|sucede) (?:si|cuando)|(?:cual|que) (?:es|son) (?:el|la|los|las) (?:procedimientos?|procesos?|criterios?|flujos?|reglamentos?|politicas?)|(?:procedimiento|reglamento|politica|criterio) para)\b/.test(text);
 const hasSpecificPeriod=/\b(?:hoy|ayer|anteayer|20\d{2}-\d{2}-\d{2}|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/.test(text);
 const today=localToday(now);
 let range:ConversationPlan["range"]=null;
 let day:string|null=null;
 const month=months.findIndex(m=>new RegExp("\\b"+m+"\\b").test(text) || (m==="noviembre" && text.split(/\s+/).includes("nov")));
 const explicitRange=text.match(/\b(?:del|desde el|entre el)\s+(\d{1,2})\s+(?:al|hasta el|y el)\s+(\d{1,2})\b/);
 const singleDay=text.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|nov)(?:\s+de\s+(20\d{2}))?\b/);
 if(month>=0 && explicitRange){
   const yearMatch=text.match(/\b(20\d{2})\b/);
   const year=yearMatch?Number(yearMatch[1]):Number(today.slice(0,4));
   const prefix=String(year)+"-"+String(month+1).padStart(2,"0")+"-";
   const max=new Date(Date.UTC(year,month+1,0)).getUTCDate();
   const first=Number(explicitRange[1]);
   const last=Number(explicitRange[2]);
   if(first<1||last>max||first>last)throw Error("INVALID_REQUEST");
   const start=validAttendanceDay(prefix+String(first).padStart(2,"0"));
   const requestedEnd=nextAttendanceDay(validAttendanceDay(prefix+String(last).padStart(2,"0")));
   const todayExclusive=nextAttendanceDay(today);
   if(start>=todayExclusive)throw Error("INVALID_REQUEST");
   range={start,endExclusive:requestedEnd>todayExclusive?todayExclusive:requestedEnd};
 }else if(singleDay){
   const token=singleDay[2]==="nov"?"noviembre":singleDay[2];
   const monthNumber=months.indexOf(token);
   const year=singleDay[3]?Number(singleDay[3]):Number(today.slice(0,4));
   const dayNumber=Number(singleDay[1]);
   const max=new Date(Date.UTC(year,monthNumber+1,0)).getUTCDate();
   if(monthNumber<0||dayNumber<1||dayNumber>max)throw Error("INVALID_REQUEST");
   day=validAttendanceDay(String(year)+"-"+String(monthNumber+1).padStart(2,"0")+"-"+String(dayNumber).padStart(2,"0"));
 }else if(month>=0){
   const yearMatch=text.match(/\b(20\d{2})\b/);
   const year=yearMatch?Number(yearMatch[1]):Number(today.slice(0,4));
   const prefix=String(year)+"-"+String(month+1).padStart(2,"0")+"-";
   const max=new Date(Date.UTC(year,month+1,0)).getUTCDate();
   const start=validAttendanceDay(prefix+"01");
   const requestedEnd=nextAttendanceDay(validAttendanceDay(prefix+String(max).padStart(2,"0")));
   const todayExclusive=nextAttendanceDay(today);
   if(start>=todayExclusive)throw Error("INVALID_REQUEST");
   range={start,endExclusive:requestedEnd>todayExclusive?todayExclusive:requestedEnd};
 }else if(!rejectsPrior && !payrollHeadcount && context && (context.mode==="attendance" || context.mode==="payroll") && context.start_day && context.end_day &&
     !/\b(hoy|ayer|fecha|dia\s+\d{1,2})\b/.test(text)){
   const start=validAttendanceDay(context.start_day);
   const end=validAttendanceDay(context.end_day);
   if(boundedPeriod(start,end))range={start,endExclusive:end};
 }
 const weekday=text.match(/\b(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/);
 const namedWeek=/\bsemana\s+pasada\b/.test(text)?"previous":/\besta\s+semana\b/.test(text)?"current":"";
 if(!day && weekday){
   let start="";
   let end="";
   if(namedWeek==="previous" && context?.previous_start && context.previous_end){
     start=context.previous_start;end=context.previous_end;
   }else if(!namedWeek && context?.start_day && context.end_day){
     start=context.start_day;end=context.end_day;
   }else if(namedWeek){
     const mondayOffset=(new Date(today+"T00:00:00Z").getUTCDay()+6)%7;
     const thisMonday=Date.parse(today+"T00:00:00Z")-mondayOffset*86400000;
     const startMs=namedWeek==="previous"?thisMonday-7*86400000:thisMonday;
     const endMs=namedWeek==="previous"?thisMonday:Date.parse(nextAttendanceDay(today)+"T00:00:00Z");
     start=new Date(startMs).toISOString().slice(0,10);
     end=new Date(endMs).toISOString().slice(0,10);
   }
   if(start&&end){
     const hits=weekdayDates(weekday[1],start,end);
     const past=hits.filter(item=>item<=today);
     if(hits.length>0 && past.length===0)throw Error("INVALID_REQUEST");
     if(past.length===1)day=past[0];
   }
 }
 if(!day){
   const specific=text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
   if(specific)day=validAttendanceDay(specific[1]);
   else if(/\bayer\b/.test(text))day=validAttendanceDay(new Date(Date.parse(today+"T00:00:00Z")-86400000).toISOString().slice(0,10));
   else if(/\bhoy\b/.test(text))day=today;
   else if(!rejectsPrior && !payrollHeadcount && context?.day && !range && !(weekday && namedWeek))day=validAttendanceDay(context.day);
 }
 if(day && day>today)throw Error("INVALID_REQUEST");
 if(day)range=null;
 const namesNewPeriod=Boolean(singleDay||weekday||namedWeek||month>=0||/\b(?:hoy|ayer|anteayer)\b/.test(text));
 if(reasoningFollowup && context?.day && !namesNewPeriod){
   day=validAttendanceDay(context.day);
   range=null;
 }
 const weekdayNamed=Boolean(weekday);
 // A concrete case names an instance: a day, a week, or this record.
 // A bare person inside a rule question is not an investigation.
 const specificRecord=/\b(?:este|esta|ese|esa)\s+(?:empleado|empleada|ponche|jornada|factura|cheque|pieza|obra|equipo|transaccion|asignacion|turno|caso|registro|pago|marcacion)\b/.test(text);
 const concreteCase=hasSpecificPeriod||weekdayNamed||Boolean(namedWeek)||specificRecord;
 const institutional=policyQuestion||payrollPolicy||asksProcedure;
 const generalProcedure=institutional&&!concreteCase&&!reasoningFollowup;
 const incidentFollowup=/\b(?:incidencia|incidente|irregularidad(?:es)?|anomalia(?:s)?)\b/.test(text);
 const asksForDayRecords=/\b(?:registros?|marcaciones?)\b/.test(text) && (Boolean(day)||weekdayNamed) && !finance && !collections && !inventory;
 const continuesPrivate=Boolean(!rejectsPrior && context && (context.mode==="attendance" || context.mode==="payroll"));
 const datedIncident=incidentFollowup && (weekdayNamed || Boolean(day) || hasSpecificPeriod);
 let mode:ConversationPlan["mode"]=explicit==="auto"?
   (generalProcedure?"product":payrollHeadcount?"staff":payrollCompare?"payroll":attendanceHeadcount||(attendance && !collective)||asksForDayRecords||datedIncident||(continuesPrivate && !reasoningFollowup && (incidentFollowup || (weekdayNamed && !finance && !collections && !inventory && !staffCount && !collective)))?"attendance":finance?"finance":collections&&inventory?"assets":collections?"collections":inventory?"inventory":schedules?"schedules":notifications?"notifications":staffCount?"staff":!rejectsPrior && context && (isContextualFollowup(text) || reasoningFollowup || (["attendance","payroll"].includes(context.mode) && isEmployeeNameReply(question)))?context.mode as ConversationPlan["mode"]:"product")
   :explicit as ConversationPlan["mode"];
 if(/\b(cuanto representa|cuanto cobrar|pago de nomina|salario|tarifa por hora)\b/.test(text) && explicit==="auto" && !payrollCompare)
   mode="product"; // No wage or payroll transaction inference from attendance.
 const attendanceIntent:ConversationPlan["attendanceIntent"]=
   /\b(?:horas?\s+(?:extra|extras|adicionales)|tiempo\s+extra|sobretiempo)/.test(text)?"overtime":
   /\b(?:falt[oó]|faltas?\s+al\s+trabajo|ausencia(?:s)?|ausente(?:s)?|no\s+asistio)/.test(text)?"absence":
   /\b(?:irregularidad(?:es)?|incidencia(?:s)?|anomalia(?:s)?|problema(?:s)?|faltantes?|sin\s+almuerzo|sin\s+ponch)/.test(text)?"incidents":
   /\b(?:tarde|tardanza(?:s)?|llegad[ao]\s+tarde|entrada(?:s)?\s+posterior(?:es)?)/.test(text)?"arrival":
   /\b(?:horas?|tiempo\s+trabajad[ao]|jornada(?:s)?\s+trabajad[ao]s?)/.test(text)?"hours":"general";
 const candidate=question.match(/\b(?:de|del|trabajo|trabaj[oó]|lleg[oó]|ponch[oó]|marc[oó])\s+([\p{Lu}][\p{L}\p{M}.'-]{1,40})(?:\s+([\p{Lu}][\p{L}\p{M}.'-]{1,40}))?/u);
 let employeeName=candidate?(candidate[1]+(candidate[2]?" "+candidate[2]:"")):null;
 if(employeeName && employeeName.split(" ").some(x=>nameStops.has(normalized(x))))employeeName=null;
 if(!employeeName && !rejectsPrior && /^[\p{L}\p{M}.' -]{2,120}$/u.test(question.trim()) && question.trim().split(/\s+/).length<=3) employeeName=question.trim();
 if(typeof input.employee_name==="string"&&input.employee_name.trim())employeeName=input.employee_name.trim().slice(0,120);
 if(!employeeName && !rejectsPrior && !payrollHeadcount && !collective && (mode==="attendance" || mode==="payroll") && (context?.mode==="attendance" || context?.mode==="payroll"))employeeName=context.employee_name||null;
 const carriedPayroll=mode!=="staff" && (context?.purpose==="payroll_comparison" || context?.mode==="payroll");
 const purpose:ConversationPlan["purpose"]=mode==="product"?null:mode==="payroll"||carriedPayroll?"payroll_comparison":mode==="attendance"?"attendance":null;
 const period=purpose==="payroll_comparison"&&context?.start_day&&context.end_day?{start:context.start_day,endExclusive:context.end_day}:null;
 const previousPeriod=purpose==="payroll_comparison"&&context?.previous_start&&context.previous_end?{start:context.previous_start,endExclusive:context.previous_end}:null;
 const procedure=institutional&&concreteCase&&!reasoningFollowup&&mode!=="product";
 return {mode,employeeName,day,range,attendanceIntent,financeYear:mode==="finance"?(context?.year??null):null,purpose,period,previousPeriod,reasoning:mode!=="product"&&reasoningFollowup,institutional,procedure,collective:collective||attendanceHeadcount,payrollHeadcount};
}
