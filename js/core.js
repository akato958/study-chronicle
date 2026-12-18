export const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const today = (d=new Date())=>new Date(+d+32400000).toISOString().slice(0,10)
export const shift=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+86400000*n).toISOString().slice(0,10)
export const validDate=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&shift(v,0)===v
export const time=m=>m>=60?Math.floor(m/60)+'時間'+(m%60?m%60+'分':''):m+'分'
export const sum=rows=>rows.reduce((n,r)=>n+r.duration,0)
export const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v)
export const base=['くりこみ群','場の量子論','統計力学','一般相対論','数学','英語']
export const schemas={
 goals:['目標',{weekly:'週間目標（分）*|0:10080',monthly:'月間目標（分）*|0:44640'}],
 books:['教材',{title:'教材名*',author:'著者',kind:'種類*|教科書,論文,講義資料,その他',subject:'学習分野*|subject',unit:'単位*|ページ,章',total:'総数*|1:1000000',progress:'読了数*|0:1000000',location:'現在の章・節・ページ',start:'開始日|date',last:'最終学習日|date',state:'状態*|未着手,学習中,保留,読了',url:'参考URL|url',memo:'メモ|note'}],
 topics:['知識項目',{area:'大分類*',field:'分野*',section:'トピック*',title:'定理・法則・概念*',level:'習熟度*|0,1,2,3,4,5',checked:'最終確認日|date',due:'復習予定日|date',interval:'復習間隔（日）*|1:3650',book:'関連教材|@books',url:'参考URL|url',memo:'メモ|note'}],
 subjects:['学習分野',{title:'分野名*'}],
 logs:['学習記録',{study_date:'学習日*|date',subject:'学習分野*|subject',duration:'学習時間（分）*|1:1440',understanding:'理解度*|1,2,3,4,5',memo:'内容・疑問・成果|note',project:'研究|@projects',book:'教材|@books',topic:'知識項目|@topics'}]
}
export function fields(t){
 return Object.entries(schemas[t][1]).map(([k,s])=>{
   const [name,type='text']=s.split('|')
   return {k,label:name.replace('*',''),required:name.endsWith('*'),type}
 })
}
export function validate(t,row){
 if(!schemas[t]||!row||!uuid(row.uid))throw Error('データの種類またはIDが不正です')
 for(const {k,label,required,type} of fields(t)){
   const v=row[k],fail=()=>{throw Error(schemas[t][0]+'「'+label+'」を確認してください')}
   if(v==null||v===''){if(required)fail();continue}
   if(type.includes(':')){
     let [lo,hi]=type.split(':').map(Number)
     if(!Number.isInteger(v)||v<lo||v>hi)fail()
   }else if(type.includes(',')){
     if(!type.split(',').includes(String(v))||(['understanding','level'].includes(k)?!Number.isInteger(v):typeof v!=='string'))fail()
   }else{
     if(typeof v!=='string'||!v.trim()||v.length>(type==='note'?100000:500))fail()
     if(type==='date'&&!validDate(v)||type.startsWith('@')&&!uuid(v))fail()
     if(type==='url'&&!/^https?:\/\/[^\s]+$/i.test(v))fail()
   }
 }
 if(row.progress>row.total||row.start&&row.last&&row.start>row.last)throw Error('進捗または日付の範囲を確認してください')
 return row
}
export function filterLogs(rows,f){
 return rows.filter(r=>(!f.from||r.study_date>=f.from)&&(!f.to||r.study_date<=f.to)
  &&(!f.subject||r.subject===f.subject)&&(!f.rating||r.understanding===+f.rating)
  &&[r.memo,r.subject].join(' ').toLowerCase().includes((f.q||'').trim().toLowerCase()))
 .sort((a,b)=>({old:a.study_date.localeCompare(b.study_date),long:b.duration-a.duration,short:a.duration-b.duration}[f.order]??b.study_date.localeCompare(a.study_date))||String(b.created_at).localeCompare(String(a.created_at)))
}
export function csv(logs){
 const keys=['study_date','subject','duration','understanding','memo','book','topic','project','uid']
 const cell=v=>'"'+String(v??'').replace(/^[\s\uFEFF]*[=+\-@＝＋－＠\t\r\n]/,"'$&").replaceAll('"','""')+'"'
 return '\uFEFF'+[keys,...logs.map(r=>keys.map(k=>r[k]))].map(r=>r.map(cell).join(',')).join('\r\n')
}
export const name=t=>t==='logs'?'study_logs':'sc_'+t
const top=['title','weekly','monthly','total','progress','level','due','book','topic','project','question','depends','minutes','day']
export function encode(t,r){
 const out={uid:r.uid};if(t==='goals')out.title='学習目標'
 if(t!=='logs')out.body={history:r.history||[]}
 for(const {k} of fields(t)){
   const target=t==='logs'||top.includes(k)?out:out.body
   target[k]=r[k]??null
 }
 return out
}
export function decode({body,...r}){return {...body,...r}}
export async function allPages(fetchPage,size=500){
 let rows=[],after
 for(;;){
   const {data,error}=await fetchPage(after,size)
   if(error)throw error
   if(!data.length)return rows
   rows.push(...data)
   if(after===data.at(-1).uid)throw Error('ページ取得に失敗しました')
   after=data.at(-1).uid
   // Continue to an empty response even if the project API row cap is lower than size.
 }
}
export function checkLinks(t,r,db){
 for(const {k,type} of fields(t)){
   if(!type.startsWith('@')||!r[k])continue
   const found=db[type.slice(1)].find(x=>x.uid===r[k])
   if(!found||(['depends','question'].includes(k)&&found.project!==r.project))throw Error('関連先とプロジェクトを確認してください')
 }
 let next=r.depends,seen=new Set([r.uid])
 while(next){
   if(seen.has(next))throw Error('依存関係が循環しています')
   seen.add(next);next=db.tasks.find(x=>x.uid===next)?.depends
 }
}
export function backup(db){
 return JSON.stringify({app:'Study Chronicle',version:5,at:new Date().toISOString(),tables:
 Object.fromEntries(Object.keys(schemas).map(t=>[t,db[t].map(r=>encode(t,r))]))},null,2)
}
export function restorePlan(raw,db){
 let doc
 try{doc=JSON.parse(raw)}catch{throw Error('JSONを読み取れません。ファイルの内容を確認してください')}
 const tables=doc?.tables,keys=Object.keys(schemas)
 const invalid=()=>{throw Error('バックアップの形式が正しくありません')}
 if(doc?.app!=='Study Chronicle'||doc.version!==5||!tables||Object.keys(tables).length!==keys.length)invalid()
 const merged={},plan={}
 for(const t of keys){
   if(!Array.isArray(tables[t]))invalid()
   const ids=new Set(db[t].map(x=>x.uid))
   const identity=r=>t==='goals'?'goal':t==='subjects'?r.title:t==='topics'?JSON.stringify([r.area,r.field,r.section,r.title]):r.uid
   const unique=new Set(db[t].map(identity))
   plan[t]=[]
   for(const item of tables[t]){
     if(!item||typeof item!=='object'||Array.isArray(item)||(t!=='logs'&&(!item.body||!Array.isArray(item.body.history))))invalid()
     const r=decode(item)
     const normalized=encode(t,validate(t,r))
     if(Object.keys(normalized).some(k=>!Object.hasOwn(item,k))||Object.keys(item).some(k=>!Object.hasOwn(normalized,k))||Object.keys(item.body||{}).some(k=>!Object.hasOwn(normalized.body,k)))invalid()
     if(r.history?.some(h=>!h||typeof h!=='object'||!validDate(h.date)||typeof h.label!=='string'||typeof h.detail!=='string'))invalid()
     if(!ids.has(r.uid)){
       if(unique.has(identity(r)))throw Error(schemas[t][0]+'の重複があります。既存データを残して中止しました。')
       plan[t].push(r);ids.add(r.uid);unique.add(identity(r))
     }
   }
   merged[t]=db[t].concat(plan[t])
 }
 for(const t of keys)for(const r of plan[t]){
   checkLinks(t,r,merged)
   if(t==='tasks'&&r.state==='完了'&&r.depends&&merged.tasks.find(x=>x.uid===r.depends)?.state!=='完了')throw Error('先行タスクが未完了です')
 }
 return plan
}
