"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const paths=["dashboard.html","administracion.html","finanzas.html","recursos-humanos.html","horarios.html","inventario.html","notificaciones.html","colecciones-museograficas.html","reportes.html","direccion-ejecutiva.html"];
test("AI-enabled app/config cache versions are consistent across major museum modules",()=>{
  for(const path of paths){
    const content=fs.readFileSync(path,"utf8");
    const configScript = content.match(/src="(js\/config\.js\?[^"]+)"/);
    assert.ok(configScript, path);
    const configParams = new URL(configScript[1].replaceAll("&amp;", "&"), "https://example.test").searchParams;
    assert.equal(configParams.get("v"), path === "finanzas.html" ? "20261214-finance-preview-lock" : "20261126-ai-cross-module-1", path);
    const appScript = content.match(/src="(js\/app\.js\?[^"]+)"/);
    assert.ok(appScript, path);
    const params = new URL(appScript[1].replaceAll("&amp;", "&"), "https://example.test").searchParams;
    assert.equal(params.get("v"), "20261126-ai-cross-module-1", path);
    if (path === "finanzas.html") assert.equal(params.get("finance"), "20261207-panel", path);
    assert.ok(content.includes("class=\"app-shell\""),path+" retains original page shell");
  }
});
test("production still mounts dock exclusively after exact staff role validation",()=>{
  const app=fs.readFileSync("js/app.js","utf8");
  assert.match(app,/const canUseAi = instituvaAiUiEnabled && \(Boolean\(aiActiveStaff\) \|\| await canUseSupportAi\(\)\);/);
  assert.match(app,/aiDockScript\.src = "js\/instituva-ai-dock\.js\?v=20261129-send-blue-1";/);
  assert.match(app,/aiAuthorizedRoles\.has\(e\.accessProfile\)/);
});
