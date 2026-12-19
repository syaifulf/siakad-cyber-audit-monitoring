import {subscribe,changeDemo,reportDemo} from './simulation'
const browserDemo=import.meta.env.MODE==='browser'
import {Intel} from './Intel'
import World,{locationFor,attackColors} from './World'
import React,{useState as state,useEffect as effect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ShieldCheck,LayoutDashboard,Server,ScanLine,ShieldAlert,FolderOpen,History,Users,Bell,FileText,Moon,Sun,Activity,Cpu,MemoryStick,HardDrive,ChevronRight,Menu,X,Download} from 'lucide-react'
import * as ec from 'echarts'
import './style.css'
import './cyber.css'
const pages=['Ringkasan','Kinerja server','Deteksi ancaman','Kerentanan','Insiden','Notifikasi','Jejak audit','Pengguna','Laporan','Analitik risiko','Audit COBIT']
const icons=[LayoutDashboard,Server,ScanLine,ShieldAlert,FolderOpen,Bell,History,Users,FileText,Activity,ShieldCheck]
const labels=['CPU','Memori','Disk','Trafik','Latensi p95','Galat 5xx','Login gagal','Data keluar']
const units=['%','%','%',' req/s',' ms','%','/s',' MB/s']
const keys=['cpu','ram','disk','rps','latency','errors','failed','out']
const colors=['#0fa995','#5677ef','#9774e7','#e8873f']
const clock=(t:number)=>new Date(t*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Jakarta'})
const advice:Record<string,string>={'Eksfiltrasi nilai':'Verifikasi catatan ekspor dan pemilik sesi.','Lonjakan trafik':'Bandingkan trafik dengan jadwal KRS, latensi dan galat 5xx sebelum menyimpulkan DDoS.','Login gagal':'Periksa pola kegagalan lintas akun dan login sukses berikutnya di penyedia identitas.','Ekspor besar':'Cocokkan dengan jadwal ekspor resmi dan izin pemilik data.'}
const attacks:Record<string,string>={'Lonjakan trafik':'DoS / DDoS','Login gagal':'Brute Force','Ekspor besar':'Data Scraping','Eksfiltrasi nilai':'Data akademik'}
const label=(name:string)=>attacks[name]?attacks[name]+' · '+name:name
const signals=[['rps',200,'req/s'],['failed',6,'login gagal/s'],['out',80,'MB keluar/s'],['out',80,'MB nilai/s']] as const
const mitigation:Record<string,string>={
 'Eksfiltrasi nilai':'Cocokkan ekspor nilai dengan izin dan jadwal penerbitan. Eskalasikan akses tanpa otorisasi ke pengelola data.',
 'Lonjakan trafik':'Periksa jadwal KRS dan galat 5xx. Jika trafik tidak sah, batasi laju permintaan di WAF dan koordinasikan penyaringan dengan penyedia jaringan.',
 'Login gagal':'Tinjau login sukses setelah kegagalan. Terapkan jeda bertahap per akun dan wajibkan MFA untuk akses berisiko.',
 'Ekspor besar':'Verifikasi izin dan jadwal ekspor. Batasi kuota unduhan per akun dan tinjau sesi yang mengakses data sensitif.'
}
function source(i:number,t:number,demo:boolean){
 if(!demo||i<0)return 'Tidak tersedia'
 return ['192.0.2.','198.51.100.','203.0.113.','192.0.2.'][i]+(1+Math.floor(t/10)%254)
}
function Level({i,value}:{i:number,value:number}){
 if(i<0)return <>—</>
 const ratio=value/signals[i][1]
 const level=ratio>=2?'Kritis':ratio>=1.5?'Tinggi':'Sedang'
 return <strong className={'risk '+level}>{level}</strong>
}
const when=(t:number)=>new Date(t*1000).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta'})+' '+clock(t)+' WIB'
function Chart({values,field,dark}:any){
 const el=useRef<HTMLDivElement>(null),chart=useRef<ec.ECharts|null>(null)
 effect(()=>{const c=chart.current=ec.init(el.current!);const o=new ResizeObserver(()=>c.resize());o.observe(el.current!);return ()=>{o.disconnect();c.dispose()}},[])
 effect(()=>{chart.current?.setOption({animation:false,grid:{top:18,left:42,right:17,bottom:28},tooltip:{trigger:'axis'},xAxis:{type:'category',boundaryGap:false,data:values.map((v:any)=>clock(v.t)),axisLine:{show:false},axisTick:{show:false},axisLabel:{color:'#8898ad',hideOverlap:true}},yAxis:{type:'value',splitLine:{lineStyle:{color:dark?'#334155':'#e8edf5',type:'dashed'}},axisLabel:{color:'#8898ad'}},series:[{name:labels[field],type:'line',smooth:.22,showSymbol:false,color:'#0aa897',areaStyle:{color:new ec.graphic.LinearGradient(0,0,0,1,[{offset:0,color:'#10b5a959'},{offset:1,color:'#10b5a900'}])},data:values.map((v:any)=>v[keys[field]])},{name:"Anomali",type:"scatter",symbolSize:6,itemStyle:{color:"#ff5277"},data:values.map((v:any)=>v.anomaly?v[keys[field]]:null)}]})},[values,field,dark])
 return <div ref={el} style={{height:242}}/>
}
function precise(t:number){
 return clock(t)+'.'+String(Math.floor(t*1000)%1000).padStart(3,'0')
}
function App(){
 const [picked,pick]=state<any>(null)
 const [d,set]=state<any>(),[page,go]=state(0),[dark,theme]=state(localStorage.theme!=='light'),[error,err]=state(''),[id,login]=state('1'),[field,metric]=state(3),[query,search]=state(''),[status,filter]=state(''),[selected,choose]=state(0),[menu,toggle]=state(false)
 const palette=attackColors(dark)
 const headers={'X-Demo':id}
 effect(()=>{if(browserDemo)return subscribe(id,set)
 let active=true;const controller=new AbortController()
 async function run(){while(active){try{
 const r=await fetch('/api/feed',{headers,signal:controller.signal})
 if(!r.ok)throw Error()
 const stream=r.body!.pipeThrough(new TextDecoderStream()).getReader()
 let buffer=''
 while(active){const {value,done}=await stream.read();if(done)break;buffer+=value
 while(buffer.includes('\n\n')){const i=buffer.indexOf('\n\n');set(JSON.parse(buffer.slice(6,i)));buffer=buffer.slice(i+2);err('')}}
 }catch{if(active)err('Koneksi terputus atau akses ditolak. Mencoba kembali…');await new Promise(r=>setTimeout(r,3000))}}}
 run();return ()=>{active=false;controller.abort()}},[id])
 function nav(i:number){go(i);toggle(false);search('');filter('');choose(0)}
 async function change(kind:string,id:number,value:string){
 if(browserDemo){changeDemo(headers['X-Demo'],kind,id,value);choose(0);return}
 const r=await fetch('/api/change',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({kind,id,value})})
 if(r.ok){set(await r.json());choose(0)}else alert('Perubahan ditolak')}
 async function download(fmt:string){const r=browserDemo?new Response(await reportDemo(id,fmt)):await fetch('/api/report/'+fmt,{headers});if(!r.ok)return alert('Akses ditolak');const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='siakad.'+fmt;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
 if(!d)return <div className="p-10">{error||'Menghubungkan ke SecOps…'}</div>
 const demo=d.mode==='demo',admin=d.me[1]==='Admin',write=d.me[1]!=='Pengamat',last=d.metrics.at(-1),all:any[]=d.cases,alerts=all.filter(x=>x.category==='Deteksi'),fresh=all.filter(x=>x.status==='Baru'),ticket=all.find(x=>x.id===selected),current=selected&&page===0&&picked?{...picked,status:ticket?.status??picked.status,owner:ticket?.owner??picked.owner}:ticket
 const list:any[]=page===0?(d.latest??[]):(page===2?alerts:page===3?all.filter(x=>x.category==='Kerentanan'):page===5?fresh:all).filter(x=>(!status||x.status===status)&&[label(x.name),x.owner,x.proof,x.id].join(' ').toLowerCase().includes(query.toLowerCase()))
 const counts=d.options.slice(2).map((n:string)=>alerts.filter(x=>x.name===n).length)
 const buckets:{t:number,kind:number,amount:number,reading:number,started:number}[]=d.totals??[]
 const samples=signals.map((_,i)=>buckets.filter(v=>v.kind===i).sort((a,b)=>a.t-b.t))
 const liveCounts=samples.map(a=>a.reduce((n,b)=>n+b.amount,0))
 const since=Math.min(...buckets.map(v=>v.started))
 const total=liveCounts.reduce((a,b)=>a+b,0)
 const indexOf=(x:any)=>d.options.indexOf(x.name)-2
 let end=0
 return <div className={dark?'dark shell':'shell'}>
 <aside className={menu?'open':''}><strong><ShieldCheck size={32}/>SIAKAD <span>SecOps</span><sup>2.0</sup></strong>
 {pages.map((p,i)=>{const Icon=icons[i];return (i===6&&!admin||(i===7||i>=9)&&!demo)?null:<React.Fragment key={i}>{[0,2,6].includes(i)&&<small>{i===0?'PEMANTAUAN':i===2?'KEAMANAN':'ADMINISTRASI'}</small>}<button className={page===i?'active':''} onClick={()=>nav(i)}><Icon/>{p}{i===5&&<b>{fresh.length}</b>}</button></React.Fragment>})}
 <div className="mt-auto"><small>SESI {demo?'SIMULASI':'STAGING'}</small>{demo?<select aria-label="Identitas demo" value={id} onChange={e=>{login(e.target.value);set(undefined);nav(0)}}>{d.users.map((u:any)=><option value={u.id} key={u.id}>{u.name} · {u.role}</option>)}</select>:d.me.join(' · ')}</div></aside>
 <main><header><button className="lg:hidden" onClick={()=>toggle(!menu)}><Menu/></button><span>{browserDemo?'SIMULASI BROWSER':demo?'SIMULASI':'STAGING'}</span><p className="mr-auto">{demo?'siakad-web-01':'SIAKAD'}</p><button aria-label="Ganti tema" onClick={()=>{theme(!dark);localStorage.theme=dark?'light':'dark'}}>{dark?<Sun/>:<Moon/>}</button><button aria-label="Notifikasi" onClick={()=>nav(5)}><Bell/></button><b className="avatar">{d.me[0][0]}</b></header>
 <section><div className="row mb-6"><div><h1>{pages[page]}</h1><p>{error||(!d.running?'Ⅱ Dijeda':!d.online?'Sumber tidak tersedia · data terakhir': '● Terhubung')}　{last&&clock(last.t)} WIB</p></div>
 {demo&&admin&&<div className="row controls"><label>Skenario　<select value={d.options[d.scenario]} onChange={e=>change('scenario',0,e.target.value)}>{d.options.map((v:string)=><option key={v} value={v}>{label(v)}</option>)}</select></label><select aria-label="Kecepatan simulasi" value={d.speed} onChange={e=>change('speed',0,e.target.value)}>{[1,2,3,4,5].map(v=><option key={v} value={v}>{v} / detik</option>)}</select><button className="primary" onClick={()=>change('run',0,d.running?'off':'on')}>{d.running?'Ⅱ Jeda':'▶ Mulai'}</button><button className="reset-demo"  onClick={()=>{if(window.confirm('Reset simulasi untuk semua pengguna demo? Total deteksi, temuan serangan, insiden deteksi dan riwayat grafik akan dihapus. Skenario kembali ke Normal. Akun, audit dan contoh kerentanan tetap tersimpan.')) void change('reset',0,'Normal')}}>↺ Reset Simulasi</button></div>}</div>
 {demo&&<Intel d={d} page={page} download={download} write={write}/>}
 {(page===0||page===2)&&<div className="mb-5">
 <div className="row mb-3"><h2>Indikasi serangan</h2><p>Hitungan sejak reset · perlu verifikasi</p></div>
 <div className="grid md:grid-cols-2 2xl:grid-cols-4 gap-4">{signals.slice(0,demo?4:3).map(([key,limit,unit],i)=>{
 const name=d.options[i+2],available=last&&d.online&&!error,reading=available&&(i<2||Boolean(last.grades)===(i===3))?last[key]:0,hit=available&&reading>=limit
 const latest=samples[i].at(-1)
 return <article key={key} style={{borderTop:'3px solid '+palette[i]}}>
 <div className="row"><h2>{attacks[name]}</h2><b style={{color:hit?(dark?'#ffa4ad':'#b22a48'):'var(--muted)',fontSize:12}}>{!available?'Data tidak tersedia':hit?'Terindikasi':'Di bawah ambang'}</b></div>
 <p className="my-3">{name} · {available?reading:'—'} / {limit} {unit}</p>
 <div className="liveinfo">
 {latest?<><div className="row"><b>Ancaman terakhir</b><Level i={i} value={latest.reading}/></div>
 <div>IP sumber {demo?'(simulasi)':''} <b>{source(i,latest.t,demo)}</b>{demo&&" · "+locationFor(source(i,latest.t,true))[0]}</div>
 <div>{when(latest.t)} · {latest.reading} {unit}</div></>:<p>{available?'Belum ada deteksi.':'Tidak ada sampel deteksi tersedia.'}</p>}
 </div>
 <p className="mb-2" data-live={liveCounts[i]}>{liveCounts[i]} deteksi kumulatif</p><b>Mitigasi</b><p className="mt-1 mb-3 leading-relaxed">{mitigation[name]}</p>
 <button onClick={()=>{nav(2);search(name)}}>{counts[i]} insiden dalam riwayat <ChevronRight/></button></article>
 })}</div></div>}
 {page<2&&<><div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">{keys.slice(0,page?8:4).map((key,i)=>{const Icon=[Cpu,MemoryStick,HardDrive,Activity][i%4],color=colors[i%4];return <article key={key} onClick={()=>metric(i)} className="cursor-pointer"><div className="row"><p>{labels[i]}</p><Icon color={color}/></div><h3>{last?last[key]:'—'}<small>{units[i]}</small></h3><div className="track"><div style={{background:color,width:Math.min(100,(last?.[key]||0)/[1,1,1,5,5,1,.2,2][i])+'%'}}/></div></article>})}</div>
 <div className="grid xl:grid-cols-[2fr_1fr] gap-5 mb-5"><article><div className="row"><h2>Aktivitas server</h2>{demo&&<p>🔴 Anomali</p>}<select value={field} onChange={e=>metric(+e.target.value)}>{labels.map((v,i)=><option key={v} value={i}>{v} ({units[i].trim()})</option>)}</select></div><Chart field={field} values={d.metrics} dark={dark}/></article>
 <article><div className="row"><h2>Distribusi deteksi</h2><b data-session="total" style={{color:"var(--accent)"}}>Kumulatif</b></div><p className="mt-1">{total?"Sejak "+when(since):"Menunggu deteksi pertama"}</p><div className="ring" style={{background:total?'conic-gradient('+liveCounts.map((v:number,i:number)=>{let start=end;end+=360*v/total;return palette[i]+' '+start+'deg '+end+'deg'}).join(',')+')':'#aab4bf'}}><div><h3 style={{fontSize:total>999999?15:total>9999?21:28}}>{total}</h3><p>deteksi</p></div></div>{liveCounts.map((n:number,i:number)=><div className="row mt-2" key={i}><i style={{background:palette[i]}}/><p className="mr-auto">{attacks[d.options[i+2]]}</p><b>{n} · {total?Math.round(n*100/total):0}%</b></div>)}<p className="mt-3">{demo?"Simulasi "+d.speed+" sampel/detik. ":""}Total tersimpan di server.</p></article></div></>}
 {(page===0||page===2)&&<World now={last?.t??0} demo={demo} dark={dark} names={d.options.slice(2,demo?6:5).map((n:string)=>attacks[n])} stamp={last?clock(last.t):'—'} online={d.online&&!error} paused={!d.running} events={demo?samples.flatMap((a,i)=>a.map((v:any)=>({ip:source(i,v.t,true),type:i,t:v.t,amount:v.amount}))):[]}/>}
 {page!==1&&page<=5&&<article><div className="row mb-4"><h2>{page===0?'Temuan terbaru':list.length+' temuan'}</h2>{page===0?<button onClick={()=>nav(4)}>Semua insiden <ChevronRight/></button>:<div className="row"><input placeholder="Cari temuan atau PIC" value={query} onChange={e=>search(e.target.value)}/>{page!==5&&<select value={status} onChange={e=>filter(e.target.value)}><option value="">Semua status</option><option>Baru</option><option>Diproses</option><option>Selesai</option></select>}</div>}</div>
 {page===0&&<p className="mb-3">Lima deteksi terakhir · Beberapa deteksi dapat terkait dengan satu insiden.</p>}<div className="overflow-auto"><table><thead><tr>{[page===0?"Insiden":"ID",'Waktu WIB','Temuan',demo?'IP simulasi':'IP sumber','Ancaman','Bukti','Status','PIC',''].map(n=><th key={n}>{n}</th>)}</tr></thead><tbody>{list.slice(0,page?200:5).map(x=><tr key={x.event_id??x.id} data-event={x.event_id}><td>#{x.id}</td><td>{new Date(x.t*1000).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta'})} {page===0?precise(x.t):clock(x.t)}</td><td><b>{label(x.name)}</b></td><td>{indexOf(x)<0?"—":source(indexOf(x),x.t,demo)}</td><td><Level i={indexOf(x)} value={parseFloat(x.proof)}/></td><td>{x.proof}</td><td><span className={x.status}>{x.status}</span></td><td>{x.owner}</td><td><button onClick={()=>{pick(x);choose(x.id)}}>Detail <ChevronRight/></button></td></tr>)}</tbody></table></div>{!list.length&&<p>Belum ada temuan yang sesuai.</p>}</article>}
 {page===6&&admin&&<article>{d.audit.map((a:any)=><div className="line" key={a.id}>{new Date(a.t*1000).toLocaleString('id-ID')} · {a.actor} · {a.action}</div>)}</article>}
 {page===7&&<article><p>Akun simulasi · ganti sesi di bagian bawah menu.</p>{d.users.map((u:any)=><div className="row line" key={u.id}>{u.name}<select disabled={!admin||u.id===1} value={u.role} onChange={e=>change('role',u.id,e.target.value)}><option>Admin</option><option>Analis</option><option>Pengamat</option></select></div>)}</article>}
 {page===8&&<article><h2>Rekap 200 temuan terbaru</h2><p className="my-4">Waktu UTC · bukti, status dan penanggung jawab</p>{write?<div className="flex gap-4">{['pdf','xlsx'].map(f=><button className="primary" key={f} onClick={()=>download(f)}><Download/> {f.toUpperCase()}</button>)}</div>:'Hubungi analis untuk ekspor.'}</article>}
 <p className="mt-5">{browserDemo?'Data sintetis per tab. Muat ulang untuk sesi baru. ? ':demo?'Data sintetis · ':''}Maksimal 200 temuan terbaru · Deteksi sejenis dikelompokkan selama 60 detik.</p></section></main>
 {current&&<div className="overlay"><article><div className="row"><h2>#{current.id} · {label(current.name)}</h2><button onClick={()=>choose(0)}><X/></button></div><p className="my-4">{current.proof} · {current.status} · {current.owner}</p>{indexOf(current)>=0&&<div className="liveinfo"><div>{current.event_id?when(current.t).replace(clock(current.t),precise(current.t)):when(current.t)}</div><div>IP {demo?"simulasi":"sumber"} {source(indexOf(current),current.t,demo)}{demo&&" · "+locationFor(source(indexOf(current),current.t,true))[0]}</div><div>Ancaman <Level i={indexOf(current)} value={parseFloat(current.proof)}/></div><b>Mitigasi</b><p>{mitigation[current.name]}</p></div>}{advice[current.name]||'Verifikasi inventaris aset dan jadwal pemeliharaan bersama administrator.'}{write&&<div className="row mt-5">{['Baru','Diproses','Selesai'].filter(v=>v!==current.status).map(v=><button key={v} className="primary" onClick={()=>change('case',current.id,v)}>{v==='Baru'?'Buka kembali':v==='Diproses'?'Ambil insiden':'Selesaikan'}</button>)}</div>}</article></div>}
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)








