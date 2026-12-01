const $ = id => document.getElementById(id);
let csrfToken = null;
let currentPermissions = [];
let currentUserId = null;
const showMessage = (message, error = false) => {
  $("form-message").textContent = message;
  $("form-message").dataset.state = error ? "error" : "success";
};
const workspaceMessage = (message,error=false) => {
  $("workspace-message").textContent = message;
  $("workspace-message").dataset.state = error ? "error" : "success";
};
const fillSelect = (element, rows, label, emptyLabel) => {
  element.replaceChildren();
  const empty = document.createElement("option");
  empty.value = "";
  empty.textContent = emptyLabel;
  empty.disabled = true;
  empty.selected = true;
  element.append(empty);
  for (const row of rows) {
    const option = document.createElement("option");
    option.value = row.id;
    option.textContent = label(row);
    element.append(option);
  }
};
const fillList = (element, rows, label) => {
  element.replaceChildren();
  if (!rows.length) {
    const li = document.createElement("li");
    li.textContent = "Belum ada data.";
    li.className = "muted";
    element.append(li);
    return;
  }
  for (const row of rows) {
    const li = document.createElement("li");
    li.textContent = label(row);
    element.append(li);
  }
};
async function api(path, options={}) {
  const headers = {accept:"application/json",...(options.headers || {})};
  if (options.method && options.method !== "GET") {
    headers["content-type"] = "application/json";
    headers["x-csrf-token"] = csrfToken || "";
  }
  const response = await fetch(path,{...options,headers,credentials:"same-origin"});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || "Permintaan gagal ("+response.status+")");
  return data;
}
function renderRoleEditor(roles, availablePermissions) {
  const select = $("role-select");
  const previous = select.value;
  fillSelect(select, roles, row => row.code + " — " + row.name, "Pilih peran");
  if (roles.some(role => role.id === previous)) select.value = previous;
  const list = $("role-permission-list");
  list.replaceChildren();
  for (const permission of availablePermissions) {
    const label = document.createElement("label");
    label.className = "permission-option";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "permissions";
    checkbox.value = permission.code;
    checkbox.dataset.permission = permission.code;
    const description = document.createElement("span");
    description.textContent = permission.code + " — " + permission.description;
    label.append(checkbox, description);
    list.append(label);
  }
  $("role-list").replaceChildren();
  if (!roles.length) {
    const empty = document.createElement("li");
    empty.className = "muted";
    empty.textContent = "Belum ada peran.";
    $("role-list").append(empty);
  } else {
    for (const role of roles) {
      const item = document.createElement("li");
      item.textContent = role.code + " · " + role.name + " · " + (role.permissions || []).length + " hak akses";
      $("role-list").append(item);
    }
  }
  select.onchange = () => {
    const role = roles.find(row => row.id === select.value);
    if (!role) return;
    $("role-code").value = role.code;
    $("role-name").value = role.name;
    const assigned = new Set(role.permissions || []);
    list.querySelectorAll('input[name="permissions"]').forEach(input => { input.checked = assigned.has(input.value); });
    $("role-code").readOnly = true;
    $("role-name").readOnly = true;
    $("role-update-button").disabled = role.code === "UNIVERSITY_ADMIN";
  };
  $("role-code").readOnly = false;
  $("role-name").readOnly = false;
  $("role-update-button").disabled = true;
}
function fillApplicantList(rows) {
  const list = $("applicant-list");
  list.replaceChildren();
  if (!rows.length) {
    const li = document.createElement("li");
    li.textContent = "Belum ada pendaftaran.";
    li.className = "muted";
    list.append(li);
    return;
  }
  for (const applicant of rows) {
    const li = document.createElement("li");
    const summary = document.createElement("span");
    summary.textContent = applicant.application_number+" · "+applicant.full_name+" · "+applicant.program_code+" · "+applicant.status;
    li.append(summary);
    if (applicant.status === "SUBMITTED") {
      const accept = document.createElement("button");
      accept.type = "button";
      accept.className = "inline-action";
      accept.textContent = "Terima";
      accept.addEventListener("click",async()=>{
        try { await api("/api/applicants/"+encodeURIComponent(applicant.id)+"/decision",{method:"POST",body:JSON.stringify({decision:"ACCEPTED",note:"Persyaratan penerimaan diverifikasi"})}); await loadWorkspace(); workspaceMessage("Pendaftar berhasil diterima."); }
        catch(error){workspaceMessage("Keputusan gagal: "+error.message,true);}
      });
      li.append(accept);
    } else if (applicant.status === "ACCEPTED") {
      const enroll = document.createElement("button");
      enroll.type = "button";
      enroll.className = "inline-action";
      enroll.textContent = "Daftarkan mahasiswa";
      enroll.addEventListener("click",async()=>{
        try { const result=await api("/api/applicants/"+encodeURIComponent(applicant.id)+"/enroll",{method:"POST",body:"{}"}); await loadWorkspace(); workspaceMessage("Mahasiswa terdaftar dengan NIM "+result.student.studentNumber+"."); }
        catch(error){workspaceMessage("Pendaftaran mahasiswa gagal: "+error.message,true);}
      });
      li.append(enroll);
    }
    list.append(li);
  }
}
function fillUserList(rows) {
  const list = $("user-list");
  list.replaceChildren();
  if (!rows.length) {
    const li = document.createElement("li");
    li.textContent = "Belum ada pengguna.";
    li.className = "muted";
    list.append(li);
    return;
  }
  for (const user of rows) {
    const li = document.createElement("li");
    const summary = document.createElement("span");
    summary.textContent = user.full_name + " · " + user.email + " · " + user.status + " · " + (user.roles || []).map(role => role.name).join(", ");
    li.append(summary);
    const sessions = document.createElement("button");
    sessions.type = "button";
    sessions.className = "inline-action";
    sessions.textContent = "Lihat sesi";
    sessions.addEventListener("click", async () => {
      try {
        const result = await api("/api/users/" + encodeURIComponent(user.id) + "/sessions");
        const details = (result.items || []).map(item => {
          const created = new Date(item.created_at).toLocaleString("id-ID");
          const seen = new Date(item.last_seen_at).toLocaleString("id-ID");
          const expires = new Date(item.expires_at).toLocaleString("id-ID");
          return "Dibuat " + created + " · Aktivitas " + seen + " · Berakhir " + expires;
        });
        workspaceMessage(details.length ? "Sesi " + user.email + ": " + details.join(" | ") : "Tidak ada sesi aktif untuk " + user.email + ".");
      } catch (error) { workspaceMessage("Daftar sesi gagal dimuat: " + error.message, true); }
    });
    li.append(sessions);
    if (user.id !== currentUserId) {
      const revoke = document.createElement("button");
      revoke.type = "button";
      revoke.className = "inline-action";
      revoke.textContent = "Cabut sesi";
      revoke.addEventListener("click", async () => {
        if (!confirm("Cabut semua sesi login milik " + user.email + "?")) return;
        try {
          const result = await api("/api/users/" + encodeURIComponent(user.id) + "/sessions", {method:"DELETE",body:"{}"});
          await loadWorkspace();
          workspaceMessage(result.revokedSessions + " sesi berhasil dicabut.");
        } catch (error) { workspaceMessage("Pencabutan sesi gagal: " + error.message, true); }
      });
      li.append(revoke);
    }
    if (user.status !== "DISABLED") {
      const disable = document.createElement("button");
      disable.type = "button";
      disable.className = "inline-action";
      disable.textContent = "Nonaktifkan";
      disable.addEventListener("click", async () => {
        if (!confirm("Nonaktifkan akun " + user.email + "? Sesi aktif akan dicabut.")) return;
        try {
          await api("/api/users/" + encodeURIComponent(user.id) + "/status", {method:"PATCH",body:JSON.stringify({status:"DISABLED"})});
          await loadWorkspace();
          workspaceMessage("Akun pengguna dinonaktifkan dan sesi aktif dicabut.");
        } catch (error) { workspaceMessage("Perubahan akun gagal: " + error.message, true); }
      });
      li.append(disable);
    }
    list.append(li);
  }
}
async function loadDashboard() {
  const summary = await api("/api/dashboard/summary");
  $("dashboard-applicants").textContent = summary.pendingApplicants === null ? "—" : String(summary.pendingApplicants);
  $("dashboard-students").textContent = summary.activeStudents === null ? "—" : String(summary.activeStudents);
  $("dashboard-offerings").textContent = summary.openOfferings === null ? "—" : String(summary.openOfferings);
  $("dashboard-invoices").textContent = summary.outstandingInvoices === null ? "—" : String(summary.outstandingInvoices);
  $("dashboard-outstanding").textContent = summary.outstandingAmount === null ? "—" : new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(summary.outstandingAmount);
}
async function loadAuditLogs() {
  const result = await api("/api/audit-logs?limit=30");
  const list = $("audit-log-list");
  list.replaceChildren();
  if (!(result.items || []).length) {
    const li = document.createElement("li");
    li.textContent = "Belum ada aktivitas audit pada cakupan kampus ini.";
    li.className = "muted";
    list.append(li);
    return;
  }
  for (const entry of result.items) {
    const li = document.createElement("li");
    li.textContent = new Date(entry.created_at + (entry.created_at.endsWith("Z") ? "" : "Z")).toLocaleString("id-ID") + " · " + (entry.actor_name || "Sistem") + " · " + entry.action + " · " + entry.entity_type;
    list.append(li);
  }
}
async function loadStudentDetail(studentId) {
  if (!studentId) return;
  const canWrite = currentPermissions.includes("ums:students:write");
  const [profileData, guardianData] = await Promise.all([
    api("/api/students/" + encodeURIComponent(studentId) + "/profile"),
    api("/api/students/" + encodeURIComponent(studentId) + "/guardians")
  ]);
  const p = profileData.profile || {};
  $("profile-preferred-name").value = p.preferred_name || "";
  $("profile-birth-date").value = p.birth_date || "";
  $("profile-phone").value = p.phone || "";
  $("profile-email").value = p.personal_email || "";
  $("profile-address").value = p.address || "";
  $("profile-emergency-name").value = p.emergency_contact_name || "";
  $("profile-emergency-phone").value = p.emergency_contact_phone || "";
  for (const id of ["profile-preferred-name","profile-birth-date","profile-phone","profile-email","profile-address","profile-emergency-name","profile-emergency-phone"]) $(id).disabled = !canWrite;
  $("student-profile-form").querySelector("button").disabled = !canWrite;
  $("guardian-form").hidden = !canWrite;
  $("student-status-form").hidden = !canWrite;
  fillGuardianList(guardianData.items || []);
}
function fillGuardianList(rows) {
  const list = $("guardian-list");
  list.replaceChildren();
  if (!rows.length) {
    const li = document.createElement("li");
    li.textContent = "Belum ada data wali.";
    li.className = "muted";
    list.append(li);
    return;
  }
  for (const guardian of rows) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = guardian.full_name + " · " + guardian.relationship + " · " + guardian.phone + (guardian.is_primary ? " · Wali utama" : "") + (guardian.is_active ? "" : " · Nonaktif");
    li.append(label);
    if (currentPermissions.includes("ums:students:write")) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "inline-action";
      toggle.textContent = guardian.is_active ? "Nonaktifkan" : "Aktifkan";
      toggle.addEventListener("click", async () => {
        try {
          await api("/api/guardians/" + encodeURIComponent(guardian.id) + "/status", {method:"PATCH",body:JSON.stringify({isActive:!guardian.is_active})});
          await loadStudentDetail($("profile-student").value);
          workspaceMessage("Status wali berhasil diperbarui.");
        } catch (error) { workspaceMessage("Perubahan wali gagal: " + error.message, true); }
      });
      li.append(toggle);
    }
    list.append(li);
  }
}
async function loadWorkspace() {
  try {
    const [campusData, structure, admissions, calendar, courses, offerings, students] = await Promise.all([api("/api/campuses"),api("/api/academic/structure"),api("/api/applicants"),api("/api/academic/calendar"),api("/api/courses"),api("/api/course-offerings"),api("/api/students")]);
    const campuses = campusData.items || [];
    const canSeeDashboard = currentPermissions.includes("ums:reports:read");
    const canSeeAudit = currentPermissions.includes("ums:audit:read");
    $("dashboard-card").hidden = !canSeeDashboard && !canSeeAudit;
    $("export-students").hidden = !(canSeeDashboard && (currentPermissions.includes("ums:students:read") || currentPermissions.includes("ums:students:write")));
    $("export-invoices").hidden = !(canSeeDashboard && currentPermissions.includes("ums:finance:read"));
    if (canSeeDashboard) await loadDashboard();
    if (canSeeAudit) await loadAuditLogs();
    if (!canSeeAudit) $("audit-log-list").replaceChildren();
    if (currentPermissions.includes("ums:students:read") || currentPermissions.includes("ums:students:write")) {
      fillSelect($("profile-student"),students.items || [],row=>row.student_number+" — "+row.full_name,"Pilih mahasiswa");
      $("student-profile-card").hidden = false;
      if (currentPermissions.includes("ums:students:write")) $("student-profile-form").querySelector("button").disabled = false;
    } else {
      $("student-profile-card").hidden = true;
    }
    let userRows = [];
    let roleRows = [];
    if (currentPermissions.includes("ums:users:manage")) {
      const [roleData, userData] = await Promise.all([api("/api/roles"),api("/api/users")]);
      roleRows = roleData.items || [];
      userRows = userData.items || [];
      fillSelect($("user-role"),roleRows,row=>row.code+" — "+row.name,"Pilih peran");
      fillSelect($("user-campus"),campuses,row=>row.code+" — "+row.name,"Pilih kampus");
      fillUserList(userRows);
      renderRoleEditor(roleRows, roleData.availablePermissions || []);
      $("user-admin-card").hidden = false;
    } else {
      $("user-admin-card").hidden = true;
    }
    const lecturerRoleIds = new Set(roleRows.filter(role => (role.permissions || []).some(permission => ["ums:attendance:read","ums:attendance:write","ums:institution:manage"].includes(permission))).map(role => role.id));
    const lecturerRows = userRows.filter(user => user.status === "ACTIVE" && (user.roles || []).some(role => lecturerRoleIds.has(role.id)));
    fillSelect($("lecturer-assignment-offering"),offerings.items || [],row=>row.course_code+" — "+row.section_code,"Pilih penawaran kelas");
    fillSelect($("lecturer-assignment-user"),lecturerRows,row=>row.full_name+" — "+row.email,"Pilih dosen");
    $("lecturer-assignment-form").hidden = !(currentPermissions.includes("ums:offerings:manage") && currentPermissions.includes("ums:users:manage"));
    fillSelect($("faculty-campus"),campuses,row=>row.code+" — "+row.name,"Pilih kampus");
    fillList($("campus-list"),campuses,row=>row.code+" — "+row.name);
    fillSelect($("department-faculty"),structure.faculties || [],row=>row.code+" — "+row.name,"Pilih fakultas");
    fillList($("faculty-list"),structure.faculties || [],row=>row.code+" — "+row.name);
    fillSelect($("program-department"),structure.departments || [],row=>row.code+" — "+row.name,"Pilih departemen");
    fillList($("department-list"),structure.departments || [],row=>row.code+" — "+row.name);
    fillList($("program-list"),structure.programs || [],row=>row.code+" — "+row.name+" ("+row.degree_level+")");
    fillSelect($("applicant-campus"),campuses,row=>row.code+" — "+row.name,"Pilih kampus");
    fillSelect($("applicant-program"),structure.programs || [],row=>row.code+" — "+row.name,"Pilih program studi");
    fillApplicantList(admissions.items || []);
    fillSelect($("semester-year"),calendar.academicYears || [],row=>row.name,"Pilih tahun akademik");
    fillSelect($("course-program"),structure.programs || [],row=>row.code+" — "+row.name,"Pilih program studi");
    fillList($("year-list"),calendar.academicYears || [],row=>row.code+" · "+row.name+" ("+row.status+")");
    fillList($("semester-list"),calendar.semesters || [],row=>row.code+" · "+row.name+" ("+row.status+")");
    fillList($("course-list"),courses.items || [],row=>row.code+" · "+row.name+" · "+row.credit_units+" SKS");
    fillSelect($("offering-campus"),campuses,row=>row.code+" — "+row.name,"Pilih kampus");
    fillSelect($("offering-semester"),calendar.semesters || [],row=>row.code+" — "+row.name,"Pilih semester");
    fillSelect($("offering-course"),courses.items || [],row=>row.code+" — "+row.name,"Pilih mata kuliah");
    fillSelect($("session-offering"),offerings.items || [],row=>row.course_code+" — "+row.section_code,"Pilih penawaran kelas");
    fillList($("offering-list"),offerings.items || [],row=>row.course_code+" — "+row.course_name+" · "+row.section_code+" · "+row.capacity+" kursi");
    fillSelect($("registration-student"),students.items || [],row=>row.student_number+" — "+row.full_name,"Pilih mahasiswa");
    fillSelect($("registration-offering"),offerings.items || [],row=>row.course_code+" — "+row.section_code,"Pilih penawaran kelas");
    workspaceMessage("Data struktur akademik berhasil dimuat.");
  } catch (error) { workspaceMessage("Tidak dapat memuat struktur: "+error.message,true); }
}
const showAccount = (user, permissions = currentPermissions) => {
  currentPermissions = Array.isArray(permissions) ? permissions : [];
  currentUserId = user.id || null;
  $("auth-card").hidden = true;
  $("account-card").hidden = false;
  $("workspace").hidden = false;
  $("account-name").textContent = user.name;
  $("account-institution").textContent = user.institution.name + " (" + user.institution.code + ")";
  $("account-email").textContent = user.email;
  $("system-status").textContent = "AUTHENTICATED";
  loadWorkspace();
};
const showLogin = () => {
  $("auth-card").hidden = false;
  $("account-card").hidden = true;
  $("workspace").hidden = true;
  $("system-status").textContent = "LOCAL SYSTEM";
  currentPermissions = [];
  currentUserId = null;
};
async function loadSession() {
  const response = await fetch("/api/auth/me", {headers:{accept:"application/json"},credentials:"same-origin"});
  if (!response.ok) { showLogin(); return; }
  const data = await response.json();
  const csrf = await fetch("/api/auth/csrf",{credentials:"same-origin"});
  if (csrf.ok) csrfToken = (await csrf.json()).csrfToken;
  showAccount(data.user, data.permissions);
}
$("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const button = $("login-button");
  button.disabled = true;
  showMessage("Memverifikasi akun…");
  try {
    const form = new FormData(formElement);
    const data = await api("/api/auth/login",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({institutionCode:form.get("institutionCode"),email:form.get("email"),password:form.get("password")})
    });
    csrfToken = data.csrfToken;
    formElement.reset();
    showAccount(data.user, data.permissions);
  } catch (error) { showMessage(error.message || "Tidak dapat masuk. Periksa koneksi lokal.",true); }
  finally { button.disabled = false; }
});
$("logout-button").addEventListener("click", async () => {
  try {
    if (!csrfToken) csrfToken = (await api("/api/auth/csrf")).csrfToken;
    await api("/api/auth/logout",{method:"POST",body:"{}"});
    csrfToken = null;
    showLogin();
  } catch (error) { workspaceMessage("Tidak dapat keluar: "+error.message,true); }
});
$("password-change-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  const message=$("password-message");
  message.textContent="Memperbarui kata sandi…";
  message.dataset.state="success";
  try {
    await api("/api/auth/change-password",{method:"POST",body:JSON.stringify(form)});
    csrfToken=null;
    formElement.reset();
    showLogin();
    showMessage("Kata sandi berhasil diperbarui. Silakan masuk kembali.");
  } catch(error) {
    message.textContent=error.message || "Kata sandi gagal diperbarui.";
    message.dataset.state="error";
  }
});
$("campus-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  try { await api("/api/campuses",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Kampus berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan kampus: "+error.message,true);}
});
$("faculty-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  try { await api("/api/faculties",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Fakultas berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan fakultas: "+error.message,true);}
});
$("department-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  try { await api("/api/departments",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Departemen berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan departemen: "+error.message,true);}
});
$("program-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  form.defaultCredits=Number(form.defaultCredits);
  try { await api("/api/programs",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Program studi berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan program studi: "+error.message,true);}
});
$("offering-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  form.capacity=Number(form.capacity);
  try { await api("/api/course-offerings",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Penawaran kelas berhasil dibuat."); }
  catch(error){workspaceMessage("Gagal membuat penawaran kelas: "+error.message,true);}
});
$("registration-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  try {
    await api("/api/course-registrations",{method:"POST",body:JSON.stringify(form)});
    const registrations=await api("/api/course-registrations?studentId="+encodeURIComponent(form.studentId));
    fillList($("registration-list"),registrations.items || [],row=>row.course_code+" — "+row.course_name+" · "+row.status);
    workspaceMessage("Registrasi mata kuliah berhasil disimpan.");
  } catch(error){workspaceMessage("Registrasi gagal: "+error.message,true);}
});
$("session-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  form.startsAt=new Date(form.startsAt).toISOString();
  form.endsAt=new Date(form.endsAt).toISOString();
  try { await api("/api/class-sessions",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); workspaceMessage("Jadwal pertemuan berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan jadwal: "+error.message,true);}
});
$("year-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  try { await api("/api/academic-years",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Tahun akademik berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan tahun akademik: "+error.message,true);}
});
$("semester-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  try { await api("/api/semesters",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Semester berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan semester: "+error.message,true);}
});
$("course-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  form.creditUnits=Number(form.creditUnits);
  try { await api("/api/courses",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Mata kuliah berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan mata kuliah: "+error.message,true);}
});
$("applicant-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=Object.fromEntries(new FormData(formElement));
  try { await api("/api/applicants",{method:"POST",body:JSON.stringify(form)}); formElement.reset(); await loadWorkspace(); workspaceMessage("Pendaftaran calon mahasiswa berhasil disimpan."); }
  catch(error){workspaceMessage("Gagal menyimpan pendaftaran: "+error.message,true);}
});
$("role-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.currentTarget));
  const permissions = [...$("role-permission-list").querySelectorAll('input[name="permissions"]:checked')].map(input => input.value);
  try {
    await api("/api/roles", {method:"POST",body:JSON.stringify({code:form.code,name:form.name,permissions})});
    event.currentTarget.reset();
    await loadWorkspace();
    workspaceMessage("Peran baru berhasil dibuat beserta hak aksesnya.");
  } catch (error) { workspaceMessage("Pembuatan peran gagal: " + error.message, true); }
});
$("role-update-button").addEventListener("click", async () => {
  const roleId = $("role-select").value;
  if (!roleId) return workspaceMessage("Pilih peran yang akan diperbarui.", true);
  const permissions = [...$("role-permission-list").querySelectorAll('input[name="permissions"]:checked')].map(input => input.value);
  if (!confirm("Ganti seluruh hak akses untuk peran ini?")) return;
  try {
    await api("/api/roles/" + encodeURIComponent(roleId) + "/permissions", {method:"PUT",body:JSON.stringify({permissions})});
    await loadWorkspace();
    workspaceMessage("Hak akses peran berhasil diperbarui.");
  } catch (error) { workspaceMessage("Pembaruan hak akses gagal: " + error.message, true); }
});
fetch("/api/health",{headers:{accept:"application/json"}})
  .then(response=>response.json())
  .then(data=>{$("health-status").textContent=data.status==="ok"?"Database lokal siap · "+data.migrations+" migrasi aktif":"Database belum siap";document.documentElement.dataset.api=data.status==="ok"?"ready":"error";})
  .catch(()=>{$("health-status").textContent="Server lokal tidak terhubung";document.documentElement.dataset.api="offline";});
