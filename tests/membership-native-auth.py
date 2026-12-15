"""Actual local GoTrue user/password login, native session claim and logout.
All accounts, permissions, movements and keys are synthetic. No hosted endpoints.
"""
import base64, hashlib, hmac, json, os, subprocess, time, urllib.request, urllib.error, uuid
from datetime import datetime
from zoneinfo import ZoneInfo
AUTH="http://127.0.0.1:9999"
REST="http://127.0.0.1:3300"
SECRET=b"membership-native-ci-auth-only-key-000000000000000"
ORG="91000000-0000-4000-8000-000000000001"
OTHER="91000000-0000-4000-8000-000000000002"
LINE="92000000-0000-4000-8000-000000000001"
MOVEMENT="93000000-0000-4000-8000-000000000001"
DAY=datetime.now(ZoneInfo("America/Puerto_Rico")).date().isoformat()
def enc(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
def admin_jwt():
    data=enc(b'{"alg":"HS256","typ":"JWT"}')+"."+enc(json.dumps({"role":"service_role","exp":int(time.time())+300}).encode())
    return data+"."+enc(hmac.new(SECRET,data.encode(),hashlib.sha256).digest())
def http(base,path,body=None,token=None,method="POST"):
    assert base in (AUTH,REST)
    headers={"Content-Type":"application/json"}
    if token: headers["Authorization"]="Bearer "+token
    req=urllib.request.Request(base+path,data=None if body is None else json.dumps(body).encode(),headers=headers,method=method)
    try:
        with urllib.request.urlopen(req,timeout=15) as r:
            raw=r.read();return r.status,json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw=e.read();return e.code,json.loads(raw) if raw else None
def ok(x):
    # Never print session tokens in failed CI logs.
    assert 200<=x[0]<300,f"HTTP {x[0]}: "+str((x[1] or {}).get("msg",(x[1] or {}).get("message","failed"))) if isinstance(x[1],dict) else f"HTTP {x[0]}"
    return x[1]
def denied(x): assert 400<=x[0]<500,f"Expected denial, got {x[0]}"
def db(sql):
    assert os.environ.get("PGHOST")=="127.0.0.1" and os.environ.get("PGDATABASE")=="membership_test"
    return subprocess.check_output(["psql","-X","-A","-t","-v","ON_ERROR_STOP=1","-c",sql],text=True).strip()
def rpc(name,args,token):return http(REST,"/rpc/"+name,args,token)
def account(label):
    email=f"{label}@example.invalid"; password="Synthetic!Only123456"
    user=ok(http(AUTH,"/admin/users",{"email":email,"password":password,"email_confirm":True},admin_jwt()))
    uid=str(uuid.UUID(user["id"]))
    session=ok(http(AUTH,"/token?grant_type=password",{"email":email,"password":password}))
    token=session["access_token"]
    assert ok(http(AUTH,"/user",token=token,method="GET"))["id"]==uid
    raw=token.split(".")[1];claims=json.loads(base64.urlsafe_b64decode(raw+"="*((4-len(raw)%4)%4)))
    sid=str(uuid.UUID(claims["session_id"]))
    assert claims["sub"]==uid and claims["role"]=="authenticated"
    assert db(f"select count(*) from auth.sessions where id='{sid}' and user_id='{uid}'")=="1"
    return uid,sid,token
actor,sid,token=account("finance-ci")
outsider,other_session,other_token=account("outside-ci")
db(f"""insert into public.organizations values('{ORG}'),('{OTHER}');
insert into membership_workflow.enforced_organizations values('{ORG}'),('{OTHER}');
insert into public.membership_plans(organization_id,code,is_active,billing_period,price) values('{ORG}','individual',true,'annual',50);
insert into public.museums values('{ORG}');
insert into membership_finance_private.enrolled_museums values('{ORG}');
insert into public.finance_budget_lines(id,museum_id,record_type,name) values('{LINE}','{ORG}','income','Ficticio');
insert into public.finance_movements(id,museum_id,budget_line_id,occurred_on,amount,description) values('{MOVEMENT}','{ORG}','{LINE}','{DAY}',50,'Ficticio');""")
search={"p_date":DAY,"p_cents":5000,"p_after":None}
request={"p_org":ORG,"p_key":"real-auth-ci","p_version":"v1","p_code":"individual","p_first":"Persona","p_last":"Ficticia","p_email":"member@example.invalid","p_beneficiaries":[{"name":"Persona Ficticia","kind":"adult","group":0}],"p_contact":{}}
denied(rpc("membership_search_finance_movements",search,token))
denied(rpc("membership_submit_request",request,token))
db(f"insert into public.test_finance_access values('{actor}','{ORG}',true,true,true); insert into public.test_permissions values('{actor}','{ORG}','memberships.manage')")
denied(rpc("membership_search_finance_movements",search,other_token))
denied(rpc("membership_submit_request",{**request,"p_org":OTHER},token))
assert [r["movementId"] for r in ok(rpc("membership_search_finance_movements",search,token))["rows"]]==[MOVEMENT]
aid=str(uuid.UUID(ok(rpc("membership_attest_finance_receipt",{"p_movement":MOVEMENT,"p_number":"AUTH-CI-1","p_reference":"native-auth-ci","p_date":DAY,"p_cents":5000,"p_confirm":True},token))))
assert ok(rpc("membership_finance_attestation_status",{"p_attestation":aid},token))["state"]=="attested"
a=str(uuid.UUID(ok(rpc("membership_submit_request",request,token))))
assert ok(rpc("membership_request_status",{"p_app":a},token))["state"]=="pending_review"
denied(rpc("membership_request_status",{"p_app":a},other_token))
before=db("select jsonb_agg(to_jsonb(f)) from public.finance_movements f")
# Logout through Auth itself, not a manually deleted synthetic session.
ok(http(AUTH,"/logout?scope=local",token=token))
assert db(f"select count(*) from auth.sessions where id='{sid}'")=="0"
denied(rpc("membership_finance_attestation_status",{"p_attestation":aid},token))
denied(rpc("membership_request_status",{"p_app":a},token))
assert db("select jsonb_agg(to_jsonb(f)) from public.finance_movements f")==before
print("Native GoTrue login/logout: actual session-issued JWT, live finance and membership permissions, tenant isolation, revoked session and unchanged ledger passed.")
