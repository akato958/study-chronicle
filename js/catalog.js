import {esc as e,today,time,fields,schemas,shift,validate} from './core.js'
import {btn,actions,options,paginate,empty} from './views.js'
import {markdown} from './markdown.js'
export const levels=['未学習','学習済み','内容を理解している','誘導があれば証明・導出できる','自力で証明・導出できる','応用・説明ができる']
export const pathKey=r=>JSON.stringify([r.area,r.field,r.section,r.title])
export function parseTopics(text,existing=[]){
 let area='',field='',section='',items=[],seen=new Set(existing.map(pathKey)),count=0
 for(const raw of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
   const line=raw.trim()
   if(/^## /.test(line)){area=line.replace(/^## (?:[IVX]+\.\s*)?/,'').split('：')[0];field=section=''}
   if(/^### /.test(line)){field=line.replace(/^### (?:\d+\.\s*)?/,'');section=''}
   if(/^#### /.test(line))section=line.slice(5)
   const match=line.match(/^[-*] \[([xX ])\]\s+(.+)$/)
   if(!match)continue
   if(!area||!field)throw Error('## 大分類と ### 分野の下にチェック項目を配置してください')
   ++count
   const row={uid:crypto.randomUUID(),title:match[2].trim(),area,field,section:section||'未分類',level:0,interval:7,history:[],memo:match[1]!==' '?'原文でチェック済み（習熟度は未判定）':null}
   validate('topics',row)
   if(!seen.has(pathKey(row)))items.push(row)
   seen.add(pathKey(row))
 }
 if(!count)throw Error('チェック項目がありません')
 return items
}
export function recordChange(t,r,old,review){
 if(t==='topics'){
   const d=today()
   r.history=[...(old?.history||[])]
   if(!old||old.level!==r.level||review){
     r.history.push({date:d,label:(review?'復習完了':'習熟度')+'　'+(old?old.level+' → ':'')+r.level,detail:levels[r.level]})
     if(old||r.level)r.checked=d
   }
   if(review)r.due=shift(d,r.interval)
 }
 if(t==='ideas'){
   const detail=fields(t).map(f=>f.label+'　'+(r[f.k]??'')).join('\n')
   r.history=[...(old?.history||[]),{date:today(),label:r.state,detail}]
 }
}
export function info(t,r,db){
 const list=fields(t).filter(f=>f.k!=='title'&&r[f.k]!=null&&r[f.k]!=='').map(({k,type,label})=>{
   const v=r[k]
   let desc=e(v)
   if(type==='note')desc=markdown(v)
   if(type==='url'&&/^https?:\/\//i.test(v))desc='<a rel="noopener noreferrer" target="_blank" href="'+e(v)+'">'+e(v)+'</a>'
   if(type.startsWith('@')){
     const ref=type.slice(1),parent=db[ref].find(x=>x.uid===v)
     desc=parent?btn('edit',parent.title,ref,parent.uid):'未設定'
   }
   return '<dt>'+e(label)+'</dt><dd>'+desc+'</dd>'
 }).join('')
 const logs=db.logs.filter(x=>x[{books:'book',topics:'topic',projects:'project'}[t]]===r.uid)
 return '<details><summary>詳細・関連記録</summary><dl>'+list+'</dl>'+
 (logs.length?'<h3>学習記録</h3>'+logs.map(x=>btn('edit',x.study_date+' '+x.subject+' '+time(x.duration),'logs',x.uid)).join(''):'')+
 (r.history?.length?'<h3>変更・復習履歴</h3>'+[...r.history].reverse().map(h=>'<details><summary>'+e(h.date+'　'+h.label)+'</summary><div class="prose">'+e(h.detail)+'</div></details>').join(''):'')+'</details>'
}
function distribution(rows){
 const by=new Map()
 for(const r of rows){
   let key=r.area+' / '+r.field
   if(!by.has(key))by.set(key,[0,0,0,0,0,0])
   by.get(key)[r.level]++
 }
 return [...by].map(([k,counts])=>{
   const n=counts.reduce((a,b)=>a+b),fraction=Math.round((counts[4]+counts[5])*100/n)
   return {k,fraction,counts,n}
 }).sort((a,b)=>a.fraction-b.fraction)
}
export function catalog(view,db,f,page){
 const book=view==='books',review=view==='review',t=book?'books':'topics',rows=db[t],day=today()
 const list=rows.filter(r=>(!review||r.due&&r.due<=day)&&(!f.q||[r.title,r.author,r.memo,r.section,r.field,r.area,r.subject].join(' ').toLowerCase().includes(f.q.toLowerCase()))
 &&(!f.field||r.field===f.field)&&(!f.level||r.level===+f.level))
 .sort((a,b)=>review?a.due.localeCompare(b.due):[a.area,a.field,a.section,a.title].join().localeCompare([b.area,b.field,b.section,b.title].join(),'ja'))
 const stats=book?'':'<details class="panel"><summary>分野別の習熟度 ・ 自力で導出できる割合が低い順</summary><p>レベル4以上の割合と、各レベルの件数</p>'+distribution(rows).map(({k,fraction,counts,n})=>'<div class="line">'+e(k)+'　'+fraction+'%（全'+n+'件）<progress max="100" value="'+fraction+'"></progress><small>'+counts.map((x,i)=>'L'+i+'：'+x).join('　')+'</small></div>').join('')+'</details>'
 return stats+'<form class="panel row" id="filter"><label>検索<input name="q" value="'+e(f.q)+'" placeholder="名称・トピック・メモ"></label>'+
 (book?'':'<label>分野<select name="field">'+options([['','すべて'],...new Set(rows.map(r=>r.field))],f.field)+'</select></label><label>習熟度<select name="level">'+options([['','すべて'],...levels.map((v,i)=>[i,i+' '+v])],f.level)+'</select></label>')+
 '<button>適用</button>'+btn('clear','解除')+'</form>'+
 (view==='topics'?'<details class="panel"><summary>Markdownから取り込む</summary><p>## 大分類 → ### 分野 → 任意の #### トピック → - [ ] 項目。未指定のトピックは未分類、習熟度は0で登録します。</p><input aria-label="チェックリスト" type="file" accept=".md" id="topicsFile"></details>':'')+
 '<div class="split"><h2>'+(review?'本日までの復習対象　':'')+list.length+'件</h2>'+btn('new','＋ '+schemas[t][0],t)+'</div>'+
 paginate(list,page,r=>{
   const percent=Math.round(r.progress/r.total*100)
   const head=book?[r.subject,r.kind,r.state]:[r.area,r.field,r.section]
   const last=book?[r.last,...db.logs.filter(x=>x.book===r.uid).map(x=>x.study_date)].filter(Boolean).sort().at(-1):null
   return '<article><small>'+head.map(e).join('　/　')+'</small><h3>'+e(r.title)+'</h3>'+
   (book?'<progress value="'+r.progress+'" max="'+r.total+'"></progress>'+r.progress+' / '+r.total+e(r.unit)+' ・ '+percent+'%　最終学習 '+e(last||'—'):
   '<p>Lv.'+r.level+'　'+levels[r.level]+'　次回 '+e(r.due||'未設定')+'</p>'+btn('review','復習する',t,r.uid,'primary'))+
   info(t,r,db)+actions(t,r)+'</article>'
 })
}
