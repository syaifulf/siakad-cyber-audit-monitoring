import asyncio, os, time, io, json
from contextlib import asynccontextmanager
from typing import Literal
from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.responses import StreamingResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel
from sqlalchemy import BigInteger, Float, create_engine, MetaData, Table, Column, Integer, String, select
from openpyxl import Workbook
from reportlab.pdfgen.canvas import Canvas
import sources as src
import insights, csv

demo=src.MODE=="demo"
db=create_engine(os.environ.get("DATABASE_URL","sqlite:///demo.db") if demo else os.environ["DATABASE_URL"])
meta=MetaData()
def table(name,keys):
    return Table(name,meta,Column("id",Integer,primary_key=True),Column("t",Integer),*[Column(k,String) for k in keys.split()])
cases=table("cases","name proof status owner category")
audit=table("audit","actor action")
users=table("users","name role")
roles=["Admin","Analis","Pengamat"]
online=False
totals=Table("detection_totals",meta,Column("id",Integer,primary_key=True),
    Column("kind",Integer),Column("amount",BigInteger),Column("t",Float(53)),
    Column("reading",Float),Column("started",Float(53)))

recent=Table("recent_detections",meta,Column("event_id",Integer,primary_key=True),
    Column("case_id",Integer),Column("t",Float(53)),Column("proof",String))

analytics=Table("demo_analytics",meta,Column("id",Integer,primary_key=True),Column("payload",String))
speed=2
running=True

def stats(c):
    raw=c.scalar(select(analytics.c.payload).where(analytics.c.id==1))
    return json.loads(raw) if raw else insights.empty()

def log(c,actor,action):
    c.execute(audit.insert().values(t=int(time.time()),actor=actor,action=action))

