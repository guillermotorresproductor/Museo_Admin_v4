from pathlib import Path
from playwright.sync_api import sync_playwright, expect
source=Path("docs/memberships/finance-operator/operator.mjs").read_text().replace("export function ","function ")
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page()
    requests=[]
    page.on("request",lambda r:requests.append(r.url))
    page.set_content('<main id="root"></main>')
    page.add_script_tag(content=source)
    page.evaluate("""() => {
      const m='11111111-1111-4111-8111-111111111111',a='22222222-2222-4222-8222-222222222222';
      let saved=false;
      window.actions=[];
      const proof={state:'attested',movementId:m,museumId:a,attestationId:a,amountCents:5000,receiptNumber:'R-1',receiptDate:'2026-12-14',evidenceReference:'review-1',currency:'USD'};
      const api=createOperatorApi({rpc:async(n,args)=>{window.actions.push(n);if(n==='membership_search_finance_movements')return {date:args.p_date,amountCents:args.p_cents,after:args.p_after,nextCursor:null,rows:[{movementId:m,occurredOn:args.p_date,amountCents:args.p_cents,budgetLine:'Partida ficticia',description:'Ingreso ficticio',state:'eligible_for_review'}]};if(n==='membership_find_finance_attestation')return saved?proof:{state:'not_found',movementId:m};if(n==='membership_finance_movement_evidence')return {state:'eligible_for_review',movementId:m,museumId:a,budgetLineId:a,amountCents:5000,occurredOn:'2026-12-14',receiptMatched:false};if(n==='membership_attest_finance_receipt'){saved=true;return a;}if(n==='membership_finance_attestation_status')return proof;throw Error(n);},bridge:async(k,p)=>{window.actions.push(k);if(k==='membership_finance_target')return {state:'matched',targetId:a,kind:'initial',planCode:'individual',memberNumber:null,amountCents:5000,actions:['link']};return {state:'linked_requires_live_check',linkId:a};}});
      mountFinanceOperator(document.querySelector('#root'),api);
    }""")
    page.fill("[data-search-date]","2026-12-14")
    page.fill("[data-search-amount]","50")
    page.click("[data-search]")
    expect(page.locator("[data-search-result]")).to_contain_text("1 coincidencias")
    page.select_option("[data-movement]","11111111-1111-4111-8111-111111111111")
    page.click("[data-inspect]")
    expect(page.locator("[data-evidence]")).to_contain_text("50.00")
    for selector,value in [("number","R-1"),("ref","review-1"),("date","2026-12-14"),("amount","50")]:
        page.fill("[data-"+selector+"]",value)
    page.check("[data-confirm]")
    page.click("[data-save]")
    expect(page.locator("[data-message]")).to_contain_text("No se ha creado un ingreso")
    page.click("[data-find]")
    expect(page.locator("[data-target]")).to_contain_text("individual")
    page.check("[data-confirm-link]")
    page.click("[data-execute]")
    expect(page.locator("[data-message]")).to_contain_text("Vínculo registrado")
    page.click("[data-inspect]")
    expect(page.locator("[data-evidence]")).to_contain_text("R-1")
    assert page.evaluate("actions.filter(x=>x==='membership_attest_finance_receipt').length") == 1
    assert not requests,requests
    browser.close()
