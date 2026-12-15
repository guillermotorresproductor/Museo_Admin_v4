from pathlib import Path
from playwright.sync_api import sync_playwright, expect
source=Path("js/services/membership-finance-operator.mjs").read_text().replace("export function ","function ")
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page()
    page.set_content('<div id="module"><section id="root"></section></div>')
    page.add_script_tag(content=source)
    page.evaluate("""() => {
      window.openGate=true;window.calls=0;
      window.options={root:document.querySelector('#root'),container:document.querySelector('#module'),enabled:true,host:'demo.instituva.com',baseUrl:'https://lonpdmxdvbxuagqxztig.supabase.co',access:()=>window.openGate,headers:async()=>({apikey:'synthetic',Authorization:'Bearer synthetic'}),request:async()=>{window.calls++;throw Error('UNEXPECTED_NETWORK');}};
      attachFinanceOperator(options);
    }""")
    expect(page.get_by_role("button",name="Conciliación de membresías")).to_be_visible()
    assert page.evaluate("calls")==0
    page.get_by_role("button",name="Conciliación de membresías").click()
    expect(page.locator("[data-search-date]")).to_be_visible()
    assert page.evaluate("calls")==0
    page.evaluate("document.querySelector('#module').hidden=true")
    expect(page.locator("#root")).to_have_count(0)
    assert page.evaluate("calls")==0
    page.evaluate("""() => {
      document.querySelector('#module').hidden=false;
      const root=document.createElement('section');root.id='root';options.container.appendChild(root);
      attachFinanceOperator({...options,root,host:'mmdpr.org'});
    }""")
    expect(page.locator("#root")).to_have_count(0)
    page.evaluate("""() => {
      const root=document.createElement('section');root.id='root';options.container.appendChild(root);
      attachFinanceOperator({...options,root,enabled:false});
    }""")
    expect(page.locator("#root")).to_have_count(0)
    assert page.evaluate("calls")==0
    browser.close()