$("user-form").addEventListener("submit", async event => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const form = Object.fromEntries(new FormData(formElement));
  try {
    await api("/api/users", {method:"POST",body:JSON.stringify({
      fullName:form.fullName,email:form.email,password:form.password,
      roleIds:[form.roleId],campusId:form.campusId,campusIds:[form.campusId]
    })});
    formElement.reset();
    await loadWorkspace();
    workspaceMessage("Akun pengguna berhasil dibuat. Sampaikan kata sandi awal melalui kanal aman.");
  } catch (error) { workspaceMessage("Pembuatan akun gagal: " + error.message, true); }
});

$("lecturer-assignment-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.currentTarget));
  try {
    await api("/api/course-offerings/" + encodeURIComponent(form.offeringId) + "/lecturer", {method:"PATCH",body:JSON.stringify({lecturerUserId:form.lecturerUserId})});
    await loadWorkspace();
    workspaceMessage("Dosen berhasil ditugaskan. Konflik jadwal dan cakupan kampus diperiksa oleh server.");
  } catch (error) { workspaceMessage("Penugasan dosen gagal: " + error.message, true); }
});
$("profile-student").addEventListener("change", async event => {
  try { await loadStudentDetail(event.currentTarget.value); }
  catch (error) { workspaceMessage("Profil mahasiswa gagal dimuat: " + error.message, true); }
});
$("student-profile-form").addEventListener("submit", async event => {
  event.preventDefault();
  const studentId = $("profile-student").value;
  if (!studentId) return workspaceMessage("Pilih mahasiswa terlebih dahulu.", true);
  const form = Object.fromEntries(new FormData(event.currentTarget));
  try {
    await api("/api/students/" + encodeURIComponent(studentId) + "/profile", {method:"PUT",body:JSON.stringify(form)});
    await loadStudentDetail(studentId);
    workspaceMessage("Profil mahasiswa berhasil disimpan.");
  } catch (error) { workspaceMessage("Penyimpanan profil gagal: " + error.message, true); }
});
$("guardian-form").addEventListener("submit", async event => {
  event.preventDefault();
  const studentId = $("profile-student").value;
  if (!studentId) return workspaceMessage("Pilih mahasiswa terlebih dahulu.", true);
  const form = Object.fromEntries(new FormData(event.currentTarget));
  form.isPrimary = $("guardian-primary").checked;
  try {
    await api("/api/students/" + encodeURIComponent(studentId) + "/guardians", {method:"POST",body:JSON.stringify(form)});
    event.currentTarget.reset();
    await loadStudentDetail(studentId);
    workspaceMessage("Data wali berhasil ditambahkan.");
  } catch (error) { workspaceMessage("Penambahan wali gagal: " + error.message, true); }
});
$("student-status-form").addEventListener("submit", async event => {
  event.preventDefault();
  const studentId = $("profile-student").value;
  if (!studentId) return workspaceMessage("Pilih mahasiswa terlebih dahulu.", true);
  const form = Object.fromEntries(new FormData(event.currentTarget));
  try {
    await api("/api/students/" + encodeURIComponent(studentId) + "/status", {method:"POST",body:JSON.stringify(form)});
    event.currentTarget.reset();
    workspaceMessage("Status mahasiswa berhasil diperbarui.");
  } catch (error) { workspaceMessage("Perubahan status ditolak: " + error.message, true); }
});

$("dashboard-refresh").addEventListener("click", async () => {
  try {
    if (currentPermissions.includes("ums:reports:read")) await loadDashboard();
    if (currentPermissions.includes("ums:audit:read")) await loadAuditLogs();
    workspaceMessage("Ringkasan dan aktivitas audit berhasil diperbarui.");
  } catch (error) { workspaceMessage("Pembaruan dashboard gagal: " + error.message, true); }
});

loadSession().catch(()=>showLogin());
