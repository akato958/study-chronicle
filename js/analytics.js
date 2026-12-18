import {today,shift,sum,time,esc as e} from './core.js'
import {btn,options,empty,logCard} from './views.js'

export const monday=d=>shift(d,-(new Date(d+'T00:00:00Z').getUTCDay()+6)%7)
export const month=d=>d.slice(0,7)+'-01'
const nextMonth=d=>month(shift(month(d),32))
const weekEnd=d=>shift(monday(d),6)
const monthEnd=d=>shift(nextMonth(d),-1)
export const between=(rows,a,b)=>rows.filter(r=>r.study_date>=a&&r.study_date<=b)
export function groups(rows,key){
 const map=new Map()
 for(const r of rows){
   const k=key(r)
   if(!map.has(k))map.set(k,[])
   map.get(k).push(r)
 }
 return map
}
export function streak(rows,day){
 const days=new Set(rows.map(r=>r.study_date))
 let d=days.has(day)?day:shift(day,-1),n=0
 while(days.has(d)){n++;d=shift(d,-1)}
 return n
}
const percent=(n,d)=>d?Math.round(n/d*100):0
const meter=(n,d)=>'<progress max="'+(d||1)+'" value="'+Math.min(n,d)+'"></progress>'
function goal(label,n,target){
 return '<div class="line"><div class="split"><strong>'+label+'</strong><span>'+time(n)+(target?' / '+time(target)+'　'+percent(n,target)+'%':'　未設定')+'</span></div>'+meter(n,target)+'</div>'
}
export function dashboard(db,d=today()){
 const rows=db.logs.filter(r=>r.study_date<=d), w=sum(between(rows,monday(d),d)),m=sum(between(rows,month(d),d))
 const goals=db.goals[0]||{}
 const stats=[['今日',time(sum(between(rows,d,d)))],['今週',time(w)],['今月',time(m)],['今年',time(sum(between(rows,d.slice(0,4)+'-01-01',d)))],['累計',time(sum(rows))],['連続学習',streak(rows,d)+'日']]
 return '<div class="metrics">'+stats.map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+
 '<section class="panel"><div class="split"><h2>学習目標</h2>'+btn(goals.uid?'edit':'new','目標を設定','goals',goals.uid||'')+'</div>'+
 goal('今週',w,goals.weekly)+goal('今月',m,goals.monthly)+(goals.uid?btn('delete','目標を解除','goals',goals.uid):'')+'</section>'+
 heat(rows,+d.slice(0,4))+
 '<div class="split"><h2>最近の学習</h2>'+btn('nav','すべて見る','','logs')+'</div>'+
 (rows.slice().sort((a,b)=>b.study_date.localeCompare(a.study_date)||String(b.created_at).localeCompare(String(a.created_at))).slice(0,3).map(logCard).join('')||empty('「＋」から最初の学習を記録しましょう'))
}
function heat(rows,year){
 const map=groups(rows,r=>r.study_date)
 const first=year+'-01-01',last=year+'-12-31'
 let cells='',labels=''
 for(let d=monday(first),i=0;d<=last;d=shift(d,1),i++){
   if(d<first){cells+='<i></i>';continue}
   if(d.endsWith('-01'))labels+='<span style="grid-column:'+ (Math.floor(i/7)+1)+' / span 2">'+Number(d.slice(5,7))+'月</span>'
   const n=sum(map.get(d)||[]),value=d+'　'+time(n)
   cells+='<i role="img" data-heat="'+value+'" aria-label="'+value+'" title="'+value+'" class="c'+(n===0?0:n<30?1:n<60?2:n<120?3:4)+'"></i>'
 }
 return '<section class="panel"><h2>'+year+'年の学習日</h2><div class="scroll" tabindex="0"><div class="cal"><div>'+labels+'</div><div class="heat">'+cells+'</div></div></div><small id="heatLabel">月曜始まり ・ 0 / 1 / 30 / 60 / 120分以上の5段階</small></section>'
}
function report(rows,d,weekly){
 const start=weekly?monday:month,end=weekly?weekEnd:monthEnd
 const a=start(d),b=shift(a,-1),current=between(rows,a,d),previous=between(rows,start(b),b)
 const n=sum(current),p=sum(previous),delta=n-p
 const best=[...groups(current,r=>r.subject)].sort((a,b)=>sum(b[1])-sum(a[1]))[0]
 return '<div class="panel"><h3>'+(weekly?'週間':'月間')+'レポート</h3><small>'+a+' 〜 '+d+(d<end(d)?'（途中）':'')+'</small><h2>'+time(n)+' ・ '+new Set(current.map(r=>r.study_date)).size+'日</h2><p>前'+(weekly?'週':'月')+'全体 '+time(p)+'　差 '+(delta<0?'−':'+')+time(Math.abs(delta))+'</p>'+(best?'最多　'+e(best[0])+' '+time(sum(best[1])):'')+'</div>'
}
function series(points,max,fmt=time){
 if(!points.length)return empty()
 const scale=max||Math.max(1,...points.map(p=>p[1]))
 return '<div class="plot" tabindex="0">'+points.map(([key,n])=>'<div class="bar"><small>'+e(key)+'</small>'+meter(n,scale)+'<span>'+fmt(n)+'</span></div>').join('')+'</div>'
}
export function analysis(db,f,d=today()){
 const a=f.from||shift(d,-29),b=f.to||d,rows=between(db.logs,a,b),unit=f.unit||'day'
 const start=unit==='month'?month:unit==='week'?monday:x=>x
 const buckets=groups(rows,r=>start(r.study_date)),by=groups(rows,r=>r.subject)
 const points=[]
 for(let day=start(a);day<=b;day=unit==='month'?nextMonth(day):shift(day,unit==='week'?7:1))points.push([day,sum(buckets.get(day)||[])])
 const parts=[...by].map(([k,rs])=>[k,sum(rs)]).sort((a,b)=>b[1]-a[1])
 const total=sum(rows)
 return `<form class="grid panel" id="filter">
 <label>開始日<input name="from" type="date" required value="${a}"></label><label>終了日・レポート基準日<input name="to" type="date" required value="${b}"></label>
 <label>集計単位<select name="unit">${options([['day','日別'],['week','週別（月曜始まり）'],['month','月別']],unit)}</select></label>
 <div class="row"><button class="primary">適用</button>${btn('clear','直近30日')}</div></form>
 <h2>期間合計　${time(total)} ・ ${rows.length}件</h2>
 <section class="panel"><h3>学習時間の推移</h3>${series(points)}</section>
 <section class="panel"><h3>分野別の時間配分</h3>${series(parts,total,n=>time(n)+' '+percent(n,total)+'%')}</section>
 <section class="panel"><h3>理解度の推移（記録ごとの単純平均 / 5）</h3>
 ${[...by].map(([k,rs])=>'<details><summary>'+e(k)+'</summary>'+series([...groups(rs,r=>start(r.study_date))].sort(([a],[b])=>a.localeCompare(b)).map(([x,vs])=>[x,vs.reduce((s,v)=>s+v.understanding,0)/vs.length]),5,n=>n.toFixed(2))+'</details>').join('')||empty()}</section>
 <h2>終了日を含む週・月</h2><div class="grid">${report(db.logs,b,true)}${report(db.logs,b,false)}</div>${heat(db.logs,+b.slice(0,4))}`
}
