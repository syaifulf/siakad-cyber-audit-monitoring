import forest from './forest.json'

const options=['Campuran','Normal','Lonjakan trafik','Login gagal','Ekspor besar','Eksfiltrasi nilai']
const users=['Admin Demo','Rina','Budi'].map((name,i)=>({id:i+1,name,role:['Admin','Analis','Pengamat'][i]}))
const now=()=>Date.now()/1000
let serial=0, scenario=0, speed=2, running=true
function ticket(name:string,proof:string,t:number,category='Deteksi'){
  return {id:++serial,name,proof,t,category,status:'Baru',owner:'-'}
}
let cases=[ticket('Pembaruan OS tertunda','web-01',now(),'Kerentanan'),ticket('Sertifikat mendekati kedaluwarsa','api-01',now(),'Kerentanan')]
const audit:{id:number,t:number,actor:string,action:string}[]=[]
function log(actor:string,action:string){
  audit.unshift({id:++serial,t:now(),actor,action})
  audit.splice(100)
}
function empty(){
  return {start:0,events:0,requests:0,anomalies:0,ml:0,ms:0,levels:[0,0,0],kinds:[0,0,0,0],
    risks:[] as number[],trend:[] as number[][],feed:[] as any[],last:null as null|{risk:number,margin:number}}
}
let a=empty()
const blocked=new Set<string>(), ips=new Map<string,number>()
const totals=new Map<number,{kind:number,started:number,amount:number,t:number,reading:number}>()
const latest:any[]=[],metrics:any[]=[]

// Each interval has a constant decision function in the one-feature forest.
function marginFor(value:number){
  const x=Math.fround(value)
  let lo=0,hi=forest.edges.length
  while(lo<hi){
    const mid=(lo+hi)>>>1
    if(x<=forest.edges[mid]) hi=mid
    else lo=mid+1
  }
  return forest.scores[lo]
}
function sample(t:number,k:number){
  const random=Math.random
  if(!k){const u=random()*9;k=u<4?2:u<7?3:4}
  const rps=Math.floor(92+28*Math.sin(t/8)+random()*32-16)+(k===2?290:0)
  const f=random(),u=random()
  const failed=k===3?12:f<.8?0:f<.95?1:f<.99?2:3
  const out=k===5?210:k===4?145:+(u<1/9?Math.sqrt(36*u):18-Math.sqrt(288*(1-u))).toFixed(1)
  const kind=rps>=200?0:failed>=6?1:out>=80?(k===5?3:2):-1
  const start=performance.now()
  const margin=marginFor(Math.max(rps/140,failed/5,out/18))
  a.ms+=performance.now()-start
  const ml=margin<0,anomaly=ml||kind>=0
  metrics.push({t,rps,failed,out,grades:k===5,anomaly,cpu:+(17+rps*.18).toFixed(1),ram:+(51+rps*.04).toFixed(1),disk:43,latency:Math.round(40+rps*.44),errors:k===2?3.4:.1})
  if(metrics.length>120)metrics.shift()
  a.start ||= t
  a.events++;a.requests+=rps/speed;a.ml+=+ml;a.anomalies+=+anomaly
  const minute=Math.floor(t/60)*60
  if(a.trend.at(-1)?.[0]!==minute)a.trend.push([minute,0,0])
  if(a.trend.length>60)a.trend.shift()
  const bin=a.trend.at(-1)!
  bin[1]++;bin[2]+=+anomaly
  let risk=ml?35:0
  if(kind>=0){
    const reading=[rps,failed,out,out][kind],ratio=reading/[200,6,80,80][kind]
    const level=ratio>=2?2:ratio>=1.5?1:0
    risk=[45,70,90][level]+5*Number(ml)
    const n=Math.floor(t/10)%254
    const ip=['192.0.2.','198.51.100.','203.0.113.','192.0.2.'][kind]+(n+1)
    ips.set(ip,(ips.get(ip)||0)+1)
    if(level)blocked.add(ip)
    a.levels[level]++;a.kinds[kind]++
    const name=options[kind+2],proof=reading+' '+['req/s','gagal/s','MB/s','MB/s'][kind]
    a.feed.unshift({t,kind,ip,risk,level,zone:(n+1)%4?'Eksternal':'Kampus',proof,rps,failed,out,ml,
      action:['Tinjau','Simulasi blokir','Simulasi blokir + eskalasi'][level]})
    a.feed.splice(50)
    const key=kind*12+n%12,old=totals.get(key)
    totals.set(key,{kind,t,reading,started:old?.started??t,amount:(old?.amount??0)+1})
    let item=cases.find(c=>c.name===name&&c.t>t-60)
    if(!item){
      item=ticket(name,proof,t)
      cases.unshift(item)
      if(cases.length>202)cases.splice(200,cases.length-202)
    }
    latest.unshift({...item,event_id:++serial,t,proof})
    latest.splice(5)
  }
  a.risks.push(risk)
  if(a.risks.length>100)a.risks.shift()
  a.last={risk,margin:+margin.toFixed(4)}
}

