"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {compareReceiptEvidence}=require("../js/membership-finance-reconciliation.cjs");
const data={receipt:{verified:true,organizationId:"org-a",amountCents:5000},movement:{state:"eligible_for_review",museumId:"museum-a",movementId:"movement-a",amountCents:5000},mapping:{verified:true,organizationId:"org-a",museumId:"museum-a"}};
test("matching amount is not a reconciliation or a financial posting",()=>{assert.deepEqual(compareReceiptEvidence(data),{state:"requires_finance_review",reason:"OFFICIAL_RECEIPT_MATCH_REQUIRED",movementId:"movement-a",amountCents:5000});});
test("rejects foreign institution, amount mismatch, void and unverified mapping",()=>{
 assert.equal(compareReceiptEvidence({...data,movement:{...data.movement,museumId:"museum-b"}}).reason,"TENANT_MISMATCH");
 assert.equal(compareReceiptEvidence({...data,movement:{...data.movement,amountCents:4999}}).reason,"AMOUNT_MISMATCH");
 assert.equal(compareReceiptEvidence({...data,movement:{state:"blocked",reason:"MOVEMENT_VOIDED"}}).reason,"EVIDENCE_REQUIRED");
 assert.equal(compareReceiptEvidence({...data,mapping:{...data.mapping,verified:false}}).reason,"EVIDENCE_REQUIRED");
});
