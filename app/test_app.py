import os, tempfile, unittest, io
from fastapi.testclient import TestClient
from openpyxl import load_workbook
import main as m
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

class Demo(unittest.TestCase):
    def test_flow(self):
        m.db=create_engine("sqlite://",connect_args={"check_same_thread":False},poolclass=StaticPool)
        with TestClient(m.app) as client:
            viewer={"x-demo":"3"}
            body={"kind":"case","id":1,"value":"Diproses"}
            self.assertEqual(client.post("/api/change",json=body,headers=viewer).status_code,403)
            self.assertEqual(client.get("/api/report/pdf",headers=viewer).status_code,403)
            result=client.post("/api/change",json=body).json()
            self.assertEqual(result["cases"][-1]["status"],"Diproses")
            self.assertTrue(result["audit"])
            self.assertTrue(client.get("/api/report/pdf").content.startswith(b"%PDF"))
            self.assertGreater(load_workbook(io.BytesIO(client.get("/api/report/xlsx").content)).active.max_row,3)
            for k in range(1,5):
                self.assertEqual(len(m.src.detect(m.src.simulate(1,k))),int(k!=1))

    def test_continuous(self):
        m.db=create_engine("sqlite://")
        m.meta.create_all(m.db)
        with m.db.begin() as c:
            for i in range(300):
                m.ingest(c,m.src.simulate(1000+i/2,0))
            m.ingest(c,m.src.simulate(2000,1))
        result=m.snapshot(("test","Admin"))
        self.assertEqual(sum(x["amount"] for x in result["totals"]),300)
        self.assertLess(len(result["cases"]),300)
    def test_latest(self):
        m.db=create_engine("sqlite://")
        m.meta.create_all(m.db)
        with m.db.begin() as c:
            for i in range(12):
                m.ingest(c,m.src.simulate(1000+i/2,2))
            m.ingest(c,m.src.simulate(1006,1))
        result=m.snapshot(("test","Admin"))
        self.assertEqual([r["t"] for r in result["latest"]],[1005.5,1005,1004.5,1004,1003.5])
        self.assertEqual({r["id"] for r in result["latest"]},{result["cases"][0]["id"]})
        self.assertEqual(len(result["cases"]),1)
        self.assertEqual(sum(x["amount"] for x in result["totals"]),12)
    def test_reset(self):
        m.db=create_engine("sqlite://",connect_args={"check_same_thread":False},poolclass=StaticPool)
        with TestClient(m.app) as client:
            body={"kind":"reset","id":0,"value":"Normal"}
            for uid in ("2","3"):
                self.assertEqual(client.post("/api/change",json=body,headers={"x-demo":uid}).status_code,403)
            with m.db.begin() as c:
                m.ingest(c,m.src.simulate(1000,2))
            result=client.post("/api/change",json=body).json()
            self.assertEqual(result["scenario"],1)
            self.assertFalse(result["latest"] or result["totals"])
            self.assertEqual(len(result["users"]),3)
            self.assertEqual(len(result["cases"]),2)
            self.assertEqual(result["audit"][0]["action"],"reset #0 - Normal")
            self.assertTrue(all(not m.src.detect(x) for x in result["metrics"]))
    def test_v2(self):
        m.db=create_engine("sqlite://",connect_args={"check_same_thread":False},poolclass=StaticPool)
        with TestClient(m.app) as client:
            def send(kind,value,uid="1"):
                return client.post("/api/change",headers={"x-demo":uid},json=dict(id=0,kind=kind,value=value))
            self.assertEqual(send("speed","5","2").status_code,403)
            self.assertEqual(send("speed","6").status_code,422)
            self.assertEqual(send("speed","5").json()["speed"],5)
            self.assertFalse(send("run","off").json()["running"])
            send("reset","Normal")
            with m.db.begin() as c:
                for i in range(52):
                    m.ingest(c,m.src.simulate(1000+i/5,5))
            record=m.snapshot(("A","Admin"))["analytics"]
            self.assertEqual(record["levels"],[0,0,52])
            self.assertEqual(record["kinds"][3],52)
            self.assertEqual(len(record["feed"]),50)
            self.assertEqual(len(client.get("/api/report/csv").text.splitlines()),51)
            self.assertEqual(send("reset","Normal").json()["analytics"]["events"],0)
            send("speed","2")
            send("run","on")
