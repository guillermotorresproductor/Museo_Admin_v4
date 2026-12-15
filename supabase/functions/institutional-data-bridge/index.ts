import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, errorResponse, json, requirePermission } from "../_shared/security.ts";

const RENTAL_RPC: Record<string, string> = {
  record_rental_municipal_receipt: "service_bridge_record_rental_municipal_receipt",
  set_rental_approval: "service_bridge_set_rental_approval",
  log_rental_blocked_event: "service_bridge_log_rental_blocked_event",
};

const FINANCE_RPC: Record<string, { rpc: string; permission: "finance.read" | "finance.write" }> = {
  finance_budget_snapshot: { rpc: "service_bridge_finance_budget_snapshot", permission: "finance.read" },
  finance_create_budget_draft: { rpc: "service_bridge_finance_create_budget_draft", permission: "finance.write" },
  finance_upsert_budget_line: { rpc: "service_bridge_finance_upsert_budget_line", permission: "finance.write" },
  finance_set_budget_amount: { rpc: "service_bridge_finance_set_budget_amount", permission: "finance.write" },
};

function currentMuseoProjectRef() {
  const explicit = Deno.env.get("MUSEO_PROJECT_REF");
  if (explicit) return explicit;
  const url = new URL(Deno.env.get("SUPABASE_URL") || "https://invalid.local");
  return url.hostname.split(".")[0];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const kind = String(body.kind || body.type || "rpc");

    const instituvaUrl = Deno.env.get("INSTITUVA_SUPABASE_URL");
    const instituvaServiceKey =
      Deno.env.get("INSTITUVA_SERVICE_ROLE_KEY") || Deno.env.get("INSTITUVA_SECRET_KEY");
    const organizationId = Deno.env.get("INSTITUVA_ORGANIZATION_ID");
    if (!instituvaUrl || !instituvaServiceKey) {
      return json({ error: "Puente Instituva no configurado en el servidor." }, 503);
    }

    // Read-only certification probe. Never use the historical email-based membership
    // resolver for the new workflow, and never enable this route in Museo production.
    if (kind === "membership_ai_summary") {
      const response=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
      const sourceUrl=Deno.env.get("SUPABASE_URL");
      if(sourceUrl!=="https://lonpdmxdvbxuagqxztig.supabase.co"||instituvaUrl!=="https://hjbwgxoboobxhrbxbuzb.supabase.co"||Deno.env.get("MEMBERSHIP_AI_SUMMARY_ENABLED")!=="true")return response({error:"SOURCE_NOT_CERTIFIED"},403);
      const payload=body.payload;
      if(!payload||typeof payload!=="object"||Array.isArray(payload)||Object.keys(payload).length!==1||!Number.isInteger(payload.days)||payload.days<1||payload.days>90)return response({error:"INVALID_REQUEST"},400);
      const authorization=req.headers.get("Authorization");
      const key=Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||Deno.env.get("SUPABASE_ANON_KEY");
      if(!authorization?.startsWith("Bearer ")||!key)return response({error:"FORBIDDEN"},403);
      const caller=createClient(sourceUrl,key,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
      const {data:{user},error:userError}=await caller.auth.getUser();
      if(userError||!user)return response({error:"FORBIDDEN"},403);
      const {data:context,error:contextError}=await caller.rpc("membership_ai_source_context");
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(contextError||!context||context.userId!==user.id||typeof context.museumId!=="string"||!uuid.test(context.museumId))return response({error:"FORBIDDEN"},403);
      const central=createClient(instituvaUrl,instituvaServiceKey,{auth:{persistSession:false,autoRefreshToken:false}});
      const {data,error}=await central.rpc("service_bridge_membership_ai_summary",{p_source:"lonpdmxdvbxuagqxztig",p_museum:context.museumId,p_user:user.id,p_days:payload.days});
      if(error||!data||data.readOnly!==true||data.financialTotalsIncluded!==false)return response({error:"FORBIDDEN"},403);
      // Explicit fields only; the AI adapter independently validates and projects numeric aggregates.
      return response({scope:data.scope,asOf:data.asOf,days:data.days,total:data.total,counts:data.counts,byPlan:data.byPlan,financialTotalsIncluded:false,readOnly:true});
    }

    if (kind === "membership_workflow_readiness") {
      const source = new URL(Deno.env.get("SUPABASE_URL") || "https://invalid.local").hostname;
      if (source !== "lonpdmxdvbxuagqxztig.supabase.co") {
        return json({ state: "blocked", reason: "SOURCE_NOT_CERTIFIED", writeEnabled: false }, 403);
      }
      const { profile, user } = await requirePermission(req, "memberships.manage");
      if (!["active", "activo"].includes(String(profile.status)) || profile.role === "instituva_support" || !profile.museum_id) {
        return json({ state: "blocked", reason: "IDENTITY_LINK_REQUIRED", writeEnabled: false }, 403);
      }
      const central = createClient(instituvaUrl, instituvaServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await central.rpc("service_bridge_membership_readiness", {
        p_museo_project_ref: "lonpdmxdvbxuagqxztig",
        p_museum_id: profile.museum_id,
        p_museo_user_id: user.id,
      });
      if (error || !data || !["blocked", "eligible_for_certification"].includes(data.state) || data.writeEnabled !== false) {
        return json({ state: "blocked", reason: "CENTRAL_UNAVAILABLE", writeEnabled: false }, 503);
      }
      const reasons = ["SOURCE_NOT_CERTIFIED", "IDENTITY_LINK_REQUIRED", "CENTRAL_PERMISSION_REQUIRED", "WORKFLOW_NOT_ENROLLED", "CENTRAL_SESSION_REQUIRED"];
      if (!reasons.includes(data.reason)) return json({ state: "blocked", reason: "CENTRAL_UNAVAILABLE", writeEnabled: false }, 503);
      return json({ state: data.state, reason: data.reason, writeEnabled: false });
    }

    // Staging-only, separately opted-in. The browser supplies IDs, never financial proof.
    if (kind === "membership_renewal_finalize") {
      const source = new URL(Deno.env.get("SUPABASE_URL") || "https://invalid.local").hostname;
      if (source !== "lonpdmxdvbxuagqxztig.supabase.co" ||
          new URL(instituvaUrl).hostname !== "hjbwgxoboobxhrbxbuzb.supabase.co" ||
          Deno.env.get("MEMBERSHIP_FINANCE_LINK_ENABLED") !== "true" ||
          Deno.env.get("MEMBERSHIP_RENEWAL_FINALIZE_ENABLED") !== "true") {
        return json({state:"blocked",reason:"SOURCE_NOT_CERTIFIED"},403);
      }
      const payload = body.payload;
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!payload || typeof payload !== "object" || Array.isArray(payload) || Object.keys(payload).length !== 2 ||
          typeof payload.intentId !== "string" || typeof payload.attestationId !== "string" ||
          !uuid.test(payload.intentId) || !uuid.test(payload.attestationId)) throw new Error("INVALID_REQUEST");
      const {profile,user,caller}=await requirePermission(req,"finance.write");
      if (!["active","activo"].includes(String(profile.status)) || profile.role==="instituva_support" || !profile.museum_id) throw new Error("FORBIDDEN");
      const {data:proof,error:proofError}=await caller.rpc("membership_finance_attestation_status",{p_attestation:payload.attestationId});
      if (proofError || !proof || proof.state!=="attested" || proof.attestationId!==payload.attestationId || proof.museumId!==profile.museum_id) return json({state:"blocked",reason:"FINANCE_EVIDENCE_UNAVAILABLE"},403);
      const central=createClient(instituvaUrl,instituvaServiceKey,{auth:{persistSession:false,autoRefreshToken:false}});
      const {data,error}=await central.rpc("service_bridge_membership_finalize_renewal",{p_source:"lonpdmxdvbxuagqxztig",p_museum:profile.museum_id,p_user:user.id,p_intent:payload.intentId,p_proof:proof});
      if(error || data?.state!=="renewed" || typeof data.historyId!=="string" || !uuid.test(data.historyId) || typeof data.startDate!=="string" || typeof data.expirationDate!=="string") return json({state:"blocked",reason:"RENEWAL_UNCONFIRMED"},error?.code==="PT409"?409:403);
      return json({state:data.state,historyId:data.historyId,startDate:data.startDate,expirationDate:data.expirationDate});
    }

    if (kind === "membership_finance_link" || kind === "membership_finance_recheck" || kind === "membership_finance_target") {
      const source = new URL(Deno.env.get("SUPABASE_URL") || "https://invalid.local").hostname;
      if (source !== "lonpdmxdvbxuagqxztig.supabase.co" ||
          new URL(instituvaUrl).hostname !== "hjbwgxoboobxhrbxbuzb.supabase.co" ||
          Deno.env.get("MEMBERSHIP_FINANCE_LINK_ENABLED") !== "true") {
        return json({ state: "blocked", reason: "SOURCE_NOT_CERTIFIED" }, 403);
      }
      const payload = body.payload;
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          typeof payload.attestationId !== "string" || !uuid.test(payload.attestationId) ||
          (kind === "membership_finance_target" ? Object.keys(payload).length !== 1 :
           Object.keys(payload).length !== 2 || typeof payload.applicationId !== "string" || !uuid.test(payload.applicationId))) throw new Error("INVALID_REQUEST");
      const { profile, user, caller } = await requirePermission(req, "finance.write");
      if (!["active", "activo"].includes(String(profile.status)) || profile.role === "instituva_support" || !profile.museum_id) throw new Error("FORBIDDEN");
      // Existing native RPC checks finance.read/write, module, live session, enrollment and ledger.
      const { data: proof, error: proofError } = await caller.rpc("membership_finance_attestation_status", { p_attestation: payload.attestationId });
      if (proofError || !proof || proof.attestationId !== payload.attestationId || proof.museumId !== profile.museum_id) {
        return json({ state: "blocked", reason: "FINANCE_EVIDENCE_UNAVAILABLE" }, 403);
      }
      if (kind === "membership_finance_link" && proof.state !== "attested") return json({ state: "requires_review" }, 409);
      const central = createClient(instituvaUrl, instituvaServiceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      if (kind === "membership_finance_target") {
        const {data,error}=await central.rpc("service_bridge_membership_finance_target",{p_source:"lonpdmxdvbxuagqxztig",p_museum:profile.museum_id,p_user:user.id,p_proof:proof});
        const response=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
        if(error||!data)return response({state:"blocked"},403);
        if(["not_found","requires_review","completed"].includes(data.state))return response({state:data.state});
        if(data.state!=="matched"||!uuid.test(data.targetId)||!["initial","renewal"].includes(data.kind)||typeof data.planCode!=="string"||!(data.memberNumber===null||typeof data.memberNumber==="string")||!Number.isSafeInteger(data.amountCents)||data.amountCents<=0||!Array.isArray(data.actions)||data.actions.length>1||data.actions.some((a:unknown)=>!["link","recheck","renewal"].includes(String(a))))return response({state:"blocked"},403);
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

    const financeAction = FINANCE_RPC[kind];
    if (financeAction) {
      const { profile, user } = await requirePermission(req, financeAction.permission);
      const instituva = createClient(instituvaUrl, instituvaServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const payload = body.payload && typeof body.payload === "object" ? body.payload : {};
      const args: Record<string, unknown> = {
        p_museo_project_ref: currentMuseoProjectRef(),
        p_museum_id: profile.museum_id,
        p_museo_user_id: user.id,
      };
      if (kind === "finance_budget_snapshot") {
        args.p_budget_version_id = payload.p_budget_version_id ?? null;
      } else if (kind === "finance_create_budget_draft") {
        args.p_request_key = payload.p_request_key;
        args.p_title = payload.p_title;
      } else if (kind === "finance_upsert_budget_line") {
        args.p_budget_version_id = payload.p_budget_version_id;
        args.p_request_key = payload.p_request_key;
        args.p_line_id = payload.p_line_id ?? null;
        args.p_line_code = payload.p_line_code;
        args.p_label = payload.p_label;
        args.p_line_type = payload.p_line_type;
        args.p_display_order = payload.p_display_order ?? 0;
      } else if (kind === "finance_set_budget_amount") {
        args.p_budget_version_id = payload.p_budget_version_id;
        args.p_budget_line_id = payload.p_budget_line_id;
        args.p_request_key = payload.p_request_key;
        args.p_period_start = payload.p_period_start;
        args.p_amount = payload.p_amount;
      }
      const { data, error } = await instituva.rpc(financeAction.rpc, args);
      if (error) return json({ error: error.message || "Instituva rechazó la operación." }, 400);
      return json(data);
    }

    if (!organizationId) {
      return json({ error: "Puente Instituva no configurado en el servidor." }, 503);
    }

    const permission = kind.startsWith("membership_") ? "memberships.manage" : "rentals.manage";
    let context;
    if (kind === "membership_list") {
      try { context = await requirePermission(req, "modules.memberships.read"); }
      catch { context = await requirePermission(req, permission); }
    } else context = await requirePermission(req, permission);
    const { profile, user } = context;
    const email = profile.email || user.email;
    if (!email) return json({ error: "La cuenta no tiene correo para vincular con Instituva." }, 403);

    const instituva = createClient(instituvaUrl, instituvaServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: actorId, error: actorError } = await instituva.rpc(
      "service_bridge_resolve_actor_by_email",
      { p_organization_id: organizationId, p_email: email },
    );
    if (actorError || !actorId) {
      return json(
        {
          error:
            "No hay cuenta Instituva activa con este correo en la organización del museo. Use la misma cuenta en Instituva_App.",
        },
        403,
      );
    }

    if (kind === "membership_list") {
      const { data, error } = await instituva.rpc("service_bridge_membership_snapshot", {
        p_organization_id: organizationId,
        p_actor_user_id: actorId,
      });
      if (error) throw error;
      return json(data);
    }

    if (kind === "membership_upsert") {
      const member = body.payload ?? body.member;
      if (!member || typeof member !== "object") return json({ error: "Socio inválido." }, 400);
      const { data, error } = await instituva.rpc("service_bridge_upsert_museum_member", {
        p_organization_id: organizationId,
        p_actor_user_id: actorId,
        p_member: member,
      });
      if (error) throw error;
      return json([data]);
    }

    const rpcName = String(body.name || body.rpc || "");
    const bridgeFn = RENTAL_RPC[rpcName];
    if (!bridgeFn) return json({ error: "RPC no admitido en el puente." }, 400);

    const payload = body.payload && typeof body.payload === "object" ? body.payload : {};
    const args: Record<string, unknown> = {
      p_organization_id: organizationId,
      p_actor_user_id: actorId,
    };
    if (rpcName === "record_rental_municipal_receipt") {
      args.p_request_key = payload.p_request_key;
      args.p_receipt_number = payload.p_receipt_number ?? null;
      args.p_internal_production = Boolean(payload.p_internal_production);
    } else if (rpcName === "set_rental_approval") {
      args.p_request_key = payload.p_request_key;
      args.p_approved = Boolean(payload.p_approved);
      args.p_internal_production = Boolean(payload.p_internal_production);
    } else if (rpcName === "log_rental_blocked_event") {
      args.p_request_key = payload.p_request_key;
      args.p_action = payload.p_action;
    }

    const { data, error } = await instituva.rpc(bridgeFn, args);
    if (error) {
      const msg = error.message || "Instituva rechazó la operación.";
      return json({ message: msg, error: msg }, 400);
    }
    return json(data);
  } catch (error) {
    return errorResponse(error);
  }
});
