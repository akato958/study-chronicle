import {esc as e,today,shift,time} from './core.js'
import {monday} from './analytics.js'
import {btn,actions,paginate,options,empty} from './views.js'
import {info} from './catalog.js'
import {markdown} from './markdown.js'

export const researchSchemas={
 projects:['研究プロジェクト',{title:'プロジェクト名*',start:'開始日|date',state:'状態*|構想,進行中,中断,完了',purpose:'研究目的|note',background:'背景|note',direction:'方向性|note',short:'短期目標|note',long:'長期目標|note',week:'目標週（月曜を含む任意の日）|date',target:'週間研究目標|note',book:'主要文献|@books',sources:'関連文献・リンク|note',url:'Notion・GitHub等|url'}],
 questions:['研究課題',{project:'プロジェクト*|@projects',title:'課題名*',priority:'優先度*|中,高,低',state:'状態*|未解決,検討中,保留,解決',problem:'問題設定|note',importance:'研究上の重要性|note',next:'次の作業|note',result:'検討結果|note',book:'主要文献|@books',sources:'関連文献|note'}],
 ideas:['仮説',{project:'プロジェクト*|@projects',question:'研究課題*|@questions',title:'仮説の名称*',proposed:'提案日*|date',state:'状態*|アイデア段階,未検証,検証中,部分的に支持,反証済み,結論保留,検証済み',claim:'仮説の内容*|note',basis:'理論的根拠|note',method:'検証方法|note',result:'検証結果|note',calculation:'関連する計算|note',sources:'関連資料|note',uncertainty:'不確実性|note'}],
 journal:['研究ログ',{day:'日付*|date',project:'プロジェクト*|@projects',question:'研究課題|@questions',title:'作業名*',minutes:'研究時間（分）*|0:1440',work:'作業内容|note',result:'計算結果|note',discovery:'発見|note',doubt:'疑問|note',failure:'失敗した試み|note',next:'次の作業|note',sources:'文献・ノートへのリンク|note'}],
 tasks:['研究タスク',{project:'プロジェクト*|@projects',question:'関連課題|@questions',title:'作業名*',priority:'優先度*|中,高,低',depends:'先行タスク|@tasks',due:'期限|date',state:'状態*|未着手,進行中,保留,完了',memo:'作業メモ|note'}]
}
export function taskCheck(r,db){
 const prior=db.tasks.find(x=>x.uid===r.depends)
 if(r.state==='完了'&&prior&&prior.state!=='完了')throw Error('先行タスクを先に完了してください')
 if(r.state!=='完了'&&db.tasks.some(x=>x.depends===r.uid&&x.state==='完了'))throw Error('完了済みの後続タスクを先に変更してください')
}
function summary(db,r){
 const same=x=>x.project===r.uid
 const tasks=db.tasks.filter(same),open=db.questions.filter(x=>same(x)&&x.state!=='解決')
 const logs=db.journal.filter(same).sort((a,b)=>b.day.localeCompare(a.day))
 const week=monday(today()),total=logs.filter(x=>x.day>=week&&x.day<=today()).reduce((s,x)=>s+x.minutes,0)
 const latest=logs[0]
 return markdown(r.purpose)+'<p>今週 '+time(total)+' ・ 未解決 '+open.length+'件 ・ 完了タスク '+tasks.filter(x=>x.state==='完了').length+' / '+tasks.length+'</p>'+
 (r.target?'<h3>'+(r.week?monday(r.week)+' の週':'今週')+'の目標</h3>'+markdown(r.target):'')+
 (latest?'<div class="line"><small>直近の研究　'+latest.day+'</small><h3>'+e(latest.title)+'</h3>'+markdown(latest.discovery||latest.result||latest.work)+(latest.next?'<strong>次の作業</strong>'+markdown(latest.next):'')+'</div>':'')+
 '<div class="row">'+btn('scope','課題と仮説','questions',r.uid)+btn('scope','タイムライン','journal',r.uid)+btn('scope','タスク','tasks',r.uid)+'</div>'
}
export function research(view,db,f,page){
 const t=view==='questions'&&f.kind==='ideas'?'ideas':view
 const project=id=>db.projects.find(x=>x.uid===id)?.title
 const byPriority={高:1,中:2,低:3}
 const unresolved=r=>!['解決','完了'].includes(r.state)
 const rows=db[t].filter(r=>(!f.project||r.project===f.project)&&(!f.open||unresolved(r))&&(!f.q||Object.values(r).filter(x=>typeof x==='string').join(' ').toLowerCase().includes(f.q.toLowerCase())))
 .sort((a,b)=>t==='journal'?b.day.localeCompare(a.day)||String(b.created_at).localeCompare(String(a.created_at)):t==='ideas'?b.proposed.localeCompare(a.proposed):
 Number(unresolved(b))-Number(unresolved(a))||byPriority[a.priority]-byPriority[b.priority]||(a.due||'9999').localeCompare(b.due||'9999'))
 let filters=view==='projects'?'':'<label>研究プロジェクト<select name="project">'+options([['','すべて'],...db.projects.map(x=>[x.uid,x.title])],f.project)+'</select></label>'
 if(view==='questions')filters+='<label>種類<select name="kind">'+options([['questions','課題'],['ideas','仮説']],t)+'</select></label>'
 if(['tasks','questions'].includes(view))filters+='<label>表示<select name="open">'+options([['','すべて'],['yes','未解決・未完了']],f.open)+'</select></label>'
 return '<form class="panel row" id="filter">'+filters+'<label>検索<input name="q" value="'+e(f.q)+'"></label><button>適用</button>'+btn('clear','解除')+'</form>'+
 '<div class="split"><h2>'+researchSchemas[t][0]+'　'+rows.length+'件</h2><div class="row">'+btn('new','＋ '+researchSchemas[view][0],view,'','primary')+(view==='questions'?btn('new','＋ 仮説','ideas'):'')+'</div></div>'+
 (view==='questions'?'<p>仮説は検証状況にかかわらず知識チェックリストと分けて保存します。</p>':'')+
 paginate(rows,page,r=>{
   const pre=db.tasks.find(x=>x.uid===r.depends)
   const ideas=t==='questions'?db.ideas.filter(x=>x.question===r.uid):[]
   const head=[project(r.project),r.day,r.proposed,r.priority&&'優先度 '+r.priority,r.state,r.due&&'期限 '+r.due].filter(Boolean).join('　/　')
   return '<article class="'+(t==='journal'?'timeline':'')+'"><small>'+e(head)+'</small><h3>'+e(r.title)+'</h3>'+
    (t==='projects'?summary(db,r):t==='journal'?'<strong>'+time(r.minutes)+'</strong>'+markdown(r.work)+markdown(r.discovery):t==='ideas'?markdown(r.claim):markdown(r.next||r.memo))+
    (pre?'<p>先行　'+e(pre.title)+'（'+e(pre.state)+'）</p>':'')+
    (ideas.length?'<h3>関連する仮説</h3>'+ideas.map(x=>btn('edit',x.title+' ・ '+x.state,'ideas',x.uid)).join(''):'')+
    (t==='questions'?btn('linked','この課題に仮説を追加','ideas',r.uid):'')+
    info(t,r,db)+actions(t,r)+'</article>'
 })
}
