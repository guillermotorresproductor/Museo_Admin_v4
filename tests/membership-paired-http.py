"""Two separate PostgreSQL instances and PostgREST endpoints.
Synthetic signed JWTs and the same finance handler used by Edge, with mocked Auth/profile adapter. NOT the deployed Edge bridge or GoTrue.
No external endpoint, secret or user data accepted.
"""
import base64, hashlib, hmac, json, os, subprocess, time, urllib.request, urllib.error, uuid
from datetime import datetime
from zoneinfo import ZoneInfo
CENTRAL="http://127.0.0.1:3301"
SOURCE="http://127.0.0.1:3302"
CK=b"membership-central-ci-only-key-0000000000000000"
SK=b"membership-source-ci-only-key-00000000000000000"
ORG="71000000-0000-4000-8000-000000000001"
MUSEUM="75000000-0000-4000-8000-000000000001"
ACTOR="76000000-0000-4000-8000-000000000001"
MOVEMENT="79000000-0000-4000-8000-000000000001"
FOREIGN="79000000-0000-4000-8000-000000000002"
STAGE="lonpdmxdvbxuagqxztig"
DAY=datetime.now(ZoneInfo("America/Puerto_Rico")).date().isoformat()
def encode(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
def sign(key,role,sub=None,session=None):
    claims={"role":role,"exp":int(time.time())+600}
    if sub: claims.update(sub=sub,session_id=session)
    data=encode(b'{"alg":"HS256","typ":"JWT"}')+"."+encode(json.dumps(claims).encode())
    return data+"."+encode(hmac.new(key,data.encode(),hashlib.sha256).digest())
def native(n): return sign(CK,"authenticated",f"72000000-0000-4000-8000-{n:012d}",f"73000000-0000-4000-8000-{n:012d}")
clerk,reviewer,executive=native(1),native(2),native(3)
source_user=sign(SK,"authenticated",ACTOR,"77000000-0000-4000-8000-000000000001")
service=sign(CK,"service_role")
def rpc(base,name,args,token):
    assert base in (CENTRAL,SOURCE)
    req=urllib.request.Request(base+"/rpc/"+name,data=json.dumps(args).encode(),headers={"Content-Type":"application/json","Authorization":"Bearer "+token})
    try:
        with urllib.request.urlopen(req,timeout=10) as r:
            raw=r.read()
            return r.status,json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw=e.read()
        return e.code,json.loads(raw) if raw else None
def ok(x):
    assert 200<=x[0]<300,x
    return x[1]
def denied(x):
    assert 400<=x[0]<500,x
def db(port,sql):
    assert port in (5432,5433) and os.environ.get("PGHOST")=="127.0.0.1" and os.environ.get("PGDATABASE")=="membership_test"
    return subprocess.check_output(["psql","-X","-A","-t","-v","ON_ERROR_STOP=1","-c",sql],env={**os.environ,"PGPORT":str(port)},text=True).strip()
ledger=lambda:db(5433,"select jsonb_agg(to_jsonb(f) order by id) from public.finance_movements f")
before=ledger()
assert db(5433,"select to_regnamespace('membership_workflow') is null")=="t"
assert db(5432,"select count(*) from membership_finance_private.receipt_attestations")=="0"
a=ok(rpc(CENTRAL,"membership_submit_request",{"p_org":ORG,"p_key":"paired-http","p_version":"v1","p_code":"individual","p_first":"Persona","p_last":"Ficticia","p_email":"paired@example.invalid","p_beneficiaries":[{"name":"Persona Ficticia","kind":"adult","group":0}],"p_contact":{"consents":{"analytics":True}}},clerk))
a=str(uuid.UUID(a))
ok(rpc(CENTRAL,"membership_record_verified_receipt",{"p_app":a,"p_revision":1,"p_number":"PAIR-HTTP-1","p_source":"paired-http-evidence","p_cents":5000},reviewer))
case=str(uuid.UUID(ok(rpc(CENTRAL,"membership_review_request",{"p_app":a,"p_revision":1,"p_reference":"paired-http-review"},reviewer))))
search={"p_date":DAY,"p_cents":5000,"p_after":None}
denied(rpc(SOURCE,"membership_search_finance_movements",search,clerk))
result=ok(rpc(SOURCE,"membership_search_finance_movements",search,source_user))
assert [r["movementId"] for r in result["rows"]]==[MOVEMENT]
denied(rpc(SOURCE,"membership_find_finance_attestation",{"p_movement":FOREIGN},source_user))
aid=str(uuid.UUID(ok(rpc(SOURCE,"membership_attest_finance_receipt",{"p_movement":MOVEMENT,"p_number":"PAIR-HTTP-1","p_reference":"paired-http-evidence","p_date":DAY,"p_cents":5000,"p_confirm":True},source_user))))
def proof(): return ok(rpc(SOURCE,"membership_finance_attestation_status",{"p_attestation":aid},source_user))
def invoke_bridge(body,**opts):
    result=json.loads(subprocess.check_output(["node","tests/membership-paired-http-bridge.mjs"],input=json.dumps({"body":body,"sourceToken":source_user,"serviceToken":service,**opts}),text=True))
    return result
def bridge(name,application=None,**opts):
    payload={"attestationId":aid}
    if application: payload["applicationId"]=application
    r=invoke_bridge({"kind":"membership_finance_"+name,"payload":payload},**opts)
    if 200<=r["status"]<300: assert r["cache"]=="no-store"
    return r["status"],r["data"]
target_body={"kind":"membership_finance_target","payload":{"attestationId":aid}}
for opts in ({"disabled":True},{"sourceUrl":"https://kfokfjngozgcwjpzxcsu.supabase.co"},{"destinationUrl":"https://hjbwgxoboobxhrbxbuzb.supabase.co:444"},{"support":True}):
    r=invoke_bridge(target_body,**opts)
    assert r["status"]==403 and r["calls"]==[],r
r=invoke_bridge({"kind":"membership_finance_target","payload":{"attestationId":aid,"proof":{"state":"attested"}}})
assert r["status"]==400 and r["calls"]==[],r
denied(bridge("target",sourceToken=clerk))
denied(bridge("target",serviceToken=reviewer))
# A normal browser bearer cannot directly invoke the privileged destination RPC.
denied(rpc(CENTRAL,"service_bridge_membership_finance_target",{"p_source":STAGE,"p_museum":MUSEUM,"p_user":ACTOR,"p_proof":proof()},reviewer))
target=ok(bridge("target"))
assert target["targetId"]==a and target["actions"]==["link"]
link=ok(bridge("link",a))
assert link["state"]=="linked_requires_live_check" and ok(bridge("link",a))==link
assert ok(bridge("target"))["actions"]==["recheck"]
assert ok(bridge("recheck",a))["state"]=="verified_at_check"
# Synthetic decision; canonical executive approval path still requires actual stack.
db(5432,f"update public.executive_cases set status='approved' where id='{case}'; insert into public.executive_decisions values(gen_random_uuid(),'{ORG}','{case}','approve','72000000-0000-4000-8000-000000000003','approved',clock_timestamp());")
member=str(uuid.UUID(ok(rpc(CENTRAL,"membership_activate_approved",{"p_application":a,"p_revision":2},executive))))
token=ok(rpc(CENTRAL,"membership_issue_credential",{"p_org":ORG,"p_app":a},reviewer))
assert ok(rpc(CENTRAL,"membership_validate_credential",{"p_org":ORG,"p_token":token},reviewer))["valid"] is True
visit={"p_org":ORG,"p_token":token,"p_request":str(uuid.uuid4()),"p_identity_confirmed":True}
assert ok(rpc(CENTRAL,"membership_admit_credential",visit,reviewer))=={"state":"admitted","attendanceRecorded":True}
ok(rpc(CENTRAL,"membership_admit_credential",visit,reviewer))
assert ledger()==before
assert db(5432,f"select count(*) from membership_workflow.finance_links where application_id='{a}'")=="1"
assert db(5432,f"select count(*) from public.membership_attendance where member_id='{member}'")=="1"
db(5433,f"update public.finance_movements set voided_at=now() where id='{MOVEMENT}'")
assert ok(bridge("recheck",a))["state"]=="requires_review"
db(5433,"delete from auth.sessions where id='77000000-0000-4000-8000-000000000001'")
denied(rpc(SOURCE,"membership_finance_attestation_status",{"p_attestation":aid},source_user))
print("Shared Edge finance handler over separate source/CENTRAL HTTP: signed sessions, exact receipt, isolated tenant, link/recheck, credential, admission, no ledger writes and void detection passed.")
