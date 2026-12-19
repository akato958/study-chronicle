import {cards,english,prepare,editor,flash,grade,starter,queue} from './js/english.js'
let currentCard,started,seconds
function showCard(r){
 currentCard=r;started=performance.now()
 modal.innerHTML=flash(r)
 if(!modal.open)modal.showModal()
 modal.querySelector('button').focus()
}
import {catalog,parseTopics,recordChange} from './js/catalog.js'
import {markdown} from './js/markdown.js'
import {dashboard,analysis} from './js/analytics.js'
import {schemas,fields,today,validate,filterLogs,csv,backup,restorePlan,checkLinks,esc} from './js/core.js'
import {storage} from './js/storage.js'
import {logs,settings,form,btn,control} from './js/views.js'

import {research,researchSchemas,taskCheck} from './js/research.js'
Object.assign(schemas,researchSchemas)
const $=id=>document.getElementById(id)
const modal=$('modal')
const pages={home:'ダッシュボード',english:'英語学習',logs:'学習記録',analysis:'学習分析',books:'教材管理',topics:'知識チェックリスト',review:'復習管理',projects:'研究プロジェクト',journal:'研究ログ',questions:'研究課題・仮説',tasks:'研究タスク',settings:'設定・バックアップ'}
let client,user,api,db,view='home',filters={},page=0,edit,busy=false,epoch=0,timer
function status(text,error=false){
 clearTimeout(timer)
 $('status').textContent=text
 $('status').classList.toggle('error',error)
 const notice=modal.querySelector('.notice')
 if(notice)notice.textContent=text
 if(text&&!error&&!busy)timer=setTimeout(()=>$('status').textContent='',4000)
}
function message(err){
 return ({23503:'関連する記録があります。先に関連付けを確認してください。',23505:'登録済みのデータです。再読み込みしてください。',23514:'入力がデータベースの制約に合いません。',42501:'操作権限を確認してください。',invalid_credentials:'メールアドレスまたはパスワードを確認してください。'})[err.code]
 ||(/fetch|network|offline|load failed|timeout/i.test(err.message)?'通信に失敗しました。接続を確認し、保存済みか再読み込みで確認してください。':err.message||'操作に失敗しました')
}
async function run(label,fn){
 if(busy)return
 busy=true
 document.body.setAttribute('aria-busy','true')
 status(label)
 try{
   const result=await fn()
   busy=false;status(result||'')
 }catch(err){status(message(err),true)}
 finally{busy=false;document.body.removeAttribute('aria-busy')}
}
function render(){
 if(!db)return
 $('heading').textContent=pages[view]
 $('date').textContent=today().replaceAll('-',' / ')+'　JST'
 $('nav').innerHTML=Object.entries(pages).map(([k,v],i)=>btn('nav',String(i+1).padStart(2,'0')+'　'+v,'',k,k===view?'active':'')).join('')
 $('screen').innerHTML=view==='home'?english(db,true)+dashboard(db):view==='english'?english(db,false,filters.q):view==='analysis'?analysis(db,filters):view==='logs'?logs(db,filters,page):['books','topics','review'].includes(view)?catalog(view,{...db,topics:db.topics.filter(r=>r.area!=='英語カード'||r.section!=='表現')},filters,page):researchSchemas[view]?research(view,db,filters,page):settings(db)
 document.title=pages[view]+' | Study Chronicle'
}
function navigate(k){
 if(!pages[k])return
 modal.close();view=k;page=0;filters={};render()
 window.scrollTo(0,0);$('heading').focus({preventScroll:true})
}
function reset(){
 currentCard=null;epoch++;modal.close();modal.replaceChildren();db=edit=api=user=null
 $('screen').replaceChildren();$('shell').hidden=true;$('gate').hidden=false
 $('login').reset();$('nav').replaceChildren();document.title='Study Chronicle';filters={};page=0;view='home';status('')
}
async function load(){
 const stamp=epoch
 const data=await api.load()
 if(stamp!==epoch)return
 db=data;render()
}
async function start(session){
 if(!session){reset();return}
 user=session.user.id;api=storage(client,user)
 $('gate').hidden=true;$('shell').hidden=false
 $('screen').innerHTML='<p>データを読み込みます。通信に失敗した場合は ↻ で再試行してください。</p>'+btn('out','ログアウト')
 await load()
}
function open(t,id,review=false,linked){
 const old=db[t].find(x=>x.uid===id)
 edit={t,old,review,uid:old?.uid||crypto.randomUUID()}
 const recent=filterLogs(db.logs,{})[0]
 const defaults={project:linked?.project||(t==='logs'?null:filters.project||(db.projects.length===1?db.projects[0].uid:null)),question:linked?.uid,day:today(),week:today(),proposed:today(),progress:0,interval:7,level:0,study_date:today(),subject:recent?.subject||'',understanding:3}
 modal.innerHTML=form(t,{...(old||defaults),review},db)
 modal.showModal()
 modal.querySelector(t==='logs'?(defaults.subject?'[name=duration]':'[name=subject]'):'input,textarea,select')?.focus()
}
async function save(formElement){
 const {t,old}=edit, input=new FormData(formElement), r={...old,uid:edit.uid}
 for(const {k,type} of fields(t)){
   const v=String(input.get(k)??'').trim()
   r[k]=!v?null:type.includes(':')||['level','understanding'].includes(k)?Number(v):v
 }
 recordChange(t,r,old,edit.review);validate(t,r);checkLinks(t,r,db)
 if(t==='tasks')taskCheck(r,db)
 const saved=await api.save(t,r,old)
 if(!db)return
 db[t]=[saved,...db[t].filter(x=>x.uid!==r.uid)]
 if(t==='ideas'&&view==='questions')filters={kind:'ideas',project:r.project}
 modal.close();page=0;render();return '保存しました'
}
function download(content,type,ext){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type}))
 a.download='Study-Chronicle-'+today()+'.'+ext;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function importRows(plan){
 const count=Object.values(plan).flat().length
 if(!count)return '追加対象はありません'
 if(!confirm(count+'件を追加します。既存データは維持します。'))return
 try{await api.import(plan);await load()}
 catch(err){await load().catch(()=>{});throw Error('一部保存済みの可能性があります。再読込後に再試行してください。'+message(err))}
 return count+'件を追加しました'
}
document.addEventListener('submit',event=>{
 event.preventDefault()
 if(busy)return
 const f=event.target, data=Object.fromEntries(new FormData(f))
 if(f.id==='en-form')return run('保存中…',async()=>{
   const old=currentCard,stamp=epoch
   const [r]=prepare([[data.title,data.meaning,data.example]],cards(db),old)
   if(!r)throw Error('この表現は登録済みです')
   const saved=await api.save('topics',r,old)
   if(stamp!==epoch)return
   db.topics=[saved,...db.topics.filter(x=>x.uid!==r.uid)]
   modal.close();filters={};render();return 'カードを保存しました'
 })
 if(f.id==='login')run('ログイン中…',async()=>{
   if(!client)throw Error('接続できません。ページを再読み込みしてください。')
   const {data:d,error}=await client.auth.signInWithPassword(data)
   if(error)throw error
   f.reset();await start(d.session)
 })
 if(f.id==='entry')run('保存中…',()=>save(f))
 if(f.id==='filter'){
   if(data.from&&data.to&&(data.to<data.from||Date.parse(data.to)-Date.parse(data.from)>3660*86400000||data.from<'1001-01-01'||data.to>'9998-12-31'))return status('開始日と終了日を確認してください（最長3,660日）',true)
   filters=data;page=0;render()
 }
})
document.addEventListener('change',event=>{
 const el=event.target
 if(el.name==='project'&&el.closest('#entry')){
   for(const f of fields(edit.t).filter(x=>['question','depends'].includes(x.k))){
     const label=modal.querySelector('[name='+f.k+']').closest('label')
     label.outerHTML=control(edit.t,f,{uid:edit.old?.uid,project:el.value},db)
   }
 }
 if(el.id==='englishFile'&&el.files.length)return run('確認中…',async()=>{
   const file=el.files[0],stamp=epoch;el.value=''
   if(file.size>2000000)throw Error('2MB以内の英語カードを選択してください')
   const data=JSON.parse(await file.text())
   if(stamp===epoch)return importRows({topics:prepare(data,cards(db))})
 })
 if(el.id==='topicsFile'&&el.files.length)run('一覧を検証中…',async()=>{
   const file=el.files[0];el.value=''
   if(file.size>2000000)throw Error('2MBまでのMarkdownを選んでください')
   return importRows({topics:parseTopics(await file.text(),db.topics)})
 })
 if(el.id==='restore'&&el.files.length)run('検証中…',async()=>{
   const file=el.files[0];el.value=''
   if(file.size>30000000)throw Error('ファイルは30 MB以内にしてください')
   return importRows(restorePlan(await file.text(),db))
 })
})
document.addEventListener('click',event=>{
 const target=event.target.closest('[data-action]')
 if(event.target.dataset?.heat)$('heatLabel').textContent=event.target.dataset.heat
 if(!target||busy)return
 const {action:a,type:t,id}=target.dataset
 if(a==='theme'){
   document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark'
   localStorage.setItem('sc-theme',document.documentElement.dataset.theme)
 }
 if(a==='out')return run('ログアウト中…',async()=>{
   const {error}=await client.auth.signOut({scope:'local'})
   if(error)throw error
   reset()
 })
 if(a==='refresh')return run('読み込み中…',load)
 if(!db)return
 if(a==='en-start')return run('確認中…',()=>importRows({topics:prepare(starter,cards(db))}))
 if(a==='en-edit'){
   currentCard=cards(db).find(r=>r.uid===id)
   modal.innerHTML=editor(currentCard);modal.showModal()
 }
 if(a==='en-study')return showCard(cards(db).find(r=>r.uid===id))
 if(a==='en-show'){
   seconds=Math.round((performance.now()-started)/1000)
   target.hidden=true;$('en-answer').hidden=false
   $('en-answer').querySelector('button').focus()
 }
 if(a==='en-pass'||a==='en-miss')return run('保存中…',async()=>{
   const old=currentCard,stamp=epoch
   const saved=await api.save('topics',grade(old,t,a==='en-pass',seconds),old)
   if(stamp!==epoch)return
   db.topics=db.topics.map(r=>r.uid===id?saved:r)
   render()
   const {review,fresh,completed}=queue(cards(db))
   const next=review[0]||fresh.find(r=>!completed.includes(r))
   if(next)showCard(next)
   else modal.close()
   return '記録しました。次回 '+saved.due
 })
 if(a==='nav')navigate(id)
 if(a==='menu'){modal.innerHTML='<h2 id="dialogTitle">メニュー</h2><nav>'+$('nav').innerHTML+'</nav>'+btn('close','閉じる');modal.showModal()}
 if(a==='close')modal.close()
 if(a==='scope'){navigate(t);filters={project:id};render()}
 if(a==='linked')open('ideas','',false,db.questions.find(r=>r.uid===id))
 if(a==='review')open(t,id,true)
 if(a==='preview'){
   $('preview').innerHTML=[...modal.querySelectorAll('textarea')].map(x=>markdown(x.value)).join('')||'本文を入力してください'
   $('preview').scrollIntoView({block:'center'})
 }
 if(a==='new'||a==='edit')open(t,id)
 if(a==='minutes')modal.querySelector('[name=duration]').value=id
 if(a==='page'){page=Number(id);render();window.scrollTo(0,0)}
 if(a==='clear'){filters={};page=0;render()}
 if(a==='delete'){
   const r=db[t].find(x=>x.uid===id)
   if(confirm((r.title||r.study_date+' '+r.subject)+' を削除しますか？元に戻せません。'))run('削除中…',async()=>{
     await api.save(t,r,r,true);db[t]=db[t].filter(x=>x.uid!==id);render();return '削除しました'
   })
 }
 if(a==='csv'||a==='allcsv')download(csv(filterLogs(db.logs,a==='csv'?filters:{})),'text/csv;charset=utf-8','csv')
 if(a==='backup')run('最新の記録を取得中…',async()=>{await load();download(backup(db),'application/json','json');return 'JSONを作成しました'})
})
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
document.documentElement.dataset.theme=localStorage.getItem('sc-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')
$('waves').innerHTML=Array.from({length:31},(_,i)=>'<path fill="none" stroke="currentColor" stroke-width="1.2" d="M-5 '+(90+i*4)+' C130 '+(330-i*9)+' 230 '+(-160+i*14)+' 410 '+(145+i*3)+'"/>').join('')
run('接続中…',async()=>{
 try{client=(await import('./js/client.js')).supabase}
 catch{$('ready').textContent='接続に失敗しました。通信環境を確認して再読み込みしてください。';throw Error('認証ライブラリを読み込めませんでした')}
 $('ready').textContent=''
 client.auth.onAuthStateChange((event,s)=>{
   if(event==='SIGNED_OUT'||user&&s&&s.user.id!==user)reset()
 })
 const {data,error}=await client.auth.getSession()
 if(error)throw error
 await start(data.session)
})
