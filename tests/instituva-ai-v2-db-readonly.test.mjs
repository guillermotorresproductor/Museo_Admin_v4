import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createRpcReader} from "../supabase/functions/instituva-ai-v2/reader.mjs";

const actor={userId:"22222222-2222-4222-8222-222222222222",
  museumId:"11111111-1111-4111-8111-111111111111",role:"director_ejecutivo"};

test("SQL role has only column-level SELECT and owns the authenticated RPC",()=>{
 const sql=fs.readFileSync("supabase/migrations/20261203_instituva_ai_v2_db_readonly_role.sql","utf8");
 const fn=fs.readFileSync("supabase/functions/instituva-ai-v2/index.ts","utf8");
 assert.match(sql,/CREATE ROLE instituva_ai_reader NOLOGIN NOINHERIT/);
 assert.match(sql,/NOBYPASSRLS/);
 assert.match(sql,/FOR SELECT TO instituva_ai_reader USING \(museum_id=public\.current_user_museum_id\(\)\)/);
 assert.match(sql,/ALTER FUNCTION public\.instituva_ai_read\(jsonb\) OWNER TO instituva_ai_reader/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.instituva_ai_read\(jsonb\) FROM PUBLIC,anon,authenticated,service_role/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.instituva_ai_read\(jsonb\) TO authenticated/);
 assert.doesNotMatch(fn,/SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|serverClient/);
 assert.match(fn,/createRpcReader\(client,actor\)/);
});

test("reader exposes only SELECT/count and tenant-scoped RPC without write methods",async()=>{
 const calls=[];
 const client={rpc:async(name,args)=>{
   calls.push({name,args});
   const operation=args.p_request.operation;
   return {data:operation==="count"?{count:7}:{rows:[{
     id:"aaa",museum_id:actor.museumId,status:"scheduled"}]},error:null};
 }};
 const reader=createRpcReader(client,actor);
 assert.equal(typeof reader.from("employee_shifts").insert,"undefined");
 assert.equal(typeof reader.from("employee_shifts").update,"undefined");
 assert.equal(typeof reader.from("employee_shifts").delete,"undefined");
 const selected=await reader.from("employee_shifts").select("id,museum_id,status")
   .eq("museum_id",actor.museumId).eq("status","scheduled").order("id").range(0,9);
 assert.equal(selected.data.length,1);
 assert.equal(calls[0].name,"instituva_ai_read");
 assert.deepEqual(calls[0].args.p_request.filters,[{column:"status",operator:"eq",value:"scheduled"}]);
 const counted=await reader.from("employee_shifts").select("id",{count:"exact",head:true})
   .eq("museum_id",actor.museumId);
 assert.equal(counted.count,7);
 await assert.rejects(reader.from("employee_shifts").select("id")
   .eq("museum_id","00000000-0000-0000-0000-000000000000").range(0,3),/FORBIDDEN/);
});

test("database reader accepts modern PostgREST JWT claims without relaxing permissions",()=>{
 const sql=fs.readFileSync("supabase/migrations/20261203_instituva_ai_v2_db_readonly_role.sql","utf8");
 assert.match(sql,/current_setting\('request\.jwt\.claims',true\)/);
 assert.match(sql,/current_setting\('request\.jwt\.claim\.sub',true\)/);
 assert.match(sql,/SECURITY DEFINER/);
 assert.match(sql,/IF v_actor IS NULL/);
 assert.doesNotMatch(sql,/GRANT (?:INSERT|UPDATE|DELETE)/);
});

test("protected list reader allows only its internal museum_id field in addition to approved columns",()=>{
 const sql=fs.readFileSync("supabase/migrations/20261203_instituva_ai_reader_internal_tenant_field.sql","utf8");
 const reader=fs.readFileSync("supabase/functions/instituva-ai-v2/gateway.mjs","utf8");
 assert.match(sql,/jsonb_array_length\(v_fields\) NOT BETWEEN 1 AND 9/);
 assert.match(sql,/IF v_field<>'museum_id' AND NOT \(v_field=ANY\(v_resource.allowed_columns\)\)/);
 assert.match(sql,/SECURITY DEFINER/);
 assert.match(sql,/v_museum IS DISTINCT FROM public.current_user_museum_id\(\)/);
 assert.match(sql,/v_resource\.allowed_columns/);
 assert.doesNotMatch(sql,/GRANT (?:INSERT|UPDATE|DELETE)/);
 assert.match(reader,/const columns=\[\.\.\.new Set\(\[\.\.\.q\.fields,/);
 assert.match(reader,/"museum_id"\]\)\]/);
});

test("shared chat SQL access retains tenant, account, column and notification isolation",()=>{
 const sql=fs.readFileSync("supabase/migrations/202612060001_instituva_ai_chat_read_access.sql","utf8");
 const guards=sql.match(/v_museum IS DISTINCT FROM public.current_user_museum_id\(\)/g);
 assert.equal(guards?.length,2);
 assert.match(sql,/v_museum NOT IN/);
 assert.match(sql,/p.status IN \('activo','active'\) AND e.status='activo'/);
 assert.match(sql,/'gerente_administrativo','gerente_museografica'/);
 assert.match(sql,/v_resource\.allowed_columns/);
 assert.match(sql,/recipient_user_id=%L/);
 assert.doesNotMatch(sql,/has_permission|module_profile_allows|GRANT (?:INSERT|UPDATE|DELETE)/);
});

test("manager reads approved museum finance records through the protected RPC",async()=>{
 const manager={...actor,role:"gerente_museografica"};
 const requests=[];
 const client={rpc:async(name,args)=>{
  requests.push({name,table:args.p_request.table});
  return {data:{rows:[{id:"test-check",amount:7,museum_id:manager.museumId}]},error:null};
 }};
 const {readRecords}=await import("../supabase/functions/instituva-ai-v2/gateway.mjs");
 const result=await readRecords({queries:[{
  table:"finance_checks",operation:"list",fields:["amount"],limit:1
 }]},manager,client,createRpcReader(client,manager));
 assert.deepEqual(result.results[0].rows,[{amount:7}]);
 assert.deepEqual(requests,[{name:"instituva_ai_read",table:"finance_checks"}]);
});
