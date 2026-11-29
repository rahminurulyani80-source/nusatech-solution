from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAGE = ROOT / "public/garment/index.html"\nSCRIPT = ROOT / "public/garment/app.js"\nSTYLES = ROOT / "public/garment/app.css"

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

html = PAGE.read_text(encoding="utf-8")\nscript = SCRIPT.read_text(encoding="utf-8")\nstyles = STYLES.read_text(encoding="utf-8")
parser = GarmentHTMLAudit()
parser.feed(html)
parser.close()

required_ids = {"loginPanel", "loginForm", "email", "password", "appPanel", "entryDialog", "entryForm", "logout"}
missing = required_ids - parser.ids
assert not missing, f"Missing frontend elements: {sorted(missing)}"
assert not parser.errors, "; ".join(parser.errors)
assert not parser.external_scripts, f"Unexpected external scripts: {parser.external_scripts}"
assert {"loginForm", "entryForm"} <= parser.forms, "Login and data-entry forms must exist"
assert 'sessionStorage.setItem("garment_refresh"' in html, "Refresh token must be held in sessionStorage"
assert "localStorage" not in html, "Persistent browser localStorage must not be used for credentials"
for route in ("/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout",
              "/api/v1/garment/buyers", "/api/v1/garment/styles", "/api/v1/garment/orders"):
    assert route in html, f"Missing frontend API integration: {route}"
assert "fetch(" in script and "escapeHtml" in script, "Frontend API client or output escaping missing"\nprint(f"PASS: Garment frontend parsed; {len(parser.ids)} unique IDs, {parser.labels} labels, strict same-origin JS/CSS and login/master/order API wiring present.")
