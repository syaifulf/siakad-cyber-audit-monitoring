"""Analisis demonstrasi. Tidak ada tindakan jaringan."""
import time
from functools import lru_cache
from sklearn.ensemble import IsolationForest
import sources as src

def vector(x):
    # Maximum normalized load preserves isolated spikes in a single channel.
    return [max(x["rps"]/140, x["failed"]/5, x["out"]/18)]

@lru_cache(maxsize=1)
def model():
    baseline=[vector(src.simulate(i,1)) for i in range(3000)]
    return IsolationForest(n_estimators=64,contamination=.01,random_state=42).fit(baseline)

def empty():
    return dict(start=0,events=0,requests=0,anomalies=0,ml=0,ms=0,blocked={},ips={},
                levels=[0]*3,kinds=[0]*4,feed=[],risks=[],trend=[],last=None)

def assess(stats,x,hits,speed):
    estimator=model()
    start=time.perf_counter()
    margin=float(estimator.decision_function([vector(x)])[0])
    elapsed=(time.perf_counter()-start)*1000
    t=x["t"]
    stats["start"]=stats["start"] or t
    stats["events"]+=1
    stats["requests"]+=x["rps"]/speed
    stats["ms"]+=elapsed
    stats["ml"]+=int(margin<0)
    anomaly=bool(hits or margin<0)
    x["anomaly"]=anomaly
    stats["anomalies"]+=int(anomaly)
    minute=int(t//60)*60
    if not stats["trend"] or stats["trend"][-1][0]!=minute:
        stats["trend"].append([minute,0,0])
        stats["trend"]=stats["trend"][-60:]
    stats["trend"][-1][1]+=1
    stats["trend"][-1][2]+=int(anomaly)
    risk=35 if margin<0 else 0
    for name,proof in hits:
        i=src.scenarios.index(name)-2
        ratio=float(proof.split()[0])/[200,6,80,80][i]
        severity=int(ratio>=1.5)+int(ratio>=2)
        risk=max(risk,[45,70,90][severity]+5*int(margin<0))
        ip=["192.0.2.","198.51.100.","203.0.113.","192.0.2."][i]+str(1+int(t//10)%254)
        stats["ips"][ip]=stats["ips"].get(ip,0)+1
        stats["levels"][severity]+=1
        stats["kinds"][i]+=1
        if severity>0:
            stats["blocked"][ip]=True
        stats["feed"].insert(0,dict(t=t,kind=i,ip=ip,risk=risk,level=severity,
            zone="Kampus" if int(ip.split(".")[-1])%4==0 else "Eksternal",
            proof=proof,rps=x["rps"],failed=x["failed"],out=x["out"],
            action=["Tinjau","Simulasi blokir","Simulasi blokir + eskalasi"][severity],
            ml=margin<0))
    stats["feed"]=stats["feed"][:50]
    stats["risks"]=(stats["risks"]+[risk])[-100:]
    stats["last"]=dict(risk=risk,margin=round(margin,4),ms=round(elapsed,2))

def public(s):
    n=s["events"]
    score=None
    if n:
        score=round(100-sum(s["risks"])/len(s["risks"]))
    return {**s,"requests":round(s["requests"]),"score":score,
            "avg":round(s["ms"]/max(n,1),2),"blocked":len(s["blocked"]),
            "ips":sorted(s["ips"].items(),key=lambda x:-x[1])[:10]}


