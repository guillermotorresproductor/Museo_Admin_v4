"""Signed JWT HTTP contract test against a disposable PostgREST + PostgreSQL stack.
No hosted URL or secret is accepted. Auth session fixtures and the executive decision
are synthetic; this is not a GoTrue login or full Supabase end-to-end certification.
"""
import base64
import hashlib
import hmac
import json
import os
import subprocess
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

BASE = "http://127.0.0.1:3300"
SECRET = b"membership-ci-signing-key-only-2026-000000000"
ORG = "71000000-0000-4000-8000-000000000001"
OTHER = "71000000-0000-4000-8000-000000000002"
def uid(n):
    return f"72000000-0000-4000-8000-{n:012d}"
def sid(n):
    return f"73000000-0000-4000-8000-{n:012d}"
def enc(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
def token(n, *, session=None, expiry=None, key=SECRET):
    header = enc(b'{"alg":"HS256","typ":"JWT"}')
    body = enc(json.dumps({"sub":uid(n),"role":"authenticated","session_id":session or sid(n),
                           "exp":expiry if expiry is not None else int(time.time())+600}).encode())
    data = f"{header}.{body}"
    return f"{data}.{enc(hmac.new(key,data.encode(),hashlib.sha256).digest())}"
def http(path, args=None, jwt=None):
    headers = {"Content-Type":"application/json"}
    if jwt is not None:
        headers["Authorization"] = "Bearer " + jwt
    req = urllib.request.Request(BASE+path, headers=headers, data=None if args is None else json.dumps(args).encode())
    try:
        with urllib.request.urlopen(req,timeout=10) as r:
            raw=r.read()
            return r.status,json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw=e.read()
        return e.code,json.loads(raw) if raw else None
def rpc(name,args,jwt=None):
    return http("/rpc/"+name,args,jwt)
def ok(result):
    code,data=result
    assert 200<=code<300,(code,data)
    return data
def denied(result,message=None):
    code,data=result
    assert 400<=code<500,(code,data)
    if message:
        assert data and data.get("message")==message,(code,data)
def db(sql):
    # Credentials and host are defined in the local CI workflow only.
    assert os.environ.get("PGHOST")=="127.0.0.1" and os.environ.get("PGDATABASE")=="membership_test"
    subprocess.run(["psql","-X","-v","ON_ERROR_STOP=1","-c",sql],check=True)

def simultaneous(call):
    # Two real local HTTP requests, synchronized before sending.
    barrier = Barrier(2, timeout=5)
    def run():
        barrier.wait()
        return ok(call())
    with ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(lambda _: run(),range(2)))
    assert results[0]==results[1],results
    return results[0]

clerk,reviewer,executive=token(1),token(2),token(3)
args={"p_org":ORG,"p_key":"signed-http","p_version":"v1","p_code":"individual",
      "p_first":"Persona","p_last":"Ficticia","p_email":"test@example.invalid",
      "p_beneficiaries":[{"name":"Persona Ficticia","kind":"adult","group":0}],
      "p_contact":{"contactName":"Persona Ficticia","consents":{"email":True}}}
denied(rpc("membership_submit_request",args))
denied(rpc("membership_submit_request",args,token(1,key=b"wrong-key-not-the-test-signing-key")))
denied(rpc("membership_submit_request",args,token(1,expiry=int(time.time())-120)))
denied(rpc("membership_submit_request",args,token(1,session=sid(2))),"FORBIDDEN")
denied(rpc("membership_submit_request",{**args,"p_org":OTHER},clerk),"FORBIDDEN")
a=str(uuid.UUID(simultaneous(lambda: rpc("membership_submit_request",args,clerk))))
assert ok(rpc("membership_submit_request",args,clerk))==a
status=ok(rpc("membership_request_status",{"p_app":a},clerk))
assert status["state"]=="pending_review" and status["paidCents"]==0
receipt={"p_app":a,"p_revision":1,"p_number":"HTTP-001","p_source":"synthetic","p_cents":5000}
denied(rpc("membership_record_verified_receipt",receipt,clerk),"FORBIDDEN")
simultaneous(lambda: rpc("membership_record_verified_receipt",receipt,reviewer))
denied(rpc("membership_record_verified_receipt",{**receipt,"p_number":"HTTP-OTHER"},reviewer),"RECEIPT_REPLAY_CONFLICT")
review_args={"p_app":a,"p_revision":1,"p_reference":"synthetic"}
c=str(uuid.UUID(simultaneous(lambda: rpc("membership_review_request",review_args,reviewer))))
denied(rpc("membership_review_request",{**review_args,"p_reference":"different"},reviewer),"REVIEW_REPLAY_CONFLICT")
db(f"""do $$ begin
 if (select count(*) from membership_workflow.applications where organization_id='{ORG}')<>1
 or (select count(*) from membership_workflow.verified_receipts where application_id='{a}')<>1
 or (select count(*) from public.executive_cases where organization_id='{ORG}')<>1
 then raise exception 'HTTP_CONCURRENT_DUPLICATION'; end if;
end $$;""")
# Synthetic decision only: canonical real decision was separately tested on the hosted branch.
db(f"update public.executive_cases set status='approved' where id='{c}'; insert into public.executive_decisions values(gen_random_uuid(),'{ORG}','{c}','approve','{uid(3)}','approved',clock_timestamp());")
activate={"p_application":a,"p_revision":2}
denied(rpc("membership_activate_approved",activate,clerk),"FORBIDDEN")
denied(rpc("membership_activate_approved",activate,token(3,session=sid(2))),"FORBIDDEN")
m=ok(rpc("membership_activate_approved",activate,executive))
uuid.UUID(m)
status=ok(rpc("membership_request_status",{"p_app":a},clerk))
assert status["state"]=="approved" and status["paidCents"]==5000
assert status["memberNumber"].startswith("MEM-") and status["startDate"] and status["expirationDate"]
denied(rpc("membership_activate_approved",activate,executive),"REVISION_CONFLICT")
# Valid signature must not survive a revoked database session.
db(f"delete from auth.sessions where id='{sid(1)}';")
denied(rpc("membership_request_status",{"p_app":a},clerk),"FORBIDDEN")
# No direct private schema exposure.
denied(http("/applications",jwt=executive))
print("Signed HTTP: signature, expiry, session binding, tenant isolation, concurrent intake/receipt/review, activation, replay and revocation passed.")
