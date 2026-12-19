import {esc as e,shift,today,validate} from './core.js'
import {btn} from './views.js'

const area='英語カード', modes=['英→日','日→英','語法','文脈','英作文']
export const cards=db=>db.topics.filter(r=>r.area===area&&r.section==='表現')
const key=s=>s.trim().toLowerCase().replace(/\s+/g,' ')
export const starter=[
 ['gain insight into','～への理解を深める','We gained insight into the mechanism.'],
 ['reach a compromise','妥協点を見いだす','Both sides reached a compromise.'],
 ['bear in mind','心に留める','Bear in mind that the sample is small.'],
 ['take concrete steps','具体的な対策を講じる','We took concrete steps to reduce waste.'],
 ['draw on','～を活用する','She drew on her experience.'],
 ['account for','～を説明する','The model accounts for the discrepancy.'],
 ['carry out','～を実施する','We carried out a survey.'],
 ['lead to','～につながる','Small errors can lead to large differences.'],
 ['play a role in','～で役割を果たす','Chance plays a role in evolution.'],
 ['in contrast to','～とは対照的に','In contrast to iron, copper is nonmagnetic.']
]
export function prepare(data,existing=[],old){
 if(!Array.isArray(data)||!data.length||data.length>500)throw Error('1〜500件の英語カードを選択してください')
 const seen=new Set(existing.filter(r=>r!==old).map(r=>key(r.title)))
 const rows=[]
 for(const [i,line] of data.entries()){
   if(!Array.isArray(line)||line.length<2||line.length>5||line.some(v=>typeof v!=='string'))throw Error('カード形式を確認してください')
   const [title,field,memo='',mode='英→日',source='']=line.map(v=>v.trim())
   if(!modes.slice(0,2).includes(mode)||source.length>100||memo.length>1000)throw Error('分類・例文・出典を確認してください')
   const history=old?.history||[{date:today(),label:source?'診断から登録':'登録',detail:source,mode,order:Date.now()*1000+i}]
   const r=validate('topics',{uid:crypto.randomUUID(),area,section:'表現',interval:1,level:0,...old,title,field,memo,history})
   if(!seen.has(key(title)))rows.push(r)
   seen.add(key(title))
 }
 return rows
}
const attempts=r=>r.history.filter(h=>['正解','不正解'].includes(h.label)&&modes.includes(h.mode))
const order=r=>Number(r.history[0]?.order)||0
export function queue(rows,d=today()){
 const sorted=[...rows].sort((a,b)=>order(a)-order(b)||a.uid.localeCompare(b.uid))
 const fresh=[],review=[],completed=[]
 for(const r of sorted){
   const h=attempts(r)
   if(h.at(-1)?.date===d)completed.push(r)
   if(!h.length||h[0].date===d)fresh.push(r)
   else if(r.due<=d)review.push(r)
 }
 fresh.sort((a,b)=>Number(!attempts(a).length)-Number(!attempts(b).length))
 return {fresh:fresh.slice(0,5),review:review.sort((a,b)=>a.due.localeCompare(b.due)),completed}
}
export function grade(r,mode,ok,seconds,d=today()){
 const prev=attempts(r), last=prev.at(-1)
 if(last?.date===d)throw Error('本日分は記録済みです')
 const level=ok?Math.min(5,r.level+1):0
 const interval=[1,1,3,7,14,30][level]
 const event={date:d,label:ok?'正解':'不正解',mode,seconds,detail:mode+'・'+seconds+'秒'}
 return validate('topics',{...r,level,interval,due:shift(d,interval),checked:d,history:[...r.history,event]})
}
const direction=r=>{
 const h=attempts(r).at(-1)
 if(h){
   if(h.label==='不正解')return h.mode
   const cycle=['英→日','日→英']
   if(r.memo?.toLowerCase().includes(r.title.toLowerCase()))cycle.push('語法')
   if(r.memo)cycle.push('文脈')
   cycle.push('英作文')
   return cycle.find(m=>!attempts(r).some(a=>a.mode===m&&a.label==='正解'))||cycle[attempts(r).length%cycle.length]
 }
 return r.history[0]?.mode==='日→英'?'日→英':'英→日'
}
function prompt(r){
 switch(direction(r)){
   case '英→日':return r.title
   case '語法':{
     const start=r.memo.toLowerCase().indexOf(r.title.toLowerCase())
     return r.memo.slice(0,start)+'（　）'+r.memo.slice(start+r.title.length)+' ／ '+r.field
   }
   case '文脈':return '例文を訳す　'+r.memo
   case '英作文':return 'この意味を使って一文作る　'+r.field
   default:return r.field
 }
}
const study=(r,label)=>btn('en-study',label,direction(r),r.uid,'primary')
export function english(db,home=false,query=''){
 const rows=cards(db),{fresh,review,completed}=queue(rows)
 const first=review[0]||fresh.find(r=>!completed.includes(r))
 const nav=btn('nav','単語帳を開く','','english')
 const intro='<section class="panel en"><div class="split"><h2>今日の英語</h2><small>新規 '+fresh.length+'　復習残り '+review.length+'　完了 '+completed.length+'</small></div>'+
 (fresh.length?'<div class="en-five">'+fresh.map(r=>completed.includes(r)?'<span>✓ '+e(r.title)+'</span>':btn('en-study',prompt(r),direction(r),r.uid)).join('')+'</div>':
 '<p>'+(rows.length?'未学習のカードはありません。':'単語帳に表現を登録すると、毎日最大5件を出題します。')+'</p>')+
 '<div class="row">'+(first?study(first,review.length?'復習を始める':'新規を学ぶ'):rows.length?'本日分は完了です。':'')+(home?nav:btn('en-edit','＋ 表現を追加'))+'</div></section>'
 if(home)return intro
 const results=rows.flatMap(attempts)
 return intro+'<details class="panel" '+(!rows.length?'open':'')+'><summary>診断データ・教材を取り込む</summary><p>英語カード用JSONを選択してください。登録済みの表現はスキップします。</p><input type="file" id="englishFile" accept=".json,application/json" aria-label="診断データ">'+btn('en-start','基本の10表現を追加')+'</details>'+
 '<div class="split"><h2>単語帳（'+rows.length+'件）</h2><small>自己採点 '+results.filter(h=>h.label==='正解').length+' / '+results.length+' 正解</small></div>'+
 '<form id="filter" class="row"><label>英語・日本語で検索<input name="q" value="'+e(query)+'"></label><button>検索</button>'+btn('clear','解除')+'</form>'+
 rows.filter(r=>key(r.title+' '+r.field).includes(key(query))).sort((a,b)=>order(a)-order(b)).map(r=>{
   const h=attempts(r)
   return '<details class="panel"><summary>'+e(r.title)+'　<small>'+(!h.length?'未学習':(h.at(-1).label==='不正解'?'要復習':'正解')+' ・次回 '+e(r.due))+'</small></summary><h3>'+e(r.field)+'</h3><p>'+e(r.memo)+'</p>'+
   modes.map(m=>m+' '+e(h.findLast(x=>x.mode===m)?.label||'未測定')).join('　')+
   '<div class="row">'+btn('en-edit','編集','',r.uid)+btn('delete','削除','topics',r.uid)+'</div>'+
   [...r.history].reverse().map(x=>'<div><small>'+e(x.date+'　'+x.label+'　'+x.detail)+'</small></div>').join('')+'</details>'
 }).join('')
}
export function editor(r){
 return '<form id="en-form"><h2 id="dialogTitle">英語カード</h2><label>英語<input required maxlength="500" name="title" value="'+e(r?.title)+'"></label><label>日本語<input required maxlength="500" name="meaning" value="'+e(r?.field)+'"></label><label>例文<textarea maxlength="1000" name="example">'+e(r?.memo)+'</textarea></label><div class="notice" role="alert"></div><button class="primary">保存</button> '+btn('close','キャンセル')+'</form>'
}
export function flash(r){
 const m=direction(r)
 return '<small>思い出してから答えを確認　'+m+'</small><h2 id="dialogTitle">'+e(prompt(r))+'</h2>'+btn('en-show','答えを見る','','','primary')+
 '<div hidden id="en-answer"><h3>'+e(m==='英→日'?r.field:r.title+'　'+r.field)+'</h3><p>'+e(r.memo)+'</p><div class="row">'+btn('en-miss','もう一度・明日',m,r.uid)+btn('en-pass','できた',m,r.uid,'primary')+'</div></div><div class="notice" role="alert"></div>'+btn('close','終了')
}
