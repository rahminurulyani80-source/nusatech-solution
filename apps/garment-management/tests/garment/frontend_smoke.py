from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAGE = ROOT / "public/garment/index.html"
SCRIPT = ROOT / "public/garment/app.js"
STYLES = ROOT / "public/garment/app.css"

class GarmentHTMLAudit(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = set()
        self.external_scripts = []
        self.forms = set()
        self.labels = 0
        self.errors = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            if attrs["id"] in self.ids:
                self.errors.append(f"Duplicate id: {attrs['id']}")
            self.ids.add(attrs["id"])
        if tag == "script" and attrs.get("src", "").startswith(("http://", "https://")):
            self.external_scripts.append(attrs["src"])
        if tag == "form" and attrs.get("id"):
            self.forms.add(attrs["id"])
        if tag == "label":
            self.labels += 1

html = PAGE.read_text(encoding="utf-8")
script = SCRIPT.read_text(encoding="utf-8")
styles = STYLES.read_text(encoding="utf-8")
parser = GarmentHTMLAudit()
parser.feed(html)
parser.close()

required_ids = {"loginPanel", "loginForm", "email", "password", "appPanel", "entryDialog", "entryForm", "logout", "orderDetailDialog", "statusForm", "statusSelect"}
missing = required_ids - parser.ids
assert not missing, f"Missing frontend elements: {sorted(missing)}"
assert not parser.errors, "; ".join(parser.errors)
assert not parser.external_scripts, f"Unexpected external scripts: {parser.external_scripts}"
assert {"loginForm", "entryForm"} <= parser.forms, "Login and data-entry forms must exist"
assert 'sessionStorage.setItem("garment_refresh"' in script, "Refresh token must be held in sessionStorage"
assert "localStorage" not in script, "Persistent browser localStorage must not be used for credentials"
assert '<script type="module" src="/garment/app.js"></script>' in html, "Same-origin JavaScript module must be loaded"
assert '<link rel="stylesheet" href="/garment/app.css">' in html, "Same-origin stylesheet must be loaded"
assert "<script" not in html.replace('<script type="module" src="/garment/app.js"></script>', ""), "Inline script is not permitted"
assert "style=" not in html, "Inline styles are not permitted"
assert "fetch(" in script and "escapeHtml" in script, "Frontend API client or output escaping missing"
assert "openOrderDetail" in script and "method:\"PATCH\"" in script, "Order detail and status transition UI missing"
assert "openEditRecord" in script and "data-edit-record" in script, "Buyer/style edit controls are missing"
assert '["buyers","styles"].includes(state.tab)' in script, "Archive controls must be limited to supported buyer/style archive routes"
assert "data-tab=\"suppliers\"" in html and "data-tab=\"materials\"" in html and "data-tab=\"warehouses\"" in html, "Supplier/material/warehouse navigation missing"
assert "data-tab=\"inventory\"" in html and "/api/v1/garment/inventory/receipts" in script and "/api/v1/garment/inventory/issues" in script, "Inventory receipt/issue UI wiring missing"
assert "data-tab=\"movements\"" in html and "/api/v1/garment/inventory/movements" in script, "Inventory movement history UI wiring missing"
assert "data-tab=\"finishedGoods\"" in html and "/api/v1/garment/inventory/finished-goods" in script, "Finished goods stock UI wiring missing"
assert "output_warehouse_id" in script, "Production output warehouse selection missing"
assert "data-tab=\"production\"" in html and "/api/v1/garment/production/orders" in script, "Production workflow UI wiring missing"
assert "data-tab=\"qc\"" in html and "/api/v1/garment/qc/inspections" in script and "data-qc-resolve" in script, "QC workflow UI wiring missing"
assert "data-tab=\"packing\"" in html and "/api/v1/garment/packing/batches" in script, "Packing workflow UI wiring missing"
assert "data-tab=\"shipments\"" in html and "/api/v1/garment/shipments" in script, "Shipment workflow UI wiring missing"
assert "data-tab=\"procurement\"" in html and "/api/v1/garment/procurement/purchase-orders" in script, "Supplier procurement UI wiring missing"
assert "data-tab=\"boms\"" in html and "/api/v1/garment/boms" in script and "data-bom-activate" in script, "Style BOM UI wiring missing"
assert "data-tab=\"users\"" in html and "/api/v1/garment/users" in script, "Organization user administration view is missing"
assert "data-tab=\"roles\"" in html and "/api/v1/garment/roles" in script, "Organization role/permission view is missing"
assert "purchase_order_line_id" in script and "quantity_per_unit" in script, "Procurement receipt and BOM component forms missing"
assert "size_distribution" in script and "ex_factory_date" in script, "Customer order size breakdown and ex-factory fields missing"
assert "recordId" in script and "method=\"PATCH\"" in script, "Buyer/style update API wiring is missing"
assert len(styles) > 1000, "Stylesheet is unexpectedly empty"
for route in ("/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout",
              "/api/v1/garment/buyers", "/api/v1/garment/styles", "/api/v1/garment/orders", "/api/v1/garment/orders/"):

    assert route in script, f"Missing frontend API integration: {route}"
print(f"PASS: Garment frontend parsed; {len(parser.ids)} unique IDs, {parser.labels} labels, strict same-origin JS/CSS and login/master/order API wiring present.")
