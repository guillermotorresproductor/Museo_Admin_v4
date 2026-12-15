// Same fixed finance route logic used by Edge and isolated transport certification.
// Only server-injected auth/client/configuration; browser cannot override them.
export const isMembershipFinanceKind=kind=>["membership_finance_link","membership_finance_recheck","membership_finance_target","membership_renewal_finalize"].includes(kind);
export async function handleMembershipFinance({kind,body,req,sourceUrl,instituvaUrl,financeEnabled,renewalEnabled,authorize,createCentral,corsHeaders={}}){
 const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
 if (!isMembershipFinanceKind(kind)) return json({state:"blocked"},400);
 // Reject extra top-level parameters too: no externally supplied evidence or tenant.
 if (!body || typeof body!=="object" || Array.isArray(body) || Object.keys(body).some(k=>!["kind","payload"].includes(k)) || body.kind!==kind) throw Error("INVALID_REQUEST");
    if (kind === "membership_renewal_finalize") {
      if (sourceUrl !== "https://lonpdmxdvbxuagqxztig.supabase.co" ||
          instituvaUrl !== "https://hjbwgxoboobxhrbxbuzb.supabase.co" ||
          financeEnabled !== "true" ||
          renewalEnabled !== "true") {
        return json({state:"blocked",reason:"SOURCE_NOT_CERTIFIED"},403);
      }
      const payload = body.payload;
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!payload || typeof payload !== "object" || Array.isArray(payload) || Object.keys(payload).length !== 2 ||
          typeof payload.intentId !== "string" || typeof payload.attestationId !== "string" ||
          !uuid.test(payload.intentId) || !uuid.test(payload.attestationId)) throw new Error("INVALID_REQUEST");
      const {profile,user,caller}=await authorize(req,"finance.write");
      if (!["active","activo"].includes(String(profile.status)) || profile.role==="instituva_support" || !uuid.test(profile.museum_id || "") || !uuid.test(user.id || "")) throw new Error("FORBIDDEN");
      const {data:proof,error:proofError}=await caller.rpc("membership_finance_attestation_status",{p_attestation:payload.attestationId});
      if (proofError || !proof || proof.state!=="attested" || proof.attestationId!==payload.attestationId || proof.museumId!==profile.museum_id) return json({state:"blocked",reason:"FINANCE_EVIDENCE_UNAVAILABLE"},403);
      const central=createCentral();
      const {data,error}=await central.rpc("service_bridge_membership_finalize_renewal",{p_source:"lonpdmxdvbxuagqxztig",p_museum:profile.museum_id,p_user:user.id,p_intent:payload.intentId,p_proof:proof});
      if(error || data?.state!=="renewed" || typeof data.historyId!=="string" || !uuid.test(data.historyId) || typeof data.startDate!=="string" || typeof data.expirationDate!=="string") return json({state:"blocked",reason:"RENEWAL_UNCONFIRMED"},error?.code==="PT409"?409:403);
      return json({state:data.state,historyId:data.historyId,startDate:data.startDate,expirationDate:data.expirationDate});
    }

    if (kind === "membership_finance_link" || kind === "membership_finance_recheck" || kind === "membership_finance_target") {
      if (sourceUrl !== "https://lonpdmxdvbxuagqxztig.supabase.co" ||
          instituvaUrl !== "https://hjbwgxoboobxhrbxbuzb.supabase.co" ||
          financeEnabled !== "true") {
        return json({ state: "blocked", reason: "SOURCE_NOT_CERTIFIED" }, 403);
      }
      const payload = body.payload;
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          typeof payload.attestationId !== "string" || !uuid.test(payload.attestationId) ||
          (kind === "membership_finance_target" ? Object.keys(payload).length !== 1 :
           Object.keys(payload).length !== 2 || typeof payload.applicationId !== "string" || !uuid.test(payload.applicationId))) throw new Error("INVALID_REQUEST");
      const { profile, user, caller } = await authorize(req, "finance.write");
      if (!["active", "activo"].includes(String(profile.status)) || profile.role === "instituva_support" || !uuid.test(profile.museum_id || "") || !uuid.test(user.id || "")) throw new Error("FORBIDDEN");
      // Existing native RPC checks finance.read/write, module, live session, enrollment and ledger.
      const { data: proof, error: proofError } = await caller.rpc("membership_finance_attestation_status", { p_attestation: payload.attestationId });
      if (proofError || !proof || proof.attestationId !== payload.attestationId || proof.museumId !== profile.museum_id) {
        return json({ state: "blocked", reason: "FINANCE_EVIDENCE_UNAVAILABLE" }, 403);
      }
      if (!["attested","requires_review"].includes(proof.state)) return json({state:"blocked",reason:"FINANCE_EVIDENCE_UNAVAILABLE"},403);
      if (kind === "membership_finance_link" && proof.state !== "attested") return json({ state: "requires_review" }, 409);
      const central = createCentral();
      if (kind === "membership_finance_target") {
        const {data,error}=await central.rpc("service_bridge_membership_finance_target",{p_source:"lonpdmxdvbxuagqxztig",p_museum:profile.museum_id,p_user:user.id,p_proof:proof});
        const response=json;
        if(error||!data)return response({state:"blocked"},403);
        if(["not_found","requires_review","completed"].includes(data.state))return response({state:data.state});
        if(data.state!=="matched"||!uuid.test(data.targetId)||!["initial","renewal"].includes(data.kind)||typeof data.planCode!=="string"||!(data.memberNumber===null||typeof data.memberNumber==="string")||!Number.isSafeInteger(data.amountCents)||data.amountCents<=0||!Array.isArray(data.actions)||data.actions.length>1||data.actions.some(a=>!["link","recheck","renewal"].includes(String(a))))return response({state:"blocked"},403);
        return response({state:data.state,targetId:data.targetId,kind:data.kind,planCode:data.planCode,memberNumber:data.memberNumber,amountCents:data.amountCents,actions:data.actions});
      }
      const { data, error } = await central.rpc(kind === "membership_finance_recheck" ? "service_bridge_membership_finance_recheck" : "service_bridge_membership_finance_link", {
        p_source: "lonpdmxdvbxuagqxztig", p_museum: profile.museum_id, p_user: user.id,
        p_application: payload.applicationId, p_proof: proof,
      });
      if (kind === "membership_finance_recheck" && !error && data && typeof data.linkId === "string" && uuid.test(data.linkId)) {
        if (data.state === "requires_review") return json({ state: data.state, linkId: data.linkId });
        if (data.state === "verified_at_check" && typeof data.checkedAt === "string" && Number.isFinite(Date.parse(data.checkedAt))) return json({ state: data.state, linkId: data.linkId, checkedAt: data.checkedAt });
      }
      if (error || data?.state !== "linked_requires_live_check" || typeof data.linkId !== "string" || !uuid.test(data.linkId)) {
        return json({ state: "blocked", reason: "LINK_UNCONFIRMED" }, error?.code === "PT409" ? 409 : 403);
      }
      return json({ state: data.state, linkId: data.linkId });
    }


 return json({state:"blocked"},400);
}
