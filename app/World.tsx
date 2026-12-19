import React,{useEffect,useRef,useState} from 'react'
import * as ec from 'echarts'

const places:[string,number,number][]=[
 ['Indonesia',124.8,1.5],['Amerika Serikat',-100,39],['Brasil',-51,-11],
 ['Jerman',10,51],['India',79,22],['Jepang',138,36],['Australia',135,-25],
 ['Kanada',-109,57],['Afrika Selatan',25,-29],['Tiongkok',104,35],
 ['Argentina',-64,-35],['Mesir',30,27]]
export function locationFor(ip:string){
 const octets=ip.split('.').map(Number)
 return places[(octets[3]+octets[0])%places.length]
}
export const attackColors=(dark:boolean)=>dark?['#ff647c','#ffbf47','#bf9aff','#22e5d3']:['#d41b48','#b45b00','#6735db','#008479']
const server=[106.8456,-6.2088]
type Point={ip:string,type:number,t:number,amount:number}
export default function World({events,paused,now,names,dark,demo,stamp,online}:{
 events:Point[],paused:boolean,now:number,names:string[],dark:boolean,demo:boolean,stamp:string,online:boolean
}){
 const ref=useRef<HTMLDivElement>(null)
 const [ready,setReady]=useState(0),[selected,select]=useState('')
 const [size,resizeMap]=useState(0)
 const [motion,setMotion]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 const palette=attackColors(dark)
 const chart=useRef<ec.ECharts|null>(null)
 const groups=places.map(([name,x,y])=>{
  const hits=events.filter(e=>locationFor(e.ip)[0]===name).sort((a,b)=>b.t-a.t)
  const counts=names.map((_,i)=>hits.filter(e=>e.type===i).reduce((s,e)=>s+e.amount,0))
  return {name,value:[x,y,counts.reduce((a,b)=>a+b,0)],counts,hits}
 }).filter(g=>g.hits.length).sort((a,b)=>b.value[2]-a.value[2])
 const active=groups.find(g=>g.name===selected)??groups[0]
 useEffect(()=>{
  let disposed=false
  fetch('/world.json').then(r=>r.json()).then(data=>{
   if(disposed)return
   ec.registerMap('earth',data)
   setReady(1)
  }).catch(()=>setReady(-1))
  return ()=>{disposed=true}
 },[])
 useEffect(()=>{
  if(ready!==1)return
  const c=chart.current=ec.init(ref.current!)
  const resize=new ResizeObserver(()=>{c.resize();resizeMap(v=>v+1)});resize.observe(ref.current!)
  c.on('click','series.scatter',p=>select(p.name))
  return ()=>{resize.disconnect();c.dispose()}
 },[ready])
 useEffect(()=>{
  if(!chart.current)return
  chart.current.setOption({animation:false,
   geo:{map:'earth',left:'2%',right:'2%',top:'5%',bottom:'5%',silent:true,
    itemStyle:{areaColor:dark?'#405975':'#c5d7e7',borderColor:dark?'#182b40':'#f6fbff',borderWidth:.6}},
   tooltip:{trigger:'item',renderMode:'richText',formatter:(p:any)=>[p.name+' · '+p.data.value[2]+' deteksi',...names.map((n,i)=>n+'  '+p.data.counts[i]),'IP terakhir  '+p.data.hits[0].ip].join('\n')},
   series:[{type:'scatter',coordinateSystem:'geo',symbolSize:(v:number[])=>Math.min(44,12+Math.sqrt(v[2])*3),
    itemStyle:{borderColor:'#fff',borderWidth:1.5,opacity:.96},
    label:{show:true,formatter:(p:any)=>String(p.data.value[2]),color:'#fff',fontWeight:700,fontSize:10},
    data:groups.map(g=>({...g,itemStyle:{color:g===active?'#c53d50':'#087d79'}}))}]
  })
 },[ready,events,dark,selected])
 const project=(point:number[])=>chart.current!.convertToPixel({geoIndex:0},point) as number[]
 const target=size&&chart.current?project(server):null
 const routes=target&&groups.flatMap(g=>g.counts.map((count,i)=>{
  if(!count||!g.hits.some(e=>e.type===i&&now-e.t<10))return null
  const [x,y]=project(g.value.slice(0,2)),[tx,ty]=target
  const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)
  const bend=(i-1)*Math.min(32,len*.31)+Math.min(64,len*.26)
  const cx=(x+tx)/2+dy/len*bend,cy=Math.max(6,(y+ty)/2-dx/len*bend)
  const offset=Math.min(.42,(6+Math.min(16,Math.sqrt(g.value[2])*1.5))/Math.hypot(cx-x,cy-y)/2)
  const path='M '+(x+offset*(2*(cx-x)+offset*(x-2*cx+tx)))+' '+(y+offset*(2*(cy-y)+offset*(y-2*cy+ty)))+' Q '+(cx+offset*(tx-cx))+' '+(cy+offset*(ty-cy))+' '+tx+' '+ty
  return <g key={g.name+i} data-route={names[i]} color={palette[i]}>
   <path d={path} stroke="currentColor" strokeWidth="1.8" opacity=".8" fill="none"/>
   {motion&&online&&!paused&&<g fill="currentColor"><path d="M 4 0 L -6 -3.5 L -4 0 L -6 3.5 Z" stroke="white" strokeWidth=".65"/>
    <animateMotion path={path} dur={1.1+Math.min(2,len/210)+'s'} rotate="auto" repeatCount="indefinite"/></g>}
  </g>
 }))
 return <article className="mb-5">
 <div className="row"><h2>Peta asal IP serangan</h2><b>{demo?events.reduce((s,e)=>s+e.amount,0)+' deteksi':'Lokasi belum tersedia'}</b></div>
 <p className="mt-1 mb-4">{demo?'Lokasi simulasi · ':''}Kumulatif hingga {stamp} WIB · {paused?'Dijeda':online?'Per sampel':'Data terakhir, koneksi terputus'}</p>
 <div className="world-layout"><div>
 <div className="row mb-3">
 {names.map((name,i)=><span key={name} className="flex items-center gap-2"><i style={{background:palette[i]}}/>{name}</span>)}
 <button disabled={!online} onClick={()=>setMotion(!motion)}>{motion?'Jeda animasi':'Putar animasi'}</button>
 </div>
 <div className="world-map relative">
 <div ref={ref} className="absolute inset-0">{ready<0?'Peta gagal dimuat':ready===0?'Memuat peta…':null}</div>
 {target&&<svg className="absolute inset-0 pointer-events-none" width="100%" height="100%" aria-label="Arah deteksi menuju server simulasi Jakarta">
 {routes}
 <g transform={'translate('+target.join(' ')+')'}>
 <circle r="7" fill="#082c52" stroke="#fff" strokeWidth="2"/>
 <circle r="3" fill="#4cfbe2"/>
 <text y="21" textAnchor="middle" fontSize="11" fontWeight="700" fill={dark?'white':'#10243e'} stroke={dark?'#16253a':'white'} strokeWidth="3" paintOrder="stroke">Jakarta</text>
 </g></svg>}
 </div>
 <p className="mt-2">Tujuan simulasi · Jakarta, Indonesia. Garis menunjukkan 10 detik terakhir. Angka negara bersifat kumulatif. Peta Natural Earth.</p>
 {active&&<div className="liveinfo"><b>{active.name}</b> · IP terakhir {active.hits[0].ip} · {names[active.hits[0].type]} · {new Date(active.hits[0].t*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Jakarta'})} WIB</div>}
 </div><div className="countries"><h2>Deteksi per negara</h2>
 {!active&&<p className="mt-3">{demo?'Tidak ada deteksi dalam jendela ini.':'Metrik agregat tidak memuat IP atau negara sumber.'}</p>}
 {groups.map(g=><button key={g.name} aria-pressed={g===active} onClick={()=>select(g.name)}>
 <div className="row"><b>{g.name}</b><b>{g.value[2]}</b></div>
 <p>{names.map((n,i)=>g.counts[i]?n+' × '+g.counts[i]:'').filter(Boolean).join(' · ')}</p>
 </button>)}</div></div></article>
}



