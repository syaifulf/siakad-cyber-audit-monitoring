import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage()
 await p.goto('http://127.0.0.1:8765/')
 await p.locator('tr[data-event]').nth(4).waitFor()
 const read=()=>p.evaluate(()=>({
   ids:[...document.querySelectorAll('tr[data-event]')].map(e=>+e.dataset.event),
   total:+document.querySelector('.ring h3').textContent,
   time:document.querySelector('tr[data-event] td:nth-child(2)').textContent
 }))
 const a=await read()
 await p.locator('tr[data-event] button').first().click()
 const detail=await p.locator('.overlay .liveinfo').innerText()
 await p.waitForFunction(n=>+document.querySelector('.ring h3').textContent>=n+6,a.total,{timeout:10000})
 const b=await read()
 assert.equal(detail,await p.locator('.overlay .liveinfo').innerText())
 assert.equal(b.ids[0]-a.ids[0],b.total-a.total)
 assert.notEqual(a.time,b.time)
 assert.deepEqual(b.ids,b.ids.map((_,i)=>b.ids[0]-i))
 console.log(a,b)
}finally{await browser.close()}
