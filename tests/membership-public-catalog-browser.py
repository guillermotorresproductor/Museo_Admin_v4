"""Offline browser certification: no live museum or external connections."""
from pathlib import Path
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as temp:
    target = Path(temp) / "memberships-preview.html"
    subprocess.run(["node", str(ROOT / "docs/memberships/public-catalog/build.cjs"), str(target)], check=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width, height in [(1280, 800), (390, 844)]:
            page = browser.new_page(viewport={"width": width, "height": height})
            remote_requests = []
            def route_request(route):
                remote_requests.append(route.request.url)
                route.abort()
            page.route("http://**/*", route_request)
            page.route("https://**/*", route_request)
            page.goto(target.as_uri())
            assert page.locator("h1").inner_text() == "Programa de Membresías"
            assert page.locator("article.card").count() == 14
            assert page.locator("form, script, input").count() == 0
            assert page.locator("article.card").first.evaluate("(e) => getComputedStyle(e).backgroundColor") == "rgb(255, 255, 255)"
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert "Membresía de Cortesía" not in page.locator("body").inner_text()
            page.get_by_role("link", name="Socios Fundadores", exact=True).click()
            assert page.locator("#fundadores").count() == 1
            assert page.evaluate("location.hash") == "#fundadores"
            assert not remote_requests, remote_requests
            page.close()
        browser.close()
