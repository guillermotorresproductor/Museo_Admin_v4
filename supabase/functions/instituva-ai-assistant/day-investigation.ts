// Relates already authorized Attendance, Schedule and official payroll-day
// evidence. It does not calculate pay, read a database or name a cause that
// the records do not prove.
const money=(amount:number)=>new Intl.NumberFormat("es-PR",{style:"currency",currency:"USD"}).format(amount);
const clock=(value:string|null)=>value?new Date(value).toLocaleTimeString("es-PR",{timeZone:"America/Puerto_Rico",hour:"numeric",minute:"2-digit"}):"";

export type DayInvestigation={
  employeeName:string;
  day:string;
  shifts:{status:string;start:string|null;end:string|null}[];
  punchCount:number;
  supersededCount:number;
  activeAlerts:number;
  rejectedAttempts:number;
  scheduledRecords:number;
  dayOffRecords:number;
  dayOffWithPunches:boolean;
  payroll:{state:string;amount:number;workedMinutes:number;approvedMinutes:number}|null;
  payrollAvailability:"read"|"no_permission"|"no_line"|"unavailable";
  focus?:"investigation"|"reasoning";
};

export function explainDayInvestigation(input:DayInvestigation){
  if(!/^[\p{L}\p{M}.' -]{2,120}$/u.test(input.employeeName))throw Error("INVALID_REQUEST");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.day))throw Error("INVALID_REQUEST");
  const schedule=input.shifts.length===0
    ? "No hay un horario registrado ese día."
    : input.shifts.map(shift=>{
      if(shift.status==="day_off")return "El horario figura como día libre.";
      const span=shift.start&&shift.end?" de "+clock(shift.start)+" a "+clock(shift.end):"";
      return "Hay un horario en estado "+shift.status+span+".";
    }).join(" ");
  const punches=input.punchCount===0
    ? "No hay marcaciones vigentes."
    : "Hay "+input.punchCount+" marcación"+(input.punchCount===1?"":"es")+" vigente"+(input.punchCount===1?"":"s")+"."+
      (input.supersededCount?" "+input.supersededCount+" marcación sustituida no cuenta como vigente.":"");
  const payroll=input.payrollAvailability==="read"&&input.payroll
    ? "El cálculo oficial de ese día está "+input.payroll.state+" y registra "+money(input.payroll.amount)+
      " por "+(input.payroll.workedMinutes/60).toFixed(2)+" h computadas"+(input.payroll.approvedMinutes?" y "+input.payroll.approvedMinutes+" min adicionales aprobados":"")+"."
    : input.payrollAvailability==="no_permission"
      ? "No consulté el impacto en nómina porque esta cuenta no tiene el permiso de compensación existente."
      : input.payrollAvailability==="no_line"
        ? "El cálculo oficial consultado no trae una línea para ese día. Eso no acredita ausencia ni un pago."
        : "El cálculo oficial de nómina no estuvo disponible para ese día.";
  const hypotheses:string[]=[];
  if(input.dayOffWithPunches)hypotheses.push("La coincidencia de un día libre con marcaciones no demuestra un incumplimiento; puede corresponder a un turno de otra fecha o a una corrección.");
  if(input.payroll?.state==="PENDIENTE DE CORRECCIÓN")hypotheses.push("El estado pendiente muestra que el cálculo no está cerrado. No demuestra la causa.");
  if(input.rejectedAttempts>0)hypotheses.push("Hay intentos de marcación rechazados. El rechazo no explica por sí solo qué lo provocó.");
  if(input.punchCount>0&&input.scheduledRecords===0&&input.dayOffRecords===0)hypotheses.push("Las marcaciones no tienen un horario comparable. Eso no prueba la causa.");
  const steps=[
    "Cotejar las marcaciones de ese día con el horario publicado.",
    input.payroll?"Revisar el estado "+input.payroll.state+" en el cálculo oficial antes de atribuir un impacto de pago.":"Si corresponde, repetir la consulta con el permiso de compensación existente para ver el importe oficial.",
    "Cualquier corrección o aprobación de pago corresponde a una persona autorizada. Esta consulta no modifica registros."
  ];
  const observed=[schedule,punches,payroll,
    input.activeAlerts?"Alertas activas ese día: "+input.activeAlerts+". Una alerta no demuestra por sí sola la causa.":""];
  const cause=hypotheses.length?"Hipótesis, no comprobadas: "+hypotheses.join(" "):"No hay una causa comprobada más allá de lo que los registros muestran.";
  const resolution="Para resolverlo: "+steps.join(" ");
  const answer=(input.focus==="reasoning"
    ? [input.employeeName+", el "+input.day+".",resolution,observed,cause]
    : [input.employeeName+", el "+input.day+".",observed,cause,resolution]
  ).flat().filter(Boolean).join(" ");
  return {answer,observed:{day:input.day,punch_count:input.punchCount,scheduled_records:input.scheduledRecords,
    day_off_records:input.dayOffRecords,payroll:input.payroll,payroll_availability:input.payrollAvailability},
    hypotheses,next_steps:steps};
}
