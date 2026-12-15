"use strict";
// Preview only: compare authoritative evidence, never create or update a financial movement.
function compareReceiptEvidence({receipt,movement,mapping}){
 if(!mapping||mapping.verified!==true||!receipt||receipt.verified!==true||!movement||movement.state!=="eligible_for_review")return {state:"blocked",reason:"EVIDENCE_REQUIRED"};
 if(receipt.organizationId!==mapping.organizationId||movement.museumId!==mapping.museumId)return {state:"blocked",reason:"TENANT_MISMATCH"};
 if(!Number.isSafeInteger(receipt.amountCents)||receipt.amountCents<=0||!Number.isSafeInteger(movement.amountCents)||movement.amountCents!==receipt.amountCents)return {state:"blocked",reason:"AMOUNT_MISMATCH"};
 // Equal amount is not evidence that a municipal receipt belongs to this movement.
 // Currency and official receipt identity must be confirmed independently.
 return {state:"requires_finance_review",reason:"OFFICIAL_RECEIPT_MATCH_REQUIRED",movementId:movement.movementId,amountCents:movement.amountCents};
}
module.exports={compareReceiptEvidence};
