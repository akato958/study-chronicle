import assert from 'node:assert/strict'
import {schemas,validate,fields,checkLinks,encode,decode,backup,restorePlan,name,today} from '../js/core.js'
import {research,researchSchemas,taskCheck} from '../js/research.js'
import {recordChange,catalog} from '../js/catalog.js'
import {dashboard,analysis} from '../js/analytics.js'
import {form,logs,settings} from '../js/views.js'
import {storage} from '../js/storage.js'
Object.assign(schemas,researchSchemas)
const keys=Object.keys(schemas),empty=Object.fromEntries(keys.map(t=>[t,[]]))
const sample={},server=new Map(),user=crypto.randomUUID()
let tick=0
// In-memory PostgREST test double. It cannot validate SQL or live authentication.
const client={from(table){
 let action='read',payload,filters=[]
 return {
   select(){return this},order(){return this},limit(){return this},
   eq(k,v){filters.push(x=>x[k]===v);return this},
   gt(k,v){filters.push(x=>x[k]>v);return this},
   insert(v){payload=v;action='insert';return this},
   update(v){payload=v;action='update';return this},
   delete(){action='delete';return this},
   then(resolve){
     const tableRows=server.get(table)||[]
     let data=tableRows.filter(x=>filters.every(f=>f(x)))
     if(action==='insert'){
       data=[payload].flat().map(x=>({...x,user_id:user,updated_at:++tick}))
       server.set(table,tableRows.concat(data))
     }
     if(action==='update')data.forEach(x=>Object.assign(x,payload,{updated_at:++tick}))
     if(action==='delete')server.set(table,tableRows.filter(x=>!data.includes(x)))
     resolve({data:structuredClone(data)})
   }
 }
}}
const api=storage(client,user)
for(const t of keys)sample[t]={uid:crypto.randomUUID()}
for(const t of keys){
 let r=sample[t]
 for(const {k,type} of fields(t)){
   r[k]=type==='date'?today():type==='url'?'https://example.org/':type.startsWith('@')?sample[type.slice(1)].uid:type.includes(':')?1:type.includes(',')?type.split(',')[0]:'<script>alert(1)</script>'
 }
 if(t==='tasks')r.depends=null
 if(t==='logs')r.understanding=3
 if(t==='topics')r.level=3
 recordChange(t,r,null,false);validate(t,r)
 const saved=await api.save(t,r)
 const updated=await api.save(t,r,saved)
 await assert.rejects(api.save(t,r,saved))
 assert.equal(updated.uid,r.uid)
}
const db=await api.load()
for(const t of keys){
 const row=db[t][0]
 checkLinks(t,row,db)
 assert.deepEqual(encode(t,row),encode(t,sample[t]))
 assert.ok(!form(t,row,db).includes('<script>'))
 assert.ok(!form(t,{},empty).includes('undefined'))
}
for(const view of ['books','topics','review','projects','questions','journal','tasks','ideas','logs','settings','home','analysis']){
 const html=({logs,settings,home:dashboard,analysis}[view])?.(db,view==='home'?today():{},view==='analysis'?today():0)|| (researchSchemas[view]?research(view,db,{},0):catalog(view,db,{},0))
 assert.ok(html&&!html.includes('<script>'),view)
}
assert.throws(()=>checkLinks('tasks',{...sample.tasks,depends:sample.tasks.uid},db))
assert.throws(()=>checkLinks('ideas',{...sample.ideas,project:crypto.randomUUID()},db))
assert.throws(()=>taskCheck({state:'完了',depends:sample.tasks.uid},db))
let r={...sample.ideas,state:'検証中'}
recordChange('ideas',r,sample.ideas)
assert.equal(r.history.length,2)
const raw=backup(db),plan=restorePlan(raw,empty)
for(const t of keys)await api.save(t,db[t][0],db[t][0],true)
assert.deepEqual(await api.load(),empty)
await api.import(plan)
assert.equal(backup(await api.load()).split('"tables"')[1],raw.split('"tables"')[1])
console.log('10 table mock CRUD, conflicts, forms, 12 views, dependency checks, history and restore OK')
