import {schemas,encode,decode,name,allPages} from './core.js'
export function storage(client,user){
 const table=t=>client.from(name(t))
 const owned=q=>q.eq('user_id',user)
 const check=({data,error})=>{
   if(error)throw error
   if(!data?.length)throw Error('他の端末で変更された可能性があります。再読み込みしてください')
   return data.map(decode)
 }
 return {
   async load(){
     const entries=await Promise.all(Object.keys(schemas).map(async t=>{
       const rows=await allPages((after,n)=>{
         let q=owned(table(t).select('*')).order('uid').limit(n)
         return after?q.gt('uid',after):q
       })
       return [t,rows.map(decode)]
     }))
     return Object.fromEntries(entries)
   },
   async save(t,row,old,remove=false){
     const data=encode(t,row)
     if(!old)return check(await table(t).insert(data).select())[0]
     const q=remove?table(t).delete():table(t).update(data)
     return check(await owned(q).eq('uid',old.uid).eq('updated_at',old.updated_at).select())[0]
   },
   async import(plan){
     // Parent rows first. FK checks occur at the end of a single INSERT.
     for(const t of ['subjects','goals','books','projects','topics','questions','ideas','journal','tasks','logs']){
       const rows=plan[t]||[]
       if(!rows.length)continue
       const {error}=await table(t).insert(rows.map(r=>encode(t,r)))
       if(error)throw error
     }
   }
 }
}
