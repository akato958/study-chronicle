import {esc as e,filterLogs,sum,time,schemas,fields,base} from './core.js'
export const btn=(op,label,type='',id='',cls='')=>`<button type="button" class="${cls}" data-action="${op}" data-type="${type}" data-id="${id}">${e(label)}</button>`
export const options=(items,value)=>items.map(x=>{
 const [v,label]=Array.isArray(x)?x:[x,x]
 return `<option value="${e(v)}" ${String(v)===String(value)?'selected':''}>${e(label)}</option>`
}).join('')
export const subjects=db=>[...new Set([...db.subjects.map(r=>r.title),...db.logs.map(r=>r.subject),...base])]
export const empty=(label='該当する記録はありません')=>'<p class="empty">'+e(label)+'</p>'
export const paginate=(rows,page,render)=>{
 const p=Math.min(page,Math.max(0,Math.ceil(rows.length/20)-1))
 return rows.length?rows.slice(p*20,p*20+20).map(render).join('')+
 '<div class="row pager">'+(p?btn('page','← 前へ','',p-1):'')+(rows.length>20?(p+1)+' / '+Math.ceil(rows.length/20):'')+
 ((p+1)*20<rows.length?btn('page','次へ →','',p+1):'')+'</div>':empty()
}
export const actions=(t,r)=>'<div class="row">'+btn('edit','編集',t,r.uid)+btn('delete','削除',t,r.uid,'danger')+'</div>'
import {markdown} from './markdown.js'
import {levels} from './catalog.js'
export const logCard=r=>`<article><div class="split"><div><small>${r.study_date}　理解度 ${r.understanding}/5</small><h3>${e(r.subject)}　${time(r.duration)}</h3></div>${actions('logs',r)}</div>${markdown(r.memo)}</article>`
export function logs(db,f,page){
 const rows=filterLogs(db.logs,f)
 return `<form class="panel grid" id="filter">
 <label>キーワード<input name="q" value="${e(f.q)}" placeholder="分野・メモを検索"></label>
 <label>開始日<input type="date" name="from" value="${e(f.from)}"></label>
 <label>終了日<input type="date" name="to" value="${e(f.to)}"></label>
 <label>分野<select name="subject">${options([['','すべて'],...subjects(db)],f.subject)}</select></label>
 <label>理解度<select name="rating">${options([['','すべて'],1,2,3,4,5],f.rating)}</select></label>
 <label>順序<select name="order">${options([['new','新しい順'],['old','古い順'],['long','長い順'],['short','短い順']],f.order)}</select></label>
 <div class="row"><button class="primary">適用</button>${btn('clear','解除')}</div></form>
 <div class="split"><h2>${rows.length}件 ・ ${time(sum(rows))}</h2>${btn('csv','CSV出力')}</div>${paginate(rows,page,logCard)}`
}
export function settings(db){
 return `<section class="panel"><h2>データ管理</h2><p>JSONは全データ、CSVは学習記録用です。個人情報を含むため保存先にご注意ください。</p>
 <div class="row">${btn('backup','JSONを保存')}${btn('allcsv','全記録のCSV')}</div>
 <label>JSONから復元（既存IDは維持）<input type="file" accept=".json" id="restore"></label></section>
 <section class="panel"><div class="split"><h2>学習分野</h2>${btn('new','＋ 分野','subjects')}</div>
 <p>追加した候補を管理します。名称変更後も履歴の分野名は保持されます。</p>
 ${db.subjects.map(r=>'<div class="split line">'+e(r.title)+actions('subjects',r)+'</div>').join('')}</section>
 <div class="row">${btn('theme','配色を切替')}${btn('out','ログアウト')}</div>`
}
export function control(t,field,r,db){
 const {k,label,type,required}=field
 const v=r[k]??'',attr='name="'+k+'" '+(required?'required':'')
 let input
 if(type.includes(',')||type.startsWith('@')){
   let list=type.startsWith('@')?db[type.slice(1)].filter(x=>(k!=='depends'||x.uid!==r.uid)&&(!['depends','question'].includes(k)||x.project===r.project)).map(x=>[x.uid,k==='topic'?x.field+' / '+x.section+' / '+x.title:x.title]):type.split(',')
   if(k==='level')list=levels.map((l,i)=>[i,i+' '+l])
   input='<select '+attr+'>'+options([...(type.startsWith('@')?[['','選択してください']]:[]),...list],v)+'</select>'
 }else if(type==='note'){
   input='<textarea rows="4" maxlength="100000" '+attr+'>'+e(v)+'</textarea>'
 }else{
   const kind=type.includes(':')?'number':type==='subject'?'text':type
   const limits=kind==='number'?' min="'+type.split(':')[0]+'" max="'+type.split(':')[1]+'" inputmode="numeric"':type==='subject'?' list="subjects"':''
   input='<input '+attr+' type="'+kind+'"'+limits+' maxlength="500" value="'+e(v)+'">'
   if(k==='duration')return '<div class="wide"><label>学習時間（分） *'+input+'</label><div class="row">'+[15,30,45,60,90].map(n=>btn('minutes',n+'分','',n)).join('')+'</div></div>'
 }
 return '<label class="'+(type==='note'||k==='duration'?'wide':'')+'">'+e(label)+(required?' *':'')+input+'</label>'
}
export function form(t,r,db){
 return `<form id="entry"><div class="split"><h2 id="dialogTitle">${schemas[t][0]}を${r.review?'復習':r.uid?'編集':'追加'}</h2>${btn('close','閉じる')}</div>
 <datalist id="subjects">${options(subjects(db))}</datalist>
 <div class="grid">${fields(t).map(f=>control(t,f,r,db)).join('')}</div>
 <div id="preview" aria-live="polite"></div>${fields(t).some(f=>f.type==='note')?btn('preview','文章・数式をプレビュー'):''}
 <div class="sticky"><p class="notice" role="status"></p><div class="row"><button class="primary">${r.review?'復習完了・次回を設定':'保存する'}</button>${btn('close','キャンセル')}</div></div></form>`
}
