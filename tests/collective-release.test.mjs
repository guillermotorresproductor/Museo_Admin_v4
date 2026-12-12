import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {collectiveKnowledge,verifyCollectiveRelease} from '../supabase/functions/instituva-ai-v2/collective-knowledge.mjs';
import {readKnowledge,readRepository} from '../supabase/functions/instituva-ai-v2/gateway.mjs';
const meta={version:collectiveKnowledge.version,sha256:createHash('sha256').update(JSON.stringify(collectiveKnowledge)).digest('hex')};
const never=()=>{throw Error('PILOT_FETCH_ATTEMPT');};
test('collective reads approved matching bytes only; no pilot fallback',async()=>{
 assert(await verifyCollectiveRelease(meta));
 const actor={role:'director_ejecutivo',knowledgeScope:'collective',collectiveRelease:meta};
 const a=await readKnowledge({section:1},actor,never);assert.match(a.source,/instituva:collective/);assert(!/mmdpr\.org|Museo de la Música de Puerto Rico|\bMMPR\b/i.test(JSON.stringify(collectiveKnowledge.sections)));
 for(const collectiveRelease of [null,{...meta,sha256:'0'.repeat(64)},{...meta,version:'unknown'}])await assert.rejects(readKnowledge({section:1},{...actor,collectiveRelease},never),/KNOWLEDGE_UNAVAILABLE/);
 await assert.rejects(readKnowledge({section:1},{role:'director_ejecutivo'},never),/KNOWLEDGE_UNAVAILABLE/);
 for(const role of ['director_ejecutivo','instituva_support'])await assert.rejects(readRepository({operation:'read',path:'docs/instituva-ai/knowledge/VOLUMEN_1_FUNDAMENTOS_Y_PERSONAL.md'},{role,knowledgeScope:'collective'},never),/FORBIDDEN/);
});
test('explicit pilot can retain historical route without changing original document',async()=>{
 let n=0;const fetcher=async()=>{n++;return {ok:true,json:async()=>({type:'file',size:100,encoding:'base64',content:Buffer.from('# 1. Synthetic historic section\nOriginal pilot text').toString('base64')})};};
 const x=await readKnowledge({section:1},{knowledgeScope:'pilot',role:'director_ejecutivo'},fetcher);assert.equal(n,1);assert.match(x.content,/Original pilot text/);
});