function snapshot(user:typeof users[number]){
  const analytics={...a,requests:Math.round(a.requests),blocked:blocked.size,
    ips:[...ips].sort((x,y)=>y[1]-x[1]).slice(0,10),avg:+(a.ms/(a.events||1)).toFixed(3),
    score:a.events?Math.round(100-a.risks.reduce((s,r)=>s+r,0)/a.risks.length):null}
  return {analytics,options,scenario,speed,running,online:true,mode:'demo',me:[user.name,user.role],
    users,audit:user.role==='Admin'?audit:[],metrics:[...metrics],cases,latest,totals:[...totals.values()]}
}

let timer:number,refresh=()=>{}
function schedule(){
  clearTimeout(timer)
  if(running) timer=window.setTimeout(()=>{sample(now(),scenario);refresh();schedule()},1000/speed)
}
export function subscribe(id:string,set:(data:any)=>void){
  if(!metrics.length){
    const t=now()
    for(let i=59;i>=0;i--)sample(t-i/speed,i%4?1:0)
    log('Sistem','Inisialisasi simulasi browser')
  }
  refresh=()=>set(snapshot(users[Number(id)-1]))
  refresh();schedule()
  return ()=>{clearTimeout(timer);refresh=()=>{}}
}
export function changeDemo(uid:string,kind:string,id:number,value:string){
  const user=users[Number(uid)-1]
  if(user.role==='Pengamat'||(kind!=='case'&&user.role!=='Admin'))return
  switch(kind){
    case 'scenario': scenario=options.indexOf(value);break
    case 'run': running=value==='on';schedule();break
    case 'speed': speed=Number(value);schedule();break
    case 'role': if(id>1)users[id-1].role=value;break
    case 'case':
      for(const row of [...cases,...latest])if(row.id===id){row.owner=user.name;row.status=value}
      break
    case 'reset':
      scenario=1;cases=cases.filter(c=>c.category==='Kerentanan')
      metrics.length=latest.length=0;totals.clear();blocked.clear();ips.clear();a=empty()
      sample(now(),1)
      // The baseline point keeps charts visible but is excluded from reset totals.
      a=empty()
      break
  }
  log(user.name,kind+' #'+id+' - '+value);refresh()
}

export async function reportDemo(uid:string,fmt:string){
  const user=users[Number(uid)-1]
  if(user.role==='Pengamat')throw Error('Akses ditolak')
  const utc=(t:number)=>new Date(t*1000).toISOString().slice(0,19).replace('T',' ')
  const rows=[['ID','Waktu UTC','Temuan','Bukti','Status','PIC'],...cases.slice(0,200).map(c=>[String(c.id),utc(c.t),c.name,c.proof,c.status,c.owner])]
  let blob:Blob
  if(fmt==='csv'){
    const data=[['UTC','IP simulasi','Zona','Jenis','Bukti','Risiko','Tingkat','Respons simulasi'],
      ...a.feed.map(e=>[utc(e.t),e.ip,e.zone,options[e.kind+2],e.proof,e.risk,['Sedang','Tinggi','Kritis'][e.level],e.action])]
    blob=new Blob(['\ufeff'+data.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
  }else if(fmt==='xlsx'){
    const {default:write}=await import('write-excel-file/browser')
    blob=await write(rows,{columns:[10,24,40,20,16,20].map(width=>({width}))}).toBlob()
  }else{
    const {PDFDocument}=await import('pdf-lib')
    const doc=await PDFDocument.create()
    for(let i=1;i<rows.length;i+=27){
      const page=doc.addPage([842,595])
      page.drawText('SIAKAD SecOps | Simulasi | '+a.events+' sampel | '+a.anomalies+' anomali',{x:32,y:553,size:15})
      ;[rows[0],...rows.slice(i,i+27)].forEach((row,j)=>row.forEach((text,col)=>
        page.drawText(text,{x:[32,90,225,443,550,650][col],y:520-j*17,size:10})))
    }
    blob=new Blob([await doc.save()],{type:'application/pdf'})
  }
  log(user.name,'Ekspor '+fmt);refresh()
  return blob
}
