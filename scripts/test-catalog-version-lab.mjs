// Append to exact existing migration rehearsal. No hosted database or secrets.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const c=JSON.parse(read('docs/architecture/commercial-catalog-candidate.json'));
assert.equal(c.version,'2026-12-12.candidate.1');
assert.equal(c.offerings.length,17);assert.equal(new Set(c.offerings.map(o=>o.code)).size,17);
assert.deepEqual(c.plans.map(p=>p.moduleCodes.length),[10,17,17]);
assert(c.plans.every(p=>p.moduleCodes.includes('instituva_ai')));
const q=x=>"'"+x.replaceAll("'","''")+"'";
const seed=c.plans.flatMap(p=>p.moduleCodes.map(m=>"("+[c.version,p.code,m].map(q).join(",")+")")).join(",\n");
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const check=(expr,label)=>"SELECT catalog_lab.assert_true(("+expr+"),"+q(label)+");";
const tests=[
check("public.subscription_module_decision('"+A+"','memberships') IS NULL","01 old active membership entitlement preserved"),
check("public.subscription_module_decision('"+B+"','rentals') IS NULL","02 inherited access unchanged"),
check("catalog_lab.module_decision('"+A+"','memberships') IS NULL","03 unbound contract retains exact operational decision"),
check("catalog_lab.module_decision('"+A+"','ticket_reconciliation') IS NOT NULL","04 new module not automatically granted"),
check("NOT catalog_lab.release_ready("+q(c.version)+")","05 candidate blocked without evidence"),
"UPDATE catalog_lab.capability_evidence SET verified=true WHERE module_code<>'ticket_reconciliation';",
check("NOT catalog_lab.release_ready("+q(c.version)+")","06 one missing capability blocks release"),
// Simulate a bad binding; never permit candidate state to grant access.
"UPDATE public.museum_subscriptions SET plan_code='esencial' WHERE museum_id='"+A+"';",
"INSERT INTO catalog_lab.contract_release VALUES ('"+A+"',"+q(c.version)+",'esencial',now());",
check("catalog_lab.module_decision('"+A+"','collections') IS NOT NULL","07 unapproved release denies access even with binding"),
check("catalog_lab.module_decision('"+B+"','rentals') IS NULL","08 other museum remains unchanged"),
"UPDATE catalog_lab.capability_evidence SET verified=true;",
check("catalog_lab.release_ready("+q(c.version)+")","09 synthetic evidence complete enables review gate"),
// The following tests simulate approval only; not an approval mechanism.
"UPDATE catalog_lab.releases SET state='approved' WHERE version="+q(c.version)+";",
check("catalog_lab.module_decision('"+A+"','digital_clock') IS NULL","10 approved new contract has verified new offering"),
check("catalog_lab.module_decision('"+A+"','memberships') IS NOT NULL","11 approved new Essential excludes membership"),
check("public.subscription_module_decision('"+A+"','memberships') IS NULL","12 original production decision remains unchanged in parallel"),
check("catalog_lab.module_decision('"+A+"','ticket_reconciliation') IS NOT NULL","13 Essential cannot access ticket reconciliation"),
"UPDATE catalog_lab.capability_evidence SET verified=false WHERE module_code='digital_clock';",
check("catalog_lab.module_decision('"+A+"','digital_clock') IS NOT NULL","14 missing capability evidence fails closed"),
"UPDATE catalog_lab.releases SET state='retired' WHERE version="+q(c.version)+";",
check("catalog_lab.module_decision('"+A+"','collections') IS NULL","15 retired release preserves existing bound rights"),
check("NOT catalog_lab.release_ready("+q(c.version)+")","16 retired release not available for new review"),
"UPDATE public.museum_subscriptions SET plan_code='profesional' WHERE museum_id='"+A+"';",
check("catalog_lab.module_decision('"+A+"','collections') IS NOT NULL","17 plan binding mismatch fails closed"),
check("NOT has_schema_privilege('authenticated','catalog_lab','USAGE') AND NOT has_table_privilege('authenticated','catalog_lab.contract_release','UPDATE') AND NOT has_function_privilege('authenticated','catalog_lab.module_decision(uuid,text)','EXECUTE')","18 client cannot bind or invoke internal decision"),
check("(SELECT count(*) FROM public.subscription_plan_modules)=38","19 original module table unchanged"),
"ROLLBACK;",
"DO $$ BEGIN IF to_regnamespace('catalog_lab') IS NOT NULL OR (SELECT count(*) FROM public.employees)<>21 OR (SELECT count(*) FROM public.subscription_plan_modules)<>38 THEN RAISE EXCEPTION 'ROLLBACK_FAILED'; END IF; RAISE NOTICE 'PASS: 20 laboratory rollback preserves original fixture'; END $$;"
];
const boot=execFileSync(process.execPath,['scripts/test-account-incremental.mjs','--http-after-rollback'],{encoding:'utf8',maxBuffer:20*1024*1024});
process.stdout.write(boot+'\n'+read('scripts/catalog-version-lab.sql')+'\n'+
"CREATE FUNCTION catalog_lab.assert_true(ok boolean,label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',label; END IF; RAISE NOTICE 'PASS: %',label; END $$;\n"+
"INSERT INTO catalog_lab.releases VALUES ("+q(c.version)+",'candidate');\n"+
"INSERT INTO catalog_lab.plan_modules VALUES "+seed+";\n"+
"INSERT INTO catalog_lab.capability_evidence SELECT DISTINCT version,module_code,false FROM catalog_lab.plan_modules;\n"+tests.join('\n')+'\n');
