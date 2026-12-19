import assert from 'node:assert/strict'
import {prepare,queue,grade,english,flash,starter} from '../js/english.js'
import {backup,restorePlan,schemas,shift} from '../js/core.js'
const rows=prepare(starter),day='2026-12-31'
assert.equal(prepare(starter,rows).length,0)
assert.throws(()=>prepare([['bad','']]))
assert.equal(queue(rows,day).fresh.length,5)
for(let i=0;i<5;i++)rows[i]=grade(rows[i],'英→日',i!==0,4,day)
assert.equal(queue(rows,day).completed.length,5)
assert.equal(queue(rows,day).fresh.length,5)
assert.throws(()=>grade(rows[0],'英→日',true,0,day))
const tomorrow=shift(day,1)
assert.equal(queue(rows,tomorrow).review.length,5)
assert.equal(queue(rows,tomorrow).fresh.length,5)
assert.match(flash(rows[0]),/英→日/)
assert.match(flash(rows[1]),/日→英/)
const r=grade(rows[1],'日→英',true,6,tomorrow)
assert.equal(r.due,'2027-01-04')
assert.equal(grade(r,'文脈',false,10,r.due).interval,1)
const empty=Object.fromEntries(Object.keys(schemas).map(k=>[k,[]]))
const plan=restorePlan(backup({...empty,topics:rows}),empty)
assert.deepEqual(plan.topics[0].history,rows[0].history)
assert.doesNotMatch(english({topics:prepare([['<script>','test']])}),/<script>/)
console.log('English queue, JST dates, review, backup and escaping OK')