def ingest(c,x):

    hits=src.detect(x)
    if demo:
        record=stats(c)
        insights.assess(record,x,hits,speed)
        payload=json.dumps(record)
        if not c.execute(analytics.update().where(analytics.c.id==1).values(payload=payload)).rowcount:
            c.execute(analytics.insert().values(id=1,payload=payload))
    for name,proof in hits:
        kind=src.scenarios.index(name)-2
        # One bucket per type and simulated country. Same IP rotation as source() in the UI.
        bucket=kind*12+((int(x["t"]//10)%254)%12 if demo else 0)
        values=dict(t=x["t"],reading=x[("rps","failed","out","out")[kind]])
        changed=c.execute(totals.update().where(totals.c.id==bucket).values(amount=totals.c.amount+1,**values))
        if not changed.rowcount:
            c.execute(totals.insert().values(id=bucket,kind=kind,amount=1,started=x["t"],**values))
        case_id=c.scalar(select(cases.c.id).where(
            cases.c.name==name,cases.c.t>x["t"]-60).order_by(cases.c.id.desc()).limit(1))
        if case_id is None:
            case_id=c.execute(cases.insert().values(t=int(x["t"]),name=name,proof=proof,
                status="Baru",owner="-",category="Deteksi")).inserted_primary_key[0]
        c.execute(recent.insert().values(case_id=case_id,t=x["t"],proof=proof))
        keep=select(recent.c.event_id).order_by(recent.c.event_id.desc()).limit(5)
        c.execute(recent.delete().where(recent.c.event_id.not_in(keep)))

async def collect():
    global online
    while True:
        if demo and not running:
            await asyncio.sleep(.1)
            continue
        started=time.monotonic()
        try:
            x=await src.read_source()
            with db.begin() as c: ingest(c,x)
            src.history.append(x)
            online=True
        except Exception:
            online=False
        await asyncio.sleep(max(.01,1/speed-time.monotonic()+started) if demo else 10)

@asynccontextmanager
async def lifespan(app):
    global speed,running
    speed,running=2,True
    meta.create_all(db)
    now=int(time.time())
    if demo:
        insights.model()
        with db.begin() as c:
            if not c.scalar(select(users.c.id)):
                for name,role in zip(["Admin Demo","Rina","Budi"],roles):
                    c.execute(users.insert().values(name=name,role=role,t=now))
                for name,p in [("Pembaruan OS tertunda","web-01"),("Sertifikat mendekati kedaluwarsa","api-01")]:
                    c.execute(cases.insert().values(t=now,name=name,proof=p,status="Baru",owner="-",category="Kerentanan"))
                log(c,"Sistem","Inisialisasi simulasi")
            saved=c.scalar(select(audit.c.action).where(
                audit.c.action.like("reset #0 - %") | audit.c.action.like("scenario #0 - %")
            ).order_by(audit.c.id.desc()).limit(1))
            if saved and saved.split(" - ")[-1] in src.scenarios:
                src.scenario=src.scenarios.index(saved.split(" - ")[-1])
    src.history.clear()
    task=asyncio.create_task(collect())
    yield
    task.cancel()

app=FastAPI(lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware,allowed_hosts=os.getenv("HOSTS","localhost,127.0.0.1,testserver").split(","))

def identity(request:Request):
    if demo:
        with db.connect() as c:
            uid=request.headers.get("x-demo","1")
            if uid not in ("1","2","3"):raise HTTPException(401)
            row=c.execute(select(users).where(users.c.id==int(uid))).first()
            if row:return row.name,row.role
    else:
        import jwt
        try:
            claims=jwt.decode(request.headers["authorization"].removeprefix("Bearer "),os.environ["PUBLIC_KEY"].replace("\\n","\n"),algorithms=["RS256"],issuer=os.environ["ISSUER"],audience="siakad",options={"require":["exp","sub"]})
            if claims["role"] in roles and claims["acr"]==os.environ["MFA_ACR"]:
                return claims["sub"],claims["role"]
        except (KeyError,jwt.InvalidTokenError):pass
    raise HTTPException(401)

def snapshot(user):
    with db.connect() as c:
        def rows(tab,n):
            return [dict(r) for r in c.execute(select(tab).order_by(tab.c.id.desc()).limit(n)).mappings()]
        query=select(recent.c.event_id,recent.c.t,recent.c.proof,cases.c.id,cases.c.name,
                     cases.c.status,cases.c.owner).join(cases,recent.c.case_id==cases.c.id
                     ).order_by(recent.c.event_id.desc())
        return dict(speed=speed,running=running,analytics=insights.public(stats(c)) if demo else None,latest=[dict(r) for r in c.execute(query).mappings()],totals=rows(totals,48),mode=src.MODE,online=online,metrics=list(src.history),cases=rows(cases,200),
            audit=rows(audit,100) if user[1]=="Admin" else [],users=rows(users,20) if demo else [],
            me=user,scenario=src.scenario,options=src.scenarios)

@app.get("/api/feed")
async def feed(user=Depends(identity)):
    async def stream():
        # bounded stream for periodic reauthentication
        for _ in range(60 if demo else 15):
            yield "data: "+json.dumps(snapshot(user))+"\n\n"
            await asyncio.sleep(1/speed if demo else 2)
    return StreamingResponse(stream(),media_type="text/event-stream",headers={"Cache-Control":"no-store","X-Accel-Buffering":"no"})

class Change(BaseModel):
    kind:Literal["scenario","case","role","reset","speed","run"]
    id:int
    value:str

@app.post("/api/change")
async def change(body:Change,user=Depends(identity)):
    global speed,running
    name,role=user
    if role=="Pengamat" or (body.kind!="case" and (role!="Admin" or not demo)):raise HTTPException(403)
    with db.begin() as c:
        if body.kind=="reset" and body.id==0 and body.value=="Normal":
            c.execute(analytics.delete())
            c.execute(recent.delete())
            c.execute(totals.delete())
            c.execute(cases.delete().where(cases.c.category=="Deteksi"))
        elif body.kind=="speed" and body.value in ["1","2","3","4","5"]:
            speed=int(body.value)
        elif body.kind=="run" and body.value in ["on","off"]:
            running=body.value=="on"
        elif body.kind=="scenario" and body.value in src.scenarios:
            src.scenario=src.scenarios.index(body.value)
        elif body.kind=="case" and body.value in ["Diproses","Selesai","Baru"]:
            if not c.execute(cases.update().where(cases.c.id==body.id).values(status=body.value,owner=name)).rowcount:raise HTTPException(404)
        elif body.kind=="role" and body.id in [2,3] and body.value in roles:
            c.execute(users.update().where(users.c.id==body.id).values(role=body.value))
        else:raise HTTPException(422)
        log(c,name,f"{body.kind} #{body.id} - {body.value}")
    if body.kind=="reset":
        src.scenario=1
        src.history.clear()
        src.history.append(src.simulate(time.time(),1))
    return snapshot(user)

@app.get("/api/report/{fmt}")
def report(fmt:Literal["pdf","xlsx","csv"],user=Depends(identity)):
    if user[1]=="Pengamat":raise HTTPException(403)
    data=snapshot(user)
    if fmt=="csv":
        if not demo:raise HTTPException(404)
        output=io.StringIO()
        w=csv.writer(output)
        w.writerow(["UTC","IP simulasi","Zona","Jenis","Bukti","Risiko","Tingkat","Respons simulasi"])
        for e in data["analytics"]["feed"]:
            w.writerow([time.strftime("%Y-%m-%d %H:%M:%S",time.gmtime(e["t"])),e["ip"],e["zone"],src.scenarios[e["kind"]+2],e["proof"],e["risk"],["Sedang","Tinggi","Kritis"][e["level"]],e["action"]])
        with db.begin() as c:log(c,user[0],"Ekspor csv")
        return Response(output.getvalue().encode("utf-8-sig"),media_type="text/csv",headers={"Content-Disposition":"attachment; filename=deteksi.csv","Cache-Control":"no-store"})
    rows=[["ID","Waktu UTC","Temuan","Bukti","Status","PIC"]]
    for x in data["cases"]:
        rows.append([x["id"],time.strftime("%Y-%m-%d %H:%M:%S",time.gmtime(x["t"])),x["name"],x["proof"],x["status"],x["owner"]])
    out=io.BytesIO()
    title="SIAKAD SecOps - "+src.MODE+" - 200 temuan terbaru"
    if demo:
        a=data["analytics"]
        title+=f" | V2: {a['events']} sampel, {a['anomalies']} anomali, {a['levels'][2]} deteksi kritis"
    if fmt=="pdf":
        pdf=Canvas(out,pagesize=(842,595))
        for i,row in enumerate(rows):
            if i%25==0:
                if i:pdf.showPage()
                pdf.drawString(28,560,title)
                pdf.setFont("Helvetica",9)
            for pos,v in zip([28,75,198,400,535,615],row):pdf.drawString(pos,530-i%25*20,str(v)[:40])
        pdf.save()
    else:
        wb=Workbook()
        wb.active.append([title])
        for row in rows:
            wb.active.append(row)
            for cell in wb.active[wb.active.max_row]:
                if cell.data_type=="f":cell.data_type="s"
        for key in "ABCDEF":wb.active.column_dimensions[key].width=32
        wb.save(out)
    with db.begin() as c:log(c,user[0],"Ekspor "+fmt)
    return Response(out.getvalue(),headers={"Content-Disposition":"attachment; filename=siakad."+fmt,"Cache-Control":"no-store"})

app.mount("/",StaticFiles(directory="dist",html=True))




