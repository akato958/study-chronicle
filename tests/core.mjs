import assert from 'node:assert/strict'
import {allPages,validate,schemas,filterLogs,csv,backup,restorePlan,esc,sum} from '../js/core.js'
const rows=Array.from({length:1201},(_,i)=>({uid:crypto.randomUUID(),duration:i%2+1,subject:'力学',memo:'=1,"<script>"',study_date:'2026-12-18',understanding:3})).sort((a,b)=>a.uid<b.uid?-1:1)
const all=await allPages((s,n)=>({data:rows.filter(r=>!s||r.uid>s).slice(0,n)}))
assert.equal(sum(all),1801)
assert.equal(filterLogs(rows,{rating:'3',subject:'力学',q:'1',from:'2026-12-18'}).length,1201)
assert.equal(filterLogs(rows,{to:'2026-12-17'}).length,0)
assert.throws(()=>validate('logs',{...rows[0],duration:0}))
assert.match(csv(rows),/"'=1,""/)
assert.ok(!esc(rows[0].memo).includes('<'))
let db=Object.fromEntries(Object.keys(schemas).map(t=>[t,[]]))
let raw=backup({...db,logs:rows})
assert.equal(restorePlan(raw,db).logs.length,1201)
assert.equal(restorePlan(raw,{...db,logs:rows}).logs.length,0)
assert.throws(()=>restorePlan(raw.replaceAll("2026-12-18","2026-02-31"),db))
await assert.rejects(allPages(()=>({error:Error('offline')})))
console.log('logs, pagination, export, restore, validation OK')
import {today,shift} from '../js/core.js'
import {monday,month,streak,analysis,dashboard} from '../js/analytics.js'
assert.equal(today(new Date('2026-12-31T15:00:00Z')),'2027-01-01')
assert.equal(today(new Date('2026-12-31T14:59:59Z')),'2026-12-31')
assert.equal(monday('2027-01-03'),'2026-12-28')
assert.equal(shift(month('2024-03-31'),-1),'2024-02-29')
assert.equal(streak(rows,'2026-12-19'),1)
assert.match(analysis({...db,logs:rows},{from:'2026-12-01',to:'2026-12-20'}),/30時間1分/)
assert.match(dashboard({...db,logs:rows},'2026-12-18'),/30時間1分/)
console.log('JST, totals, leap date, week and dashboard OK')
import {parseTopics,recordChange} from '../js/catalog.js'
import {markdown} from '../js/markdown.js'
import {readFileSync} from 'node:fs'
if(process.argv[2]){
 const src=readFileSync(process.argv[2],'utf8'),topics=parseTopics(src)
 assert.equal(topics.length,446)
 assert.equal(topics.filter(r=>r.area==='物理学').length,165)
 assert.equal(parseTopics(src,topics).length,0)
 assert.equal(restorePlan(backup({...db,topics}),db).topics.length,446)
 console.log('446 topics, repeat import and round trip OK')
}
const topic={interval:7,level:4}
recordChange('topics',topic,{level:3},true)
assert.equal(topic.due,shift(today(),7))
assert.equal(topic.history.length,1)
assert.ok(!markdown('# <img onerror=x>\n- [link](javascript:alert(1))').includes('<img'))
assert.match(markdown('## 証明\n- 仮定'),/<h4>証明<\/h4>.*<li>仮定/s)
console.log('review, markdown OK')
const capped=await allPages(s=>({data:rows.filter(r=>!s||r.uid>s).slice(0,73)}))
assert.equal(capped.length,1201)
const dup=backup({...db,subjects:[{uid:crypto.randomUUID(),title:'数学'},{uid:crypto.randomUUID(),title:'数学'}]})
assert.throws(()=>restorePlan(dup,db))
assert.throws(()=>restorePlan('bad JSON',db))
assert.ok(!markdown('[unsafe](javascript:alert(1))').includes('href'))
assert.ok(!markdown('$$<svg/onload=alert(1)>$$').includes('<svg'))
console.log('lower server cap, duplicate subject, untrusted markdown OK')
