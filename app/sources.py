import os, time, random, math
from collections import deque
import httpx

MODE = os.getenv("MODE", "demo")
if MODE not in ("demo", "staging"):
    raise RuntimeError("MODE invalid")

fields = ["cpu","ram","disk","rps","latency","errors","failed","out"]
scenarios = ["Campuran","Normal","Lonjakan trafik","Login gagal","Ekspor besar","Eksfiltrasi nilai"]
history = deque(maxlen=120)
scenario = 0

def simulate(t, k):
    rng = random.Random(t)
    if not k:
        k = rng.choices([2,3,4], weights=[4,3,2])[0]
    r = int(92+28*math.sin(t/8)+rng.uniform(-16,16))+290*(k==2)
    return dict(t=t,cpu=round(17+r*.18,1),ram=round(51+r*.04,1),disk=43,
                rps=r,latency=round(40+r*.44),errors=3.4 if k==2 else 0.1,
                failed=12 if k==3 else rng.choices([0,1,2,3],[80,15,4,1])[0],out=210 if k==5 else 145 if k==4 else round(rng.triangular(0,18,2),1),grades=k==5)

async def read_source():
    if MODE=="demo":
        return simulate(time.time(),scenario)
    # Recording rules on a restricted internal Prometheus instance.
    async with httpx.AsyncClient(timeout=4,trust_env=False) as client:
        response=await client.get(os.environ["PROM_URL"]+"/api/v1/query",
            params={"query":'{__name__=~"siakad_('+ '|'.join(fields+["heartbeat"]) +')"}'})
        response.raise_for_status()
        result=response.json()["data"]["result"]
    values={x["metric"]["__name__"][7:]:float(x["value"][1]) for x in result}
    if abs(time.time()-values.pop("heartbeat"))>60 or len(result)!=len(fields)+1 or set(values)!=set(fields) or not all(math.isfinite(v) and v>=0 for v in values.values()):
        raise ValueError("Incomplete series")
    return dict(t=int(time.time()),**values)

def detect(x):
    return [(scenarios[k],f"{x[key]} {unit}") for k,key,limit,unit in
            [(2,"rps",200,"req/s"),(3,"failed",6,"gagal/s"),(5 if x.get("grades") else 4,"out",80,"MB/s")] if x[key]>=limit]


