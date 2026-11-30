const $ = id => document.getElementById(id);
let csrfToken = null;
const showMessage = (message, error = false) => {
  $("form-message").textContent = message;
  $("form-message").dataset.state = error ? "error" : "success";
};
const showAccount = user => {
  $("auth-card").hidden = true;
  $("account-card").hidden = false;
  $("account-name").textContent = user.name;
  $("account-institution").textContent = user.institution.name + " (" + user.institution.code + ")";
  $("account-email").textContent = user.email;
  $("system-status").textContent = "AUTHENTICATED";
};
const showLogin = () => {
  $("auth-card").hidden = false;
  $("account-card").hidden = true;
  $("system-status").textContent = "LOCAL SYSTEM";
};
async function loadSession() {
  const response = await fetch("/api/auth/me", {headers:{accept:"application/json"},credentials:"same-origin"});
  if (!response.ok) { showLogin(); return; }
  const data = await response.json();
  const csrf = await fetch("/api/auth/csrf",{credentials:"same-origin"});
  if (csrf.ok) csrfToken = (await csrf.json()).csrfToken;
  showAccount(data.user);
}
$("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const button = $("login-button");
  button.disabled = true;
  showMessage("Memverifikasi akun…");
  try {
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      method:"POST",headers:{"content-type":"application/json",accept:"application/json"},
      credentials:"same-origin",
      body:JSON.stringify({institutionCode:form.get("institutionCode"),email:form.get("email"),password:form.get("password")})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(response.status === 429 ? "Terlalu banyak percobaan. Coba lagi nanti." : "Kode institusi, email, atau kata sandi tidak valid.");
    csrfToken = data.csrfToken;
    formElement.reset();
    showAccount(data.user);
  } catch (error) { showMessage(error.message || "Tidak dapat masuk. Periksa koneksi lokal.",true); }
  finally { button.disabled = false; }
});
$("logout-button").addEventListener("click", async () => {
  if (!csrfToken) {
    const response = await fetch("/api/auth/csrf",{credentials:"same-origin"});
    if (response.ok) csrfToken = (await response.json()).csrfToken;
  }
  const response = await fetch("/api/auth/logout",{
    method:"POST",headers:{"x-csrf-token":csrfToken || "","content-type":"application/json"},
    credentials:"same-origin",body:"{}"
  });
  csrfToken = null;
  if (response.ok) showLogin();
});
fetch("/api/health",{headers:{accept:"application/json"}})
  .then(response=>response.json())
  .then(data=>{$("health-status").textContent=data.status==="ok"?"Database lokal siap · "+data.migrations+" migrasi aktif":"Database belum siap";document.documentElement.dataset.api=data.status==="ok"?"ready":"error";})
  .catch(()=>{$("health-status").textContent="Server lokal tidak terhubung";document.documentElement.dataset.api="offline";});
loadSession().catch(()=>showLogin());
