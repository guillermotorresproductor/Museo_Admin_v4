// A deliberately narrow PostgREST adapter. Delegates to a SECURITY DEFINER
// SQL function owned by instituva_ai_reader (NOLOGIN, column-level SELECT only).
// The caller JWT is preserved; no server-side service-role credential is used.
import {assertCatalogAccess} from "./catalog.mjs";
export function createRpcReader(client,actor){
  return Object.freeze({
    from(table){
      assertCatalogAccess(table,actor);
      return Object.freeze({
        select(columns,options={}){
          const fields=String(columns).split(",");
          const filters=[];
          const head=options?.head===true;
          const chain={
            eq(column,value){filters.push({column,operator:"eq",value:String(value)});return chain;},
            gte(column,value){filters.push({column,operator:"gte",value:String(value)});return chain;},
            gt(column,value){filters.push({column,operator:"gt",value:String(value)});return chain;},
            lte(column,value){filters.push({column,operator:"lte",value:String(value)});return chain;},
            lt(column,value){filters.push({column,operator:"lt",value:String(value)});return chain;},
            ilike(column,value){filters.push({column,operator:"ilike",value:String(value)});return chain;},
            order(column){if(column!=="id")throw Error("FORBIDDEN");return chain;},
            async range(start,end){
              if(head||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
                 start<0||end<start||end-start>=100)throw Error("FORBIDDEN");
              const response=await ask("list",start,end-start+1);
              return response.error?{data:null,error:response.error}:
                {data:Array.isArray(response.data?.rows)?response.data.rows:null,error:null};
            },
            then(onFulfilled,onRejected){
              if(!head)return Promise.reject(Error("FORBIDDEN")).then(onFulfilled,onRejected);
              return ask("count",0,1).then(response=>response.error?
                {count:null,error:response.error}:
                {count:response.data?.count,error:null}).then(onFulfilled,onRejected);
            }
          };
          async function ask(operation,offset,limit){
            const tenant=filters.filter(f=>f.column==="museum_id");
            if(tenant.length!==1||tenant[0].operator!=="eq"||
               tenant[0].value!==actor.museumId)throw Error("FORBIDDEN");
            return client.rpc("instituva_ai_read",{p_request:{
              table,operation,fields,
              filters:filters.filter(f=>f.column!=="museum_id"),
              limit,offset
            }});
          }
          return Object.freeze(chain);
        }
      });
    }
  });
}
