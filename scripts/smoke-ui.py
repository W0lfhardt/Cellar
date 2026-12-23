"""Isolated admin API and frontend smoke test (CI Compose instance only)."""
import json
import urllib.request
from urllib.error import HTTPError
from pathlib import Path
base = "http://127.0.0.1:8080"
env = dict(line.split("=", 1) for line in Path(".env").read_text().splitlines() if "=" in line)
token = None
def call(path, body=None, status=200):
    req = urllib.request.Request(base + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    with urllib.request.urlopen(req, timeout=15) as result:
        assert result.status == status
        return json.load(result)
with urllib.request.urlopen(base + "/", timeout=15) as result:
    page = result.read().decode()
    assert "<app-root>" in page and "main-" in page
try:
    call("/api/catalog/products")
    raise AssertionError("Anonymous API request should fail")
except HTTPError as e:
    assert e.code == 401
token = call("/api/auth/login", {"email":env["BOOTSTRAP_ADMIN_EMAIL"], "password":env["BOOTSTRAP_ADMIN_PASSWORD"]})["accessToken"]
p = call("/api/catalog/products", {"name":"CI Mead","type":"MEAD","description":"Test","volumeMl":750,"price":16},201)
b = call("/api/inventory/batches", {"productId":p["id"],"lotNumber":"CI-01","quantity":20,"receivedAt":"2026-01-01T10:00:00Z","expiresOn":None},201)
o = call("/api/orders", {"customerReference":"CI","lines":[{"productId":p["id"],"quantity":3}]},201)
assert call(f"/api/orders/{o['id']}/confirm", {})["status"] == "CONFIRMED"
assert call(f"/api/inventory/batches/{b['id']}")["quantityReserved"] == 3
assert call(f"/api/orders/{o['id']}/prepare", {})["status"] == "PREPARING"
assert call(f"/api/orders/{o['id']}/ship", {})["status"] == "SHIPPED"
batch = call(f"/api/inventory/batches/{b['id']}")
assert batch["quantityOnHand"] == 17 and batch["quantityReserved"] == 0
print("Angular root, authentication, catalogue, stock and order lifecycle passed")
