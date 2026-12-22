"""Remplit un site de TEST avec des types, des chambres et 4 demandes d'exemple (via l'API).
Usage : BASE_URL=http://127.0.0.1:3310 ADMIN_EMAIL=... ADMIN_PASSWORD=... python3 tests/seed-demo.py
Ne jamais l'exécuter sur le vrai site de l'hôtel."""
import os
from datetime import date, timedelta
import requests

B = os.environ.get("BASE_URL", "http://127.0.0.1:3310")
ADMIN = os.environ.get("ADMIN_EMAIL", "admin@hotelfemi.test")
PW = os.environ.get("ADMIN_PASSWORD", "Admin2026secret")

a = requests.Session()
assert a.post(B + "/api/admin/login", json={"email": ADMIN, "password": PW}).status_code == 200, "connexion admin impossible"
types = {t["name"]: t["id"] for t in a.get(B + "/api/admin/room-types").json()["types"]}
a.patch(B + f"/api/admin/room-types/{types['Ventilée']}", json={"nightlyRate": 8000, "priceDay": 12000, "priceHalfDay": 5000})
a.patch(B + f"/api/admin/room-types/{types['Climatisée']}", json={"nightlyRate": 15000, "priceDay": 22000, "priceHalfDay": 9000, "priceHour": 2000})
a.patch(B + f"/api/admin/room-types/{types['Simple']}", json={"nightlyRate": 5000})
a.post(B + "/api/admin/rooms", json={"labels": ["101", "102"], "typeId": types["Climatisée"], "hasAc": True, "hasFan": True, "capacity": 2})
a.post(B + "/api/admin/rooms", json={"labels": ["201", "202"], "typeId": types["Ventilée"], "hasFan": True, "capacity": 2})
a.post(B + "/api/admin/rooms", json={"label": "301", "typeId": types["Simple"], "capacity": 1})
rooms = {x["label"]: x["id"] for x in a.get(B + "/api/admin/rooms").json()["rooms"]}
d = date.today() + timedelta(days=12)


def req(**kw):
    base = dict(unit="nuit", arrivalDate=d.isoformat(), arrivalTime="14:00", departureDate=(d + timedelta(days=2)).isoformat(),
                departureTime="11:00", guestName="X", phone="0190112233", email="", guests=2, notes="", consent=True, website="")
    base.update(kw)
    return requests.post(B + "/api/public/requests", json=base).status_code


print("demandes créées :",
      req(roomIds=[rooms["101"]], guestName="Awa Test", notes="Arrivée tardive vers 22 h", email="awa@example.com"),
      req(unit="jour24", units=1, arrivalDate=(d + timedelta(days=3)).isoformat(), arrivalTime="15:00", roomIds=[rooms["102"]], guestName="Marie Test", phone="0192334455"),
      req(arrivalDate=(d + timedelta(days=5)).isoformat(), departureDate=(d + timedelta(days=6)).isoformat(), roomIds=[rooms["201"]], guestName="Paul Demo", phone="0193445566"),
      req(unit="heure", units=2, arrivalDate=(d + timedelta(days=1)).isoformat(), arrivalTime="10:00", roomIds=[rooms["202"]], guestName="Koffi Demo", phone="0191223344", guests=1))
