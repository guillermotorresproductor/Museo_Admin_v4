"""Browser regression for the support login. All Auth responses are synthetic."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
origin = "https://museum.example"
with sync_playwright() as pw:
    with pw.chromium.launch() as browser:
        page = browser.new_page()
        for scenario in ("enroll", "existing", "cancel", "employee"):
            calls = []
            page.goto("about:blank")
            page.unroute_all()
            def serve(route):
                path = route.request.url.removeprefix(origin)
                if path == "/":
                    return route.fulfill(content_type="text/html", body="<main></main>")
                if path == "/js/services/support-mfa.mjs":
                    return route.fulfill(content_type="text/javascript", path=root / path[1:])
                calls.append(path)
                if path.startswith("/auth/v1/token"):
                    data = {"access_token":"first","refresh_token":"refresh","user":{"id":"test"}}
                elif path.endswith("/has_instituva_support_invitation"):
                    data = scenario != "employee"
                elif path == "/auth/v1/user":
                    factors = [] if scenario == "enroll" else [{"id":"factor","factor_type":"totp","status":"verified"}]
                    data = {"id":"test","factors":factors}
                elif path == "/auth/v1/factors":
                    data = {"id":"factor","totp":{"secret":"SYNTHETIC"}}
                elif path.endswith("/challenge"):
                    data = {"id":"challenge"}
                elif path.endswith("/verify"):
                    if route.request.post_data_json["code"] != "123456":
                        return route.fulfill(status=400,json={})
                    data = {"access_token":"verified","refresh_token":"refresh2","user":{"id":"test"}}
                else:
                    raise AssertionError(path)
                route.fulfill(json=data)
            page.route(origin + "/**", serve)
            page.goto(origin)
            app = (root / "js/app.js").read_text()
            login = app[app.index("async function signInWithSupabase("):app.index("const sensitiveUnlockMemory")]
            service = (root / "js/services/supabase.js").read_text()
            request = service[service.index("async function passwordSetupRequest("):service.index("async function exchange",service.index("async function passwordSetupRequest("))]
            page.add_script_tag(content="const supabaseUrl=location.origin; const supabaseHeaders=()=>({'Content-Type':'application/json'});const passwordSetupError=code=>new Error(code);const saveSupabaseSession=s=>window.saved=s;" + request + login.replace("import('./services/", "import('/js/services/"))
            page.evaluate("() => { signInWithSupabase('fake@example.invalid','test').catch(()=>window.cancelled=true) }")
            if scenario == "employee":
                page.wait_for_function("window.saved?.access_token==='first'")
                continue
            dialog = page.locator("dialog")
            dialog.wait_for()
            assert page.evaluate("window.saved===undefined")
            if scenario == "cancel":
                dialog.get_by_text("Cancelar").click()
                page.wait_for_function("window.cancelled && !window.saved")
                continue
            assert ("SYNTHETIC" in dialog.inner_text()) == (scenario == "enroll")
            dialog.locator("input").fill("000000")
            dialog.get_by_text("Verificar",exact=True).click()
            dialog.get_by_text("No se pudo verificar",exact=False).wait_for()
            assert page.evaluate("window.saved===undefined")
            dialog.locator("input").fill("123456")
            dialog.get_by_text("Verificar",exact=True).click()
            page.wait_for_function("window.saved?.access_token==='verified' && !document.querySelector('dialog')")
print("PASS: enrollment, verified factor, cancellation, ordinary login")
