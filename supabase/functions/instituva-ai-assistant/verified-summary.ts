// Direct, evidence-first replies for narrow aggregate questions.
// Only read-only, pre-authorized, museum-scoped snapshots reach this function.
// No SQL, credentials, service-role access or free-form source text here.
export type VerifiedSummary = {answer:string}|null;

const normalize=(value:string)=>value.normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const safeCount=(value:unknown):number=>{
  if(!Number.isSafeInteger(value)||(value as number)<0)throw Error("UPSTREAM_FAILURE");
  return value as number;
};
const safeMoney=(value:unknown):number=>{
  if(typeof value!=="number"||!Number.isFinite(value)||
     !Number.isSafeInteger(Math.round(value*100))||Math.abs(value)>1e11)
    throw Error("UPSTREAM_FAILURE");
  return value;
};
const money=(value:number)=>"$"+new Intl.NumberFormat("en-US",{
  minimumFractionDigits:2,maximumFractionDigits:2
}).format(value);
const isIncident=(q:string)=>/\b(?:por que|porque|causa|incidencia|error|fallo|duplicad\w*|irregularidad\w*|anomalia\w*|sospech\w*|problema|inconsisten\w*|investig\w*|verificar|revisar|solucion|corregir|comparar|desglose|categoria\w*|por mes|por departamento|por empleado)\b/.test(q);

export function verifiedAggregateAnswer(mode:string,question:string,
  snapshot:Record<string,unknown>):VerifiedSummary{
  const q=normalize(question);
  if(q.length>1000||isIncident(q))return null;
  if(mode==="finance" && /\b(?:ingresos?|gastos?|presupuest\w*|balance|saldo|cuanto\w*|cuantas?|cuantos?|total(?:es)?|resumen|queda|quedo|resultado|diferencia)\b/.test(q)){
    const year=safeCount(snapshot.year);
    const rows=safeCount(snapshot.record_count);
    const income=safeMoney(snapshot.income);
    const expense=safeMoney(snapshot.expense);
    const balance=safeMoney(snapshot.balance);
    if(year<2020||year>2100||Math.abs((income-expense)-balance)>0.011)
      throw Error("UPSTREAM_FAILURE");
    // A conversational follow-up asking for record coverage needs only the
    // verified count. Do not repeat the whole budget or infer paid transactions.
    if(/\\b(?:cuantos|cuantas|cantidad|numero|total)\\b/.test(q) &&
       /\\b(?:registros|celdas|renglones|filas)\\b/.test(q))
      return {answer:`${rows} registros presupuestarios de ${year} respaldan el cálculo. Fuente: Finanzas (finance_records y finance_budget_lines), consulta filtrada por museo. No equivalen a pagos ni cobros realizados.`};
    // Use EXACT verified aggregates, not LLM-generated arithmetic or counts.
    return {answer:`Presupuesto ${year}: ingresos ${money(income)}, gastos ${money(expense)} y balance ${money(balance)}. Fuente: Finanzas (finance_records y finance_budget_lines); ${rows} registros presupuestarios consultados. Esto no equivale a pagos o cobros realizados.`};
  }
  if(mode==="inventory" && /\b(?:cuantos?|cuantas?|cantidad|total|articulos?|registros?|unidades|equipos|inventario|hay)\b/.test(q)){
    const records=safeCount(snapshot.record_count);
    const units=safeCount(snapshot.quantity_total);
    const archived=safeCount(snapshot.archived_records);
    if(archived>records)throw Error("UPSTREAM_FAILURE");
    return {answer:`Inventario del museo: ${records} artículos registrados (${units} unidades en total); ${archived} registros archivados. Fuente: inventory_items, filtrado por museo. Es un conteo administrativo, no una inspección física.`};
  }
  if(mode==="collections" && /\b(?:cuantos?|cuantas?|cantidad|total|piezas?|obras|colecciones|hay|registros?)\b/.test(q)){
    const items=safeCount(snapshot.item_count);
    const photos=safeCount(snapshot.photo_count);
    const history=safeCount(snapshot.history_count);
    return {answer:`Colecciones del museo: ${items} piezas registradas, ${photos} fotografías vinculadas y ${history} entradas de historial. Fuente: collection_items, collection_photos y collection_history, filtradas por museo.`};
  }
  return null;
}
