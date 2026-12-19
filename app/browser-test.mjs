import {preview} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const config=JSON.parse(readFileSync('../vercel.json','utf8'))
const headers=Object.fromEntries(config.headers[0].headers.map(h=>[h.key,h.value]))
const server=await preview({build:{outDir:'dist-browser'},preview:{host:'127.0.0.1',headers,port:4179}})
let browser
try{
  browser=await chromium.launch({channel:'chrome'})
  const p=await browser.newPage({viewport:{width:1440,height:960}})
  p.setDefaultTimeout(8000)
  const errors=[]
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  p.on('request',r=>{if(r.url().includes('/api/'))errors.push(r.url())})
  const nav=i=>p.locator('aside button').nth(i).click()
  await p.goto(server.resolvedUrls.local[0])
  await p.locator('tr[data-event]').first().waitFor()
  await p.locator('.absolute.inset-0 canvas').first().waitFor()
  await p.locator('section label select').selectOption('Eksfiltrasi nilai')
  await p.locator('tr[data-event]').filter({hasText:'Eksfiltrasi'}).first().waitFor()
  await p.locator('button.primary').filter({hasText:'Jeda'}).click()
  await p.locator('tr[data-event] button').first().click()
  await p.getByText('Ambil insiden').click()
  await p.locator('tr[data-event]').first().getByText('Diproses').waitFor()
  for(let i=1;i<=10;i++){
    await nav(i)
    if(i===10)assert.equal(await p.locator('tbody tr').count(),7)
    for(const fmt of i===8?['PDF','XLSX']:i===9?['CSV']:[]){
      const [file]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:new RegExp(fmt)}).click()])
      const data=readFileSync(await file.path())
      assert(data.length>100)
      assert(data.toString('utf8',0,25).includes({PDF:'%PDF',XLSX:'PK',CSV:'UTC'}[fmt]))
      console.log(fmt,data.length)
    }
  }
  await nav(0)
  p.on('dialog',d=>d.accept())
  await p.locator('.reset-demo').click()
  await p.locator('tr[data-event]').first().waitFor({state:'detached'})
  await p.getByLabel('Identitas demo').selectOption('3')
  await p.locator('.reset-demo').waitFor({state:'detached'})
  await p.setViewportSize({width:390,height:844})
  await p.locator('h1').waitFor()
  assert.deepEqual(errors,[])
  console.log('Browser simulation OK')
}finally{
  await browser?.close()
  server.httpServer.close()
}
