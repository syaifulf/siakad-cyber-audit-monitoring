import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({viewport:{width:1440,height:940}})
p.setDefaultTimeout(6500)
p.on('pageerror',console.error)
await p.goto('http://127.0.0.1:8765')
await p.locator('canvas').waitFor()
await p.locator('td button').first().click()
await p.locator('.overlay').waitFor()
await p.locator('.overlay .row button').first().click()
await p.getByLabel('Ganti tema').click()
for(const button of await p.locator('aside button').all()){await button.click();console.log(await p.locator('h1').innerText())}
await p.locator('aside button').first().click()
await p.setViewportSize({width:390,height:844})
await p.waitForTimeout(450)
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390))
console.log('OK')
}finally{await b.close()}
