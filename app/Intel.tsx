import React from 'react'
import {ShieldCheck,Radio,Timer,ShieldBan,TriangleAlert,Network,BrainCircuit} from 'lucide-react'
const names=['DoS / DDoS','Brute Force','Data Scraping','Eksfiltrasi nilai']
const levels=['Sedang','Tinggi','Kritis']
const fmt=(n:number)=>n.toLocaleString('id-ID')
const time=(n:number)=>new Date(n*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})
export function Intel({d,page,download,write}:any){
 const a=d.analytics
 if(!a)return null
 const n=a.events,rate=n?(100*a.anomalies/n).toFixed(1):'0'
 const dominant=a.kinds.indexOf(Math.max(...a.kinds))
 const sum=a.kinds.reduce((s:number,v:number)=>s+v,0)
 const meta=<p>Analitik v2 · {a.start?'Sejak '+time(a.start)+' WIB':'Belum ada sampel'} · {fmt(n)} sampel</p>
 const summary=<article className="executive mb-5"><h2>Ringkasan manajer audit</h2>{meta}<div className="my-3">{n?<>Dari {fmt(n)} sampel, {fmt(a.anomalies)} ({rate}%) ditandai oleh aturan atau model. {sum?'Deteksi aturan terbanyak adalah '+names[dominant]+' ('+fmt(a.kinds[dominant])+').':'Belum ada aturan terpicu.'} {a.levels[2]>0?'Tinjau '+fmt(a.levels[2])+' deteksi kritis dan bukti tindak lanjutnya.':'Belum ada deteksi kritis.'}</>:'Mulai simulasi untuk melihat ringkasan.'}</div><p>Seluruh respons pemblokiran dan eskalasi disimulasikan. Tidak ada perubahan jaringan.</p></article>
 if(page===0){
 const tone=a.score===null?'#8194b2':a.score>=85?'#22d5c0':a.score>=60?'#ffa929':'#ff526d'
 const metrics=[
 [Network,'Estimasi request',fmt(a.requests),'Perkiraan dari req/s'],
 [Radio,'Anomali',fmt(a.anomalies),rate+'% dari '+fmt(n)+' sampel'],
 [ShieldBan,'IP diblokir',fmt(a.blocked),'Simulasi · IP unik'],
 [TriangleAlert,'Deteksi kritis',fmt(a.levels[2]),'Perlu verifikasi'],
 [BrainCircuit,'Isolation Forest',fmt(a.ml),'Sampel menyimpang'],
 [Timer,'Waktu model',a.avg+' ms','Rata-rata inferensi']]
 return <><div className="intel mb-5"><article className="scorebox"><div className="dial" style={{background:'conic-gradient('+tone+' '+(a.score||0)+'%,var(--border) 0)'}}><div><b style={{color:tone}}>{a.score??'—'}</b><p>/ 100</p></div></div><div><h2>Skor keamanan</h2><p>Risiko terakhir {a.last?.risk??'—'}/100</p><p>Hingga 100 sampel</p></div></article>
 <article className="kpi">{metrics.map(([Icon,k,value,hint]:any)=><div key={k}><p><Icon size={15}/>{k}</p><b>{value}</b><small>{hint}</small></div>)}</article></div><div className="mb-5">{meta}</div></>
 }
 if(page===8)return summary
 if(page===10){
 const controls=[
 ['Perlindungan malware','Log antivirus',null],
 ['Jaringan dan konektivitas','Lonjakan trafik',a.kinds[0]],
 ['Keamanan endpoint','Inventaris dan status perangkat',null],
 ['Identitas dan akses logis','Login gagal berulang',a.kinds[1]],
 ['Akses fisik','Log ruang server',null],
 ['Dokumen sensitif dan perangkat keluaran','Ekspor data nilai',a.kinds[3]],
 ['Pemantauan kejadian keamanan','Sampel anomali',a.anomalies]]
 return <>{summary}<article><h2>COBIT 2019 · DSS05</h2><p className="my-3">Pemetaan indikatif untuk latihan. Jumlah kejadian tidak membuktikan efektivitas kontrol.</p><div className="overflow-auto"><table><thead><tr>{['Praktik','Area','Indikator / bukti','Jumlah','Peninjauan'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{controls.map(([area,evidence,count],i)=><tr key={i}><td>DSS05.0{i+1}</td><td>{area}</td><td>{evidence}</td><td>{count??'—'}</td><td>{count===null?'Belum terukur':count?'Tinjau bukti':'Belum ada temuan'}</td></tr>)}</tbody></table></div></article></>
 }
 if(page!==9)return null
 return <>{meta}<div className="grid md:grid-cols-2 gap-5 my-4"><article><h2>Tingkat ancaman</h2>{levels.map((v,i)=><div key={v} className="mt-4"><div className="row"><span>{v}</span><b>{fmt(a.levels[i])}</b></div><div className="track mt-2"><div style={{background:['#32bde6','#ffa929','#ff486b'][i],width:100*a.levels[i]/Math.max(sum,1)+'%'}}/></div></div>)}
 <h2 className="mt-6">Riwayat anomali</h2><p>Rasio per menit aktif · hingga 60 menit tersimpan</p>
 <div className="heat">{a.trend.map(([t,total,hits]:number[])=><span title={time(t)+' WIB · '+hits+'/'+total} key={t} style={{background:'rgba(255,76,112,'+(.12+.88*hits/total)+')'}}/>)}</div>
 <p>Warna makin pekat saat proporsi anomali meningkat.</p></article>
 <article><h2>10 IP sumber teratas</h2>{!a.ips.length&&<p>Belum ada deteksi.</p>}{a.ips.map(([ip,count]:any)=><div className="row ipline" key={ip}><code>{ip}</code><b>{fmt(count)}</b></div>)}</article></div>
 <article className="mb-5"><h2>Peta risiko · 50 deteksi terakhir</h2><p className="my-3">Frekuensi menurut jenis dan tingkat ancaman</p><div className="overflow-auto"><table><thead><tr><th>Jenis</th>{levels.map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{names.map((v,i)=><tr key={v}><td>{v}</td>{levels.map((l,j)=>{
 const count=a.feed.filter((e:any)=>e.kind===i&&e.level===j).length
 return <td key={l} style={{background:count?'rgba('+['35,186,185','250,164,35','255,66,96'][j]+','+Math.min(.54,.12+count*.025)+')':'transparent'}}>{count}</td>
 })}</tr>)}</tbody></table></div></article>
 <article><div className="row"><h2>50 deteksi aturan terbaru</h2>{write&&<button onClick={()=>download('csv')}>Unduh CSV ↓</button>}</div><p className="my-3">Zona dan tindakan simulasi · IF = Isolation Forest · risiko 0–100</p><div className="overflow-auto"><table><thead><tr>{['Waktu WIB','IP','Zona','Jenis','Req/s','Gagal/s','MB/s','IF','Risiko','Tingkat','Respons'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{a.feed.map((e:any)=><tr key={e.t+'-'+e.kind}>{[time(e.t),e.ip,e.zone,names[e.kind],e.rps,e.failed,e.out,e.ml?'Ya':'Tidak',e.risk,levels[e.level],e.action].map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table></div></article>
 <article className="mt-5"><h2>Cara membaca skor</h2><p className="mt-2">Isolation Forest dilatih dari 3.000 sampel normal sintetis. Masukan model adalah nilai maksimum dari request/s ÷ 140, gagal login/s ÷ 5 dan MB keluar/s ÷ 18. Margin negatif menandakan anomali. Margin terakhir {a.last?.margin??'—'}.</p><p className="mt-2">Risiko sedang 45, tinggi 70, kritis 90. Tambah 5 bila model juga mendeteksi anomali. Anomali model saja bernilai 35. Skor keamanan adalah 100 dikurangi rata-rata risiko hingga 100 sampel. Angka ini hanya indikator simulasi.</p></article></>
}


