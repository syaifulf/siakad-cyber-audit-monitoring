import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const server=spawn('.venv/Scripts/python.exe',['-m','uvicorn','main:app','--port','18765'],{windowsHide:true,env:{...process.env,MODE:'demo',DATABASE_URL:'sqlite:///file:resettest?mode=memory&cache=shared&uri=true'}})
let b
try{
 await new Promise((resolve,reject)=>{server.stderr.on('data',s=>{if(s.toString().includes('Uvicorn running'))resolve()});server.once('exit',()=>reject(Error('server unavailable')))})
 b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage()
 p.setDefaultTimeout(6000)
 await p.goto('http://127.0.0.1:18765')
 await p.locator('tr[data-event]').first().waitFor()
 p.once('dialog',d=>d.accept())
 await p.getByText('Reset Simulasi',{exact:false}).click()
 await p.waitForFunction(()=>document.querySelector('.ring h3').textContent==='0')
 await p.reload()
 await p.locator('.ring h3').waitFor()
 assert.equal(await p.locator('.ring h3').textContent(),'0')
 assert.equal(await p.locator('tr[data-event]').count(),0)
 assert.equal(await p.locator('.countries button').count(),0)
 await p.locator('section label select').selectOption('Campuran')
 await p.locator('tr[data-event]').first().waitFor()
 console.log('PASS reset, reload, resume')
}finally{await b?.close();server.kill()}
