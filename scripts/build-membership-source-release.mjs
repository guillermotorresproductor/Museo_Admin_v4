#!/usr/bin/env node
// Generates a local source certification package; never connects to a database.
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
const names=["legacy-finance-evidence","legacy-finance-attestation","legacy-ai-source"];
const parts=names.map(name=>{
 const raw=readFileSync(fileURLToPath(new URL("../docs/memberships/"+name+"-candidate.sql",import.meta.url)),"utf8");
 if((raw.match(/^begin;\r?$/gim)||[]).length!==1||(raw.match(/^commit;\r?$/gim)||[]).length!==1||/^\\/m.test(raw))throw Error("UNEXPECTED_TRANSACTION_SHAPE "+name);
 return "-- "+name+" sha256 "+createHash("sha256").update(raw).digest("hex")+"\n"+raw.replace(/^begin;\r?$/im,"").replace(/^commit;\r?$/im,"");
});
const preflight=`-- Source museum_id database only; not a production migration.
begin;
set local lock_timeout='5s';
set local statement_timeout='120s';
do $preflight$
begin
 if current_setting('instituva.certification_context',true) is distinct from 'local-memberships' then raise exception 'LOCAL_CERTIFICATION_ONLY';end if;
 if to_regnamespace('membership_workflow') is not null or to_regnamespace('membership_finance_private') is not null or to_regnamespace('membership_ai_private') is not null then raise exception 'WRONG_OR_EXISTING_WORKFLOW';end if;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='finance_movements' and column_name='museum_id') or exists(select 1 from information_schema.columns where table_schema='public' and table_name='finance_movements' and column_name='organization_id') then raise exception 'WRONG_DATABASE_ARCHITECTURE';end if;
end $preflight$;
`;
const postflight=`
do $verify$
begin
 if exists(select 1 from membership_finance_private.enrolled_museums) or exists(select 1 from membership_finance_private.receipt_attestations) then raise exception 'UNEXPECTED_ENROLLMENT_OR_DATA';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('membership_finance_private','membership_ai_private') and c.relkind in ('r','p') and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('service_role',c.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'PRIVATE_TABLE_ACL_OR_RLS';end if;
 if has_function_privilege('anon','public.membership_attest_finance_receipt(uuid,text,text,date,bigint,boolean)','execute') or not has_function_privilege('authenticated','public.membership_search_finance_movements(date,bigint,uuid)','execute') then raise exception 'RPC_ACL_MISMATCH';end if;
end $verify$;
commit;
`;
const target=process.argv[2];if(!target)throw Error("Explicit output path required");
writeFileSync(target,preflight+parts.join("\n")+postflight,{flag:"wx"});
console.log("Source package generated, 3 contracts; no database connection.");
