from pathlib import Path
import subprocess
import tempfile
from playwright.sync_api import sync_playwright, expect
with tempfile.TemporaryDirectory() as d:
    target=Path(d)/"preview.html"
    subprocess.run(["node","docs/memberships/preview/build.cjs",str(target)],check=True)
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page()
        requests=[]
        errors=[]
        page.on("request",lambda r: requests.append(r.url))
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(target.as_uri())
        expect(page.locator("#quote")).to_contain_text("50.00")
        page.select_option("#plan","pequenos-melomanos")
        page.locator("#add").click()
        expect(page.locator("#quote")).to_contain_text("35.00")
        page.fill("#holder","Titular ficticio")
        page.fill("#surname","Apellido de prueba")
        page.fill("#contact","Tutor ficticio")
        page.fill("#email","test@example.invalid")
        page.locator("[data-name]").nth(0).fill("Menor A")
        page.locator("[data-name]").nth(1).fill("Menor B")
        page.locator("#submit").click()
        expect(page.locator("#message")).to_contain_text("No se guardó información")
        expect(page.locator("#server-state")).to_have_text("Pendiente de revisión")
        expect(page.locator("#server-price")).to_contain_text("35.00")
        expect(page.locator("#server-paid")).to_contain_text("0.00")
        page.locator("[data-name]").nth(1).fill("Menor A")
        page.locator("#submit").click()
        expect(page.locator("#message")).to_contain_text("duplicados")
        page.select_option("#plan","benefactor")
        expect(page.locator("#holder-kind")).to_have_value("organization")
        expect(page.locator("#beneficiary-hint")).to_contain_text("10 grupos")
        expect(page.locator("#submit")).to_be_disabled()
        page.select_option("#plan","socio-fundador")
        expect(page.locator("#submit")).to_be_disabled()
        page.select_option("#plan","mecenas-musical")
        page.fill("#custom","25000.00")
        expect(page.locator("#quote")).to_contain_text("25,000.00")
        assert all(x.startswith("file:") for x in requests), requests
        assert not errors, errors
        browser.close()
