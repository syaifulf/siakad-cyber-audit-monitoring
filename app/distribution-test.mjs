import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 await page.goto('http://127.0.0.1:8765/')
 await page.locator('.world-map canvas').waitFor()
 async function check(){
  const state=await page.evaluate(()=>{
   const sum=(selector,extract)=>Array.from(document.querySelectorAll(selector)).reduce((n,e)=>n+Number(extract(e)),0)
   return {
    ring:Number(document.querySelector('.ring h3').textContent),
    cards:sum('[data-live]',e=>e.dataset.live),
    countries:sum('.countries button .row b:last-child',e=>e.textContent),
    routes:document.querySelectorAll('[data-route]').length
   }
  })
  assert.equal(state.cards,state.ring)
  assert.equal(state.countries,state.ring)
  console.log(state)
  return state.ring
 }
 const a=await check()
 await page.waitForFunction(n=>Number(document.querySelector('.ring h3').textContent)>=n+33,a,{timeout:26000})
 const b=await check()
 await page.reload()
 await page.locator('.world-map canvas').waitFor()
 assert(await check()>=b)
}finally{await browser.close()}
