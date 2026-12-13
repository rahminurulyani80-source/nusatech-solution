const app=document.getElementById('app');let me=null;let cache={};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url,opts={}){const r=await fetch('/api'+url,{...opts,credentials:opts.credentials||'same-origin',headers:{'Content-Type':'application/json',...(opts.headers||{})}});let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||'Permintaan gagal');return d}
function shell(content,active='dashboard'){const roleNames={admin:'Administrator',teacher:'Pengajar',student:'Siswa'};const nav=me.role==='student'?[['dashboard','Dashboard'],['exams','Daftar Ujian'],['my-results','Hasil Saya']]:[['dashboard','Dashboard'],...(me.role==='admin'?[['users','Pengguna'],['teacher-assignments','Penugasan Guru'],['students','Master Data Siswa'],['training-packages','Paket Pelatihan'],['programs','Program & Kelas']]:[]),['subjects','Mata Pelajaran'],['questions','Bank Soal'],['exams','Paket Ujian'],['results','Hasil Ujian'],['attendance','Absensi'],['reports','Laporan'],...(me.role==='admin'?[['institution','Identitas Lembaga'],['audit-logs','Audit Aktivitas']]:[])];
 app.innerHTML=`<div class="layout"><aside class="sidebar"><div class="brand"><img class="brand-logo" src="/lpk-indonesia.webp" alt="Logo LPK Indonesia"><span><strong>Ujian Online</strong><small>Portal Pembelajaran &amp; Evaluasi</small></span></div><div class="profile"><strong>${esc(me.name)}</strong><small>${roleNames[me.role]}</small></div><nav>${nav.map(([id,label])=>`<button class="nav ${active===id?'active':''}" data-page="${id}">${label}</button>`).join('')}</nav><button class="logout" id="logout"><span>Keluar</span><span aria-hidden="true">↗</span></button></aside><main class="main"><section id="content">${content}</section><footer style="font-size:16px;font-weight:700;color:#14532D;text-align:center;padding:16px 8px;">By <strong>NUSATECH SOLUTION</strong></footer></main></div>`;
 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));document.getElementById('logout').onclick=async()=>{await api('/auth/logout',{method:'POST'});me=null;login()};
}
function login(){app.innerHTML=`<div class="login-page"><div class="login-intro"><div class="brand light"><b>U</b><span><strong>Ujian Online</strong><small>Portal Pembelajaran &amp; Evaluasi</small></span></div><small style="font-size:35px;font-weight:700;">Ujian Online</small><h1>Uji kemampuan.<br><em>Raih kompetensi.</em></h1><p>Portal ujian online untuk peserta pelatihan, pengajar, dan administrator lembaga.</p><div class="chips">✓ Akses fleksibel　 ✓ Penilaian terstruktur　 ✓ Hasil terdokumentasi</div></div><form id="login" class="panel login-box"><div class="mark">↗</div><h2>Selamat datang</h2><p>Masuk ke akun ujian Anda.</p><label>Username / NIS</label><input name="identifier" type="text" required autocomplete="username"><label>Password</label><input name="password" type="password" required autocomplete="current-password"><button class="primary">Masuk ke aplikasi →</button><div class="error" id="err"></div><small class="muted">Akun dibuat oleh administrator lembaga.</small></form></div>`;document.getElementById('login').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;try{const d=await api('/auth/login',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(f)))});me=d.user;afterAuth()}catch(x){document.getElementById('err').textContent=x.message}finally{b.disabled=false}}}

function afterAuth(){
 if(me.mustChangePassword){
  changePasswordPage();
  return;
 }
 page('dashboard');
}

function changePasswordPage(){
 app.innerHTML='<div class="login-page"><form id="force-password" class="panel login-box"><h2>Ganti Password</h2><p>Password awal harus diganti sebelum menggunakan aplikasi.</p><label>Password saat ini</label><input name="currentPassword" type="password" required autocomplete="current-password"><label>Password baru (minimal 10 karakter)</label><input name="newPassword" type="password" minlength="10" required autocomplete="new-password"><label>Konfirmasi password baru</label><input name="confirmPassword" type="password" minlength="10" required autocomplete="new-password"><button class="primary">Simpan Password Baru</button><div class="error" id="password-error"></div></form></div>';

 const f=document.getElementById('force-password');
 f.onsubmit=async e=>{
  e.preventDefault();
  const b=f.querySelector('button');
  const err=document.getElementById('password-error');
  b.disabled=true;
  err.textContent='';
  try{
   const data=Object.fromEntries(new FormData(f));
   await api('/auth/change-password',{
    method:'POST',
    body:JSON.stringify(data)
   });
   me.mustChangePassword=false;
   alert('Password berhasil diperbarui.');
   page('dashboard');
  }catch(x){
   err.textContent=x.message;
  }finally{
   b.disabled=false;
  }
 };
}
function table(items,cols){if(!items?.length)return '<div class="empty">Belum ada data.</div>';return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${items.map((x,rowIndex)=>`<tr>${cols.map(c=>`<td>${c[2]?c[2](x,rowIndex):esc(x[c[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
function formBox(title,fields,submitLabel='Simpan'){return `<form class="panel data-form" data-form="${title}"><h3>${title}</h3><div class="form-grid">${fields.map(f=>`<label>${f.label}${f.type==='select'?`<select name="${f.name}" ${f.required===false?'':'required'}>${(f.options||[]).map(o=>`<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select>`:f.type==='textarea'?`<textarea name="${f.name}" rows="3"></textarea>`:`<input name="${f.name}" type="${f.type||'text'}" ${f.required===false?'':'required'} ${f.min?`min="${f.min}"`:''} ${f.placeholder?`placeholder="${f.placeholder}"`:''}>`}</label>`).join('')}</div><button class="primary">${submitLabel}</button><div class="error form-error"></div></form>`}


async function page(p){try{
if(p==='dashboard'){
  const d=await api('/dashboard');

  // DASHBOARD SISWA TETAP SEPERTI SEMULA
  if(d.role==='student'){
    shell(`
      <div class="stats">
        ${Object.entries(d)
          .filter(([k])=>k!=='role')
          .map(([k,v])=>`
            <div class="stat">
              <small>${esc(({availableExams:'Ujian tersedia',attempts:'Total percobaan',pending:'Ujian berjalan'}[k]||k))}</small>
              <strong>${Number(v)||0}</strong>
            </div>
          `).join('')}
      </div>
    `);
    return;
  }

  // DASHBOARD ADMIN DAN GURU
  const a=await api('/dashboard/analytics');
  const s=a.summary||{};

  const number=v=>Number(v||0).toLocaleString('id-ID');
  const percent=v=>`${Number(v||0).toFixed(1)}%`;

  const attendanceLabels={
    present:'Hadir',
    sick:'Sakit',
    permission:'Izin',
    absent:'Alpa',
    late:'Terlambat'
  };

  const attendanceColors={
    present:'#16865b',
    sick:'#e5a52c',
    permission:'#4385d7',
    absent:'#dc5555',
    late:'#8b6ccf'
  };

  const attendanceToday={};
  (a.attendanceToday||[]).forEach(x=>{
    attendanceToday[x.status]=Number(x.total||0);
  });

  const attendanceTotal=Object.values(attendanceToday)
    .reduce((sum,v)=>sum+v,0);

  const attendanceMonths={};
  (a.attendanceMonthly||[]).forEach(x=>{
    if(!attendanceMonths[x.month]){
      attendanceMonths[x.month]={
        present:0,sick:0,permission:0,absent:0,late:0
      };
    }
    attendanceMonths[x.month][x.status]=Number(x.total||0);
  });

  const monthName=value=>{
    if(!value)return '-';
    const parts=value.split('-');
    const names=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    return `${names[Number(parts[1])-1]||parts[1]} ${parts[0]}`;
  };

  const scoreMonths=a.scoreMonthly||[];
  const maxScore=Math.max(
    100,
    ...scoreMonths.map(x=>Number(x.average||0))
  );

  const scoreChart=scoreMonths.length
    ?scoreMonths.map(x=>`
      <div class="dash-chart-column">
        <div class="dash-chart-value">${percent(x.average)}</div>
        <div class="dash-chart-track">
          <div class="dash-chart-bar score-bar"
               style="height:${Math.max(3,Number(x.average||0)/maxScore*100)}%">
          </div>
        </div>
        <small>${esc(monthName(x.month))}</small>
      </div>
    `).join('')
    :'<div class="dash-empty">Belum ada data nilai ujian.</div>';

  const attendanceChart=Object.entries(attendanceMonths)
    .sort(([x],[y])=>x.localeCompare(y))
    .map(([month,values])=>{
      const total=Object.values(values).reduce((sum,v)=>sum+v,0);
      const segments=['present','sick','permission','absent','late']
        .filter(key=>values[key]>0)
        .map(key=>`
          <div title="${attendanceLabels[key]}: ${values[key]}"
               style="width:${values[key]/Math.max(total,1)*100}%;background:${attendanceColors[key]}">
          </div>
        `).join('');

      return `
        <div class="dash-attendance-row">
          <small>${esc(monthName(month))}</small>
          <div class="dash-stacked-track">${segments}</div>
          <strong>${number(total)}</strong>
        </div>
      `;
    }).join('')||'<div class="dash-empty">Belum ada data kehadiran.</div>';

  const ranking=(a.topStudents||[]).map((x,i)=>`
    <div class="dash-rank-item">
      <div class="dash-rank-number rank-${i+1}">
        ${i+1}
      </div>
      <div class="dash-rank-info">
        <strong>${esc(x.student_name||'Siswa')}</strong>
        <small>${number(x.attempts)} ujian dinilai</small>
      </div>
      <div class="dash-rank-score">
        <strong>${percent(x.average_percentage)}</strong>
        <small>Terbaik ${percent(x.best_percentage)}</small>
      </div>
    </div>
  `).join('')||'<div class="dash-empty">Belum ada siswa dengan ujian yang sudah dinilai.</div>';

  const activities=(a.recentActivity||[]).map(x=>`
    <div class="dash-activity-item">
      <div class="dash-activity-dot"></div>
      <div>
        <strong>${esc(x.action||'Aktivitas')}</strong>
        <small>
          ${esc(x.actor_name||'Pengguna')}
          · ${esc(x.entity_type||'')}
          ${x.entity_id?'#'+number(x.entity_id):''}
        </small>
      </div>
    </div>
  `).join('')||'<div class="dash-empty">Belum ada aktivitas terbaru.</div>';

  const cards=[
    ['Siswa Aktif',s.activeStudents,'users','#e8f3ff'],
    ['Siswa Nonaktif',s.inactiveStudents,'user-x','#fff1e8'],
    ['Pengajar',s.teachers,'graduation-cap','#eeeaff'],
    ['Kelas Aktif',s.classes,'school','#e7f8ef'],
    ['Ujian Terbit',s.publishedExams,'clipboard-list','#fff5df'],
    ['Soal Aktif',s.questions,'book-open','#e8f3ff'],
    ['Ujian Selesai',s.finishedAttempts,'check-circle','#e7f8ef'],
    ['Sedang Ujian',s.ongoingAttempts,'clock','#fff1e8']
  ];

  shell(`
    <section class="dashboard-modern">

      <div class="dash-welcome">
        <div>
          <span class="dash-eyebrow">RINGKASAN AKADEMIK</span>
          <h2>Selamat bekerja, ${d.role==='admin'?'Administrator':'Pengajar'}.</h2>
          <p>Dashboard · Pantau aktivitas pembelajaran, hasil ujian, dan prestasi siswa.</p>
        </div>
        <div class="dash-welcome-icon">▦</div>
      </div>

      <div class="dash-section-heading">
        <h3>Statistik Sistem</h3>
        <span>Data terkini</span>
      </div>

      <div class="dash-stat-grid">
        ${cards.map(c=>`
          <div class="dash-stat-card">
            <div class="dash-stat-icon" style="background:${c[3]}">
              <span>${esc(c[2])}</span>
            </div>
            <div>
              <small>${esc(c[0])}</small>
              <strong>${number(c[1])}</strong>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="dash-section-heading">
        <h3>Ringkasan Nilai</h3>
        <span>${number(s.gradedAttempts)} ujian telah dinilai</span>
      </div>

      <div class="dash-score-grid">
        <div class="dash-score-card">
          <small>Rata-rata Nilai</small>
          <strong>${percent(s.averageScore)}</strong>
          <span>Seluruh hasil yang sudah dinilai</span>
        </div>
        <div class="dash-score-card">
          <small>Nilai Tertinggi</small>
          <strong>${percent(s.highestScore)}</strong>
          <span>Prestasi nilai terbaik</span>
        </div>
        <div class="dash-score-card">
          <small>Nilai Terendah</small>
          <strong>${percent(s.lowestScore)}</strong>
          <span>Hasil ujian yang sudah dinilai</span>
        </div>
      </div>

      <div class="dash-section-heading">
        <h3>Kehadiran Hari Ini</h3>
        <span>${number(attendanceTotal)} catatan kehadiran</span>
      </div>

      <div class="dash-attendance-cards">
        ${['present','sick','permission','absent','late'].map(key=>`
          <div class="dash-attendance-card">
            <span class="dash-attendance-indicator"
                  style="background:${attendanceColors[key]}"></span>
            <small>${attendanceLabels[key]}</small>
            <strong>${number(attendanceToday[key])}</strong>
          </div>
        `).join('')}
      </div>

      <div class="dash-chart-grid">
        <div class="dash-panel">
          <div class="dash-panel-heading">
            <div>
              <h3>Grafik Rata-rata Nilai</h3>
              <p>Perkembangan nilai enam bulan terakhir</p>
            </div>
            <span class="dash-panel-icon">↗</span>
          </div>
          <div class="dash-score-chart">
            ${scoreChart}
          </div>
        </div>

        <div class="dash-panel">
          <div class="dash-panel-heading">
            <div>
              <h3>Grafik Kehadiran</h3>
              <p>Rekap kehadiran enam bulan terakhir</p>
            </div>
            <span class="dash-panel-icon">▥</span>
          </div>

          <div class="dash-attendance-legend">
            ${['present','sick','permission','absent','late'].map(key=>`
              <span>
                <i style="background:${attendanceColors[key]}"></i>
                ${attendanceLabels[key]}
              </span>
            `).join('')}
          </div>

          <div class="dash-attendance-chart">
            ${attendanceChart}
          </div>
        </div>
      </div>

      <div class="dash-bottom-grid">
        <div class="dash-panel">
          <div class="dash-panel-heading">
            <div>
              <h3>🏆 Siswa Berprestasi</h3>
              <p>10 siswa dengan rata-rata nilai terbaik</p>
            </div>
          </div>
          <div class="dash-ranking-list">
            ${ranking}
          </div>
        </div>

        <div class="dash-panel">
          <div class="dash-panel-heading">
            <div>
              <h3>Aktivitas Terbaru</h3>
              <p>Catatan aktivitas sistem</p>
            </div>
          </div>
          <div class="dash-activity-list">
            ${activities}
          </div>
        </div>
      </div>

    </section>
  `);
  return;
}


if(p==='users'){const [d]=await Promise.all([api('/users')]);shell(formBox('Tambah Pengguna',[{name:'name',label:'Nama'},{name:'username',label:'Username'},{name:'email',label:'Email (opsional)',type:'email',required:false},{name:'role',label:'Peran',type:'select',options:[{value:'teacher',label:'Pengajar'},{value:'admin',label:'Admin'}]}])+`<div class="panel"><h3>Daftar Pengguna</h3>${table(d.items,[['name','Nama'],['username','Username'],['email','Email'],['role','Peran'],['is_active','Aktif',x=>x.is_active?'Ya':'Tidak'],['id','Aksi',x=>`<button class="small-btn" data-toggle="${x.id}" data-active="${x.is_active?0:1}">${x.is_active?'Nonaktifkan':'Aktifkan'}</button>`]])}</div>`,p);bindForm('/users');document.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=async()=>{await api('/users/'+b.dataset.toggle,{method:'PATCH',body:JSON.stringify({isActive:b.dataset.active==='1'})});page(p)});return}

 
// =====================================================
// PENUGASAN GURU KE KELAS
// KHUSUS ADMIN
// =====================================================

if(p==='teacher-assignments'){
    const d=await api('/teacher-assignments');

    const teachers=d.teachers.filter(x=>Number(x.is_active)===1);
    const classes=d.classes.filter(x=>Number(x.is_active)===1);

    const teacherOptions=teachers.map(x=>
        `<option value="${x.id}">${esc(x.name)}</option>`
    ).join('');

    const classOptions=classes.map(x=>
        `<option value="${x.id}">${esc(x.name)} — ${esc(x.program_name||'')}</option>`
    ).join('');

    const content=`
    <div class="panel">
        <h3>Penugasan Guru ke Kelas</h3>
        <p class="muted">
            Pilih Guru dan kelas untuk memberikan hak akses mengajar.
        </p>

        <form id="teacher-assignment-form">
            <label>Guru</label>
            <select name="teacherId" required>
                <option value="">Pilih Guru</option>
                ${teacherOptions}
            </select>

            <label>Kelas</label>
            <select name="classId" required>
                <option value="">Pilih Kelas</option>
                ${classOptions}
            </select>

            <button class="primary" type="submit"
                ${!teachers.length||!classes.length?'disabled':''}>
                Simpan Penugasan
            </button>

            <div class="form-error"></div>
        </form>

        ${!teachers.length?'<p class="error">Belum ada Guru aktif.</p>':''}
        ${!classes.length?'<p class="error">Belum ada kelas aktif.</p>':''}
    </div>

    <div class="panel">
        <h3>Daftar Penugasan Guru</h3>
        <p class="muted">
            Guru hanya dapat diberikan akses sesuai kelas yang ditugaskan.
        </p>
        ${table(d.assignments,[
            ['teacher_name','Nama Guru'],
            ['class_name','Nama Kelas'],
            ['program_name','Program'],
            ['assigned_by_name','Ditugaskan Oleh'],
            ['assigned_at','Tanggal Penugasan'],
            ['id','Aksi',x=>
                `<button class="small-btn" data-unassign="${x.id}">Cabut Penugasan</button>`
            ]
        ])}
    </div>
    `;

    shell(content,p);

    const form=document.getElementById('teacher-assignment-form');

    form.onsubmit=async e=>{
        e.preventDefault();

        const button=form.querySelector('button[type="submit"]');
        const error=form.querySelector('.form-error');

        button.disabled=true;
        error.textContent='';

        try{
            const data=Object.fromEntries(new FormData(form));

            const result=await api('/teacher-assignments',{
                method:'POST',
                body:JSON.stringify({
                    teacherId:Number(data.teacherId),
                    classId:Number(data.classId)
                })
            });

            alert(
                result.alreadyAssigned
                ? 'Guru tersebut sudah ditugaskan ke kelas ini.'
                : 'Penugasan Guru berhasil disimpan.'
            );

            await page(p);

        }catch(e){
            error.textContent=e.message;
            button.disabled=false;
        }
    };

    document.querySelectorAll('[data-unassign]').forEach(button=>{
        button.onclick=async()=>{
            if(!confirm('Cabut penugasan Guru dari kelas ini?'))return;

            button.disabled=true;

            try{
                await api('/teacher-assignments/'+button.dataset.unassign,{
                    method:'DELETE'
                });

                alert('Penugasan Guru berhasil dicabut.');
                await page(p);

            }catch(e){
                alert(e.message);
                button.disabled=false;
            }
        };
    });

    return;
}

if(p==='training-packages'){
  const d=await api('/training-packages');
  shell(
   formBox('Tambah Paket Pelatihan',[
    {name:'name',label:'Nama Paket'},
    {name:'duration',label:'Durasi Pelatihan',placeholder:'Contoh: 3 bulan'},
    {name:'fee',label:'Biaya Paket (Rp)',type:'number',min:'0'}
   ])+
   '<div class="panel"><h3>Daftar Paket Pelatihan</h3>'+
   table(d.items,[
    ['name','Nama Paket'],
    ['duration','Durasi'],
    ['fee','Biaya',x=>'Rp '+Number(x.fee||0).toLocaleString('id-ID')],
    ['is_active','Status',x=>x.is_active?'Aktif':'Nonaktif'],
    ['id','Aksi',x=>'<button class="small-btn" data-package-edit="'+x.id+'">Ubah</button> <button class="small-btn" data-package-toggle="'+x.id+'" data-active="'+(x.is_active?0:1)+'">'+(x.is_active?'Nonaktifkan':'Aktifkan')+'</button>']
   ])+
   '</div>',p
  );
  bindForm('/training-packages');

  document.querySelectorAll('[data-package-edit]').forEach(b=>{
   b.onclick=async()=>{
    const item=d.items.find(x=>String(x.id)===b.dataset.packageEdit);
    if(!item)return;

    const modal=document.createElement('div');
    modal.className='modal';
    modal.innerHTML=`
     <form class="panel" id="edit-package-form">
      <h3>Edit Paket Pelatihan</h3>
      <label>Nama Paket<input name="name" required maxlength="150"></label>
      <label>Durasi<input name="duration" required maxlength="100"></label>
      <label>Biaya Paket (Rp)<input name="fee" type="number" min="0" step="1" required></label>
      <label>Status
       <select name="is_active">
        <option value="1">Aktif</option>
        <option value="0">Nonaktif</option>
       </select>
      </label>
      <button type="submit" class="primary">Simpan Perubahan</button>
      <button type="button" class="small-btn" id="cancel-edit-package">Batal</button>
      <div class="error form-error"></div>
     </form>`;

    document.body.appendChild(modal);

    const form=modal.querySelector('#edit-package-form');
    form.elements.name.value=item.name||'';
    form.elements.duration.value=item.duration||'';
    form.elements.fee.value=item.fee??0;
    form.elements.is_active.value=String(Number(item.is_active));

    modal.querySelector('#cancel-edit-package').onclick=()=>modal.remove();

    form.onsubmit=async e=>{
     e.preventDefault();
     const o=Object.fromEntries(new FormData(form));
     const fee=Number(o.fee);
     const error=form.querySelector('.form-error');
     error.textContent='';

     if(!o.name.trim()||!o.duration.trim()||
        !Number.isSafeInteger(fee)||fee<0){
      error.textContent='Nama, durasi, atau biaya tidak valid.';
      return;
     }

     try{
      await api('/training-packages/'+item.id,{
       method:'PATCH',
       body:JSON.stringify({
        name:o.name.trim(),
        duration:o.duration.trim(),
        fee,
        is_active:Number(o.is_active)
       })
      });
      modal.remove();
      page(p);
     }catch(err){
      error.textContent=err.message;
     }
    };
   };
  });

  document.querySelectorAll('[data-package-toggle]').forEach(b=>{
   b.onclick=async()=>{
    const item=d.items.find(x=>String(x.id)===b.dataset.packageToggle);
    if(!item)return;
    try{
     await api('/training-packages/'+item.id,{
      method:'PATCH',
      body:JSON.stringify({
       name:item.name,
       duration:item.duration,
       fee:item.fee,
       is_active:Number(b.dataset.active)
      })
     });
     page(p);
    }catch(e){alert(e.message)}
   };
  });
  return;
 }


 if(p==='students-import'){
  shell(
   '<div class="panel"><h3>Import Master Data Siswa</h3>'+
   '<p>Gunakan template resmi agar susunan kolom sesuai. Mendukung Excel XLSX dan CSV.</p>'+
   '<button type="button" class="small-btn" id="download-student-template">Download Template Excel</button>'+
   '<form id="student-import-form" class="data-form" style="margin-top:16px">'+
   '<div class="form-grid"><label>Pilih File Excel (.xlsx) atau CSV (.csv)'+
   '<input type="file" name="file" accept=".xlsx,.csv" required></label></div>'+
   '<button type="submit" class="primary">Periksa dan Preview</button>'+
   '<div class="error form-error"></div></form></div>'+
   '<div id="student-import-preview"></div>',p
  );

  const form=document.getElementById('student-import-form');
  const previewPanel=document.getElementById('student-import-preview');

  document.getElementById('download-student-template').onclick=async()=>{
   const button=document.getElementById('download-student-template');
   button.disabled=true;
   try{
    const response=await fetch('/api/students/import/template',{
     credentials:'same-origin'
    });
    if(!response.ok){
     let message='Gagal mengunduh template Excel.';
     try{
      const data=await response.json();
      message=data.error||message;
     }catch{}
     throw new Error(message);
    }

    const blob=await response.blob();
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;
    link.download='template-master-siswa.xlsx';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
   }catch(error){
    alert(error.message);
   }finally{
    button.disabled=false;
   }
  };

  form.onsubmit=async event=>{
   event.preventDefault();

   const button=form.querySelector('button[type="submit"]');
   const error=form.querySelector('.form-error');
   const file=form.querySelector('input[type="file"]').files[0];

   error.textContent='';
   previewPanel.innerHTML='';

   if(!file){
    error.textContent='Silakan pilih file terlebih dahulu.';
    return;
   }

   if(!/\.(xlsx|csv)$/i.test(file.name)){
    error.textContent='Format file harus XLSX atau CSV.';
    return;
   }

   if(file.size===0){
    error.textContent='File yang dipilih kosong.';
    return;
   }

   if(file.size>5*1024*1024){
    error.textContent='Ukuran file maksimal 5 MB.';
    return;
   }

   button.disabled=true;
   button.textContent='Memeriksa file...';
   previewPanel.innerHTML='<div class="panel">Sedang membaca dan memvalidasi data siswa...</div>';

   try{
    const formData=new FormData();
    formData.append('file',file);

    const response=await fetch('/api/students/import/preview',{
     method:'POST',
     body:formData,
     credentials:'same-origin'
    });

    const result=await response.json();

    if(!response.ok){
     throw new Error(result.error||'Gagal memeriksa file.');
    }

    if(!Array.isArray(result.items)){
     throw new Error('Format respons preview tidak sesuai.');
    }

    const valid=result.items.filter(item=>item.valid);
    const invalid=result.items.filter(item=>!item.valid);
    const money=value=>'Rp '+Number(value||0).toLocaleString('id-ID');

    let html='<div class="panel">';
    html+='<h3>Preview Import Siswa</h3>';
    html+='<p>File: <b>'+esc(result.source||file.name)+'</b></p>';
    html+='<p>Total baris: <b>'+result.total+'</b> | Valid: <b>'+valid.length+'</b> | Tidak valid: <b>'+invalid.length+'</b></p>';

    if(valid.length){
     html+='<h3>Data Valid</h3>';
     html+=table(valid,[
      ['rowNumber','Baris'],
      ['nis','NIS'],
      ['name','Nama'],
      ['email','Email'],
      ['className','Kelas'],
      ['packageName','Paket Pelatihan'],
      ['discount','Diskon',item=>money(item.discount)],
      ['totalFee','Total Tagihan',item=>money(item.totalFee)]
     ]);
    }

    if(invalid.length){
     html+='<h3>Data Tidak Valid</h3>';
     html+=table(invalid,[
      ['rowNumber','Baris'],
      ['nis','NIS'],
      ['name','Nama'],
      ['className','Kelas'],
      ['packageName','Paket Pelatihan'],
      ['errors','Keterangan',item=>esc(Array.isArray(item.errors)?item.errors.join(', '):'Periksa data')]
     ]);
     html+='<p class="error">Masih terdapat data tidak valid. Perbaiki file dan lakukan preview ulang sebelum impor.</p>';
    }

    if(!result.items.length){
     html+='<p class="error">Tidak ditemukan data siswa dalam file.</p>';
    }

    if(valid.length>0&&invalid.length===0){
     html+='<p>Semua baris lolos validasi. Periksa kembali data sebelum disimpan.</p>';
     html+='<button type="button" class="primary" id="confirm-student-import">Konfirmasi dan Import '+valid.length+' Siswa</button>';
    }

    html+='</div>';
    previewPanel.innerHTML=html;

    const confirmButton=document.getElementById('confirm-student-import');

    if(confirmButton){
     confirmButton.onclick=async()=>{
      const approved=window.confirm(
       'Anda akan mengimpor '+valid.length+' siswa. Lanjutkan?'
      );

      if(!approved)return;

      confirmButton.disabled=true;
      confirmButton.textContent='Sedang mengimport...';

      try{
       const saved=await api('/students/import',{
        method:'POST',
        body:JSON.stringify({rows:valid})
       });

       previewPanel.innerHTML=
        '<div class="panel">'+
        '<h3>Import Siswa Berhasil</h3>'+
        '<p><b>'+Number(saved.imported||0)+'</b> siswa berhasil dibuat.</p>'+
        '<p>Password awal: <b>123456</b></p>'+
        '<p>Seluruh siswa wajib mengganti password saat login pertama.</p>'+
        '<button type="button" class="primary" id="back-student-list">Kembali ke Master Data Siswa</button>'+
        '</div>';

       document.getElementById('back-student-list').onclick=()=>page('students');

      }catch(importError){
       alert(importError.message);
       confirmButton.disabled=false;
       confirmButton.textContent='Coba Import Kembali';
      }
     };
    }

   }catch(errorException){
    previewPanel.innerHTML='';
    error.textContent=errorException.message;
   }finally{
    button.disabled=false;
    button.textContent='Periksa dan Preview';
   }
  };

  return;
 }

 if(p==='students'){
  const [d,c,pkg]=await Promise.all([
   api('/students'),api('/classes'),api('/training-packages')
  ]);
  const activePackages=pkg.items.filter(x=>Number(x.is_active)===1);
  const activeClasses=c.items.filter(x=>Number(x.is_active)===1);

  const createForm=formBox('Tambah Siswa',[
   {name:'name',label:'Nama Lengkap'},
   {name:'nis',label:'NIS (untuk login)'},
   {name:'email',label:'Email (opsional)',type:'email',required:false},
   {name:'classId',label:'Kelas',type:'select',options:activeClasses.map(x=>({value:x.id,label:x.name+' - '+x.program_name}))},
   {name:'trainingPackageId',label:'Paket Pelatihan',type:'select',options:activePackages.map(x=>({value:x.id,label:x.name+' - Rp '+Number(x.fee).toLocaleString('id-ID')}))},
   {name:'discount',label:'Diskon (Rp)',type:'number',min:'0'},
   {name:'is_active',label:'Status Akun',type:'select',options:[{value:1,label:'Aktif'},{value:0,label:'Nonaktif'}]}
  ]);

  const list='<div class="panel student-master-panel"><h3>Master Data Siswa</h3><button type="button" class="small-btn" id="open-student-import">Import Excel</button>'+
   table(d.items,[
    ['nis','NIS'],
    ['name','Nama'],
    ['program_name','Program'],
    ['class_name','Kelas'],
    ['package_name_snapshot','Paket'],
    ['package_fee','Biaya Paket',x=>'Rp '+Number(x.package_fee||0).toLocaleString('id-ID')],
    ['discount','Diskon',x=>'Rp '+Number(x.discount||0).toLocaleString('id-ID')],
    ['total_fee','Total Tagihan',x=>'Rp '+Number(x.total_fee||0).toLocaleString('id-ID')],
    ['paid','Sudah Dibayar',x=>'Rp '+Number(x.paid||0).toLocaleString('id-ID')],
    ['balance','Sisa Tagihan',x=>'Rp '+Number(x.balance||0).toLocaleString('id-ID')],
    ['payment_status','Status Pembayaran',x=>Number(x.total_fee||0)===0&&x.enrollment_id?'Lunas':x.payment_status],
    ['is_active','Akun',x=>x.is_active?'Aktif':'Nonaktif'],
    ['id','Aksi',x=>'<div class="student-actions"><button class="small-btn" data-student-edit="'+x.id+'">Edit</button><button class="small-btn" data-student-delete="'+x.id+'">Hapus</button><button class="small-btn" data-student-payments="'+x.id+'">Riwayat / Bayar</button></div>']
   ])+'</div><div id="student-payment-panel"></div>';

  shell(createForm+list,p);
  document.getElementById('open-student-import').onclick=()=>page('students-import');
  document.querySelectorAll('[data-student-edit]').forEach(b=>{
   b.onclick=async()=>{
    const s=d.items.find(x=>String(x.id)===b.dataset.studentEdit);
    if(!s)return;

    const ask=(label,value)=>{
     const result=prompt(label,value??'');
     return result===null?null:result.trim();
    };

    const name=ask('Nama lengkap:',s.name);
    if(name===null)return;
    const nis=ask('NIS / ID login:',s.nis);
    if(nis===null)return;
    const email=ask('Email (boleh kosong):',s.email||'');
    if(email===null)return;

    const classChoices=activeClasses.map(x=>x.id+' = '+x.name+' - '+x.program_name).join('\n');
    const packageChoices=activePackages.map(x=>x.id+' = '+x.name+' - Rp '+Number(x.fee).toLocaleString('id-ID')).join('\n');

    const classRaw=ask('Pilih ID kelas:\n'+classChoices,s.class_id);
    if(classRaw===null)return;
    const packageRaw=ask('Pilih ID paket pelatihan:\n'+packageChoices,s.training_package_id);
    if(packageRaw===null)return;
    const discountRaw=ask('Diskon dalam Rupiah:',s.discount||0);
    if(discountRaw===null)return;
    const activeRaw=ask('Status akun: 1 = Aktif, 0 = Nonaktif',s.is_active?1:0);
    if(activeRaw===null)return;

    const payload={
     name:name,
     nis:nis,
     email:email,
     classId:Number(classRaw),
     trainingPackageId:Number(packageRaw),
     discount:Number(discountRaw),
     is_active:Number(activeRaw)
    };

    if(!payload.name||!payload.nis||
       !Number.isInteger(payload.classId)||
       !Number.isInteger(payload.trainingPackageId)||
       !Number.isSafeInteger(payload.discount)||
       payload.discount<0||
       ![0,1].includes(payload.is_active)){
     alert('Data tidak valid. Periksa kembali isian.');
     return;
    }

    if(!confirm('Simpan perubahan data siswa '+name+'?'))return;

    try{
     await api('/students/'+s.id,{
      method:'PATCH',
      body:JSON.stringify(payload)
     });
     alert('Data siswa berhasil diperbarui.');
     page('students');
    }catch(err){
     alert(err.message);
    }
   };
  });

  document.querySelectorAll('[data-student-delete]').forEach(b=>{
   b.onclick=async()=>{
    const s=d.items.find(x=>String(x.id)===b.dataset.studentDelete);
    if(!s)return;

    if(!confirm(
     'PERHATIAN: Hapus siswa '+s.name+' (NIS '+s.nis+')?\n\n'+
     'Penghapusan hanya berhasil jika siswa belum memiliki riwayat transaksi atau aktivitas terkait.\n'+
     'Jika masih memiliki data terkait, sistem akan menolak penghapusan.'
    ))return;

    try{
     await api('/students/'+s.id,{method:'DELETE'});
     alert('Data siswa berhasil dihapus.');
     page('students');
    }catch(err){
     alert(err.message+'\n\nJika siswa masih memiliki riwayat, silakan nonaktifkan akun melalui Edit.');
    }
   };
  });


  const studentForm=document.querySelector('.data-form');
  if(studentForm){
   studentForm.onsubmit=async e=>{
    e.preventDefault();
    const btn=studentForm.querySelector('button');
    btn.disabled=true;
    try{
     const o=Object.fromEntries(new FormData(studentForm));
     const result=await api('/students',{
      method:'POST',
      body:JSON.stringify({
       name:o.name,
       nis:o.nis,
       email:o.email,
       classId:Number(o.classId),
       trainingPackageId:Number(o.trainingPackageId),
       discount:Number(o.discount||0),
       is_active:Number(o.is_active)
      })
     });
     alert('Siswa berhasil dibuat.\\nNIS: '+o.nis+'\\nPassword awal: '+result.initialPassword+'\\nSiswa wajib mengganti password saat login pertama.');
     page(p);
    }catch(err){
     studentForm.querySelector('.form-error').textContent=err.message;
    }finally{
     btn.disabled=false;
    }
   };
  }

  document.querySelectorAll('[data-student-payments]').forEach(b=>{
   b.onclick=async()=>{
    const panel=document.getElementById('student-payment-panel');
    panel.innerHTML='<div class="panel">Memuat riwayat pembayaran...</div>';
    try{
     const detail=await api('/students/'+b.dataset.studentPayments+'/payments');
     const enrollments=detail.enrollments||[];
     const payable=enrollments.filter(x=>Number(x.balance)>0);
     const options=payable.map(x=>'<option value="'+x.id+'">'+
      esc(x.package_name_snapshot)+' - Sisa Rp '+Number(x.balance).toLocaleString('id-ID')+
      '</option>').join('');

     let html='<div class="panel"><h3>Riwayat Pembayaran: '+esc(detail.student.name)+
      ' ('+esc(detail.student.nis)+')</h3>';

     html+=table(enrollments,[
      ['package_name_snapshot','Paket'],
      ['class_name','Kelas'],
      ['total_fee','Total',x=>'Rp '+Number(x.total_fee||0).toLocaleString('id-ID')],
      ['paid','Dibayar',x=>'Rp '+Number(x.paid||0).toLocaleString('id-ID')],
      ['balance','Sisa',x=>'Rp '+Number(x.balance||0).toLocaleString('id-ID')],
      ['status','Status']
     ]);

     if(payable.length){
      const localDate=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
      html+='<h3>Catat Pembayaran</h3>'+
       '<form id="student-payment-form" class="data-form">'+
       '<div class="form-grid">'+
       '<label>Paket / Tagihan<select name="enrollmentId" required>'+options+'</select></label>'+
       '<label>Tanggal Pembayaran<input type="date" name="paymentDate" value="'+localDate+'" required></label>'+
       '<label>Jumlah Pembayaran (Rp)<input type="number" name="amount" min="1" required></label>'+
       '<label>Metode Pembayaran<select name="paymentMethod"><option>Tunai</option><option>Transfer Bank</option><option>QRIS</option><option>Lainnya</option></select></label>'+
       '<label>Catatan<textarea name="notes" rows="2"></textarea></label>'+
       '</div><button class="primary">Simpan Pembayaran</button>'+
       '<div class="error form-error"></div></form>';
     }else{
      html+='<p class="muted">Tidak ada tagihan tersisa untuk dibayar.</p>';
     }

     html+='<h3>Riwayat Transaksi</h3>'+
      table(detail.payments,[
       ['payment_date','Tanggal'],
       ['package_name_snapshot','Paket'],
       ['amount','Jumlah',x=>'Rp '+Number(x.amount||0).toLocaleString('id-ID')],
       ['payment_method','Metode'],
       ['notes','Catatan'],
       ['recorded_by_name','Dicatat Oleh']
      ])+'</div>';

     panel.innerHTML=html;
     const paymentForm=document.getElementById('student-payment-form');
     if(paymentForm){
      paymentForm.onsubmit=async e=>{
       e.preventDefault();
       const btn=paymentForm.querySelector('button');
       btn.disabled=true;
       try{
        const o=Object.fromEntries(new FormData(paymentForm));
        const result=await api('/students/'+detail.student.id+'/payments',{
         method:'POST',
         body:JSON.stringify({
          enrollmentId:Number(o.enrollmentId),
          amount:Number(o.amount),
          paymentDate:o.paymentDate,
          paymentMethod:o.paymentMethod,
          notes:o.notes
         })        });
        alert('Pembayaran berhasil disimpan. Sisa tagihan: Rp '+Number(result.remainingBalance).toLocaleString('id-ID'));
        page('students');
       }catch(err){
        paymentForm.querySelector('.form-error').textContent=err.message;
       }finally{
        btn.disabled=false;
       }
      };
     }
    }catch(err){
     panel.innerHTML='<div class="panel"><div class="error">'+esc(err.message)+'</div></div>';
    }
   };
  });
  return;
 }

 if(p==='programs'){
 const [a,b]=await Promise.all([api('/programs'),api('/classes')]);

 shell(
  formBox('Tambah Program',[
   {name:'name',label:'Nama Program'},
   {name:'description',label:'Deskripsi',type:'textarea',required:false}
  ])+
  '<div class="panel"><h3>Program</h3>'+
  table(a.items,[['name','Nama'],['description','Deskripsi']])+
  '</div>'+
  formBox('Tambah Kelas',[
   {name:'programId',label:'Program',type:'select',options:a.items.map(x=>({value:x.id,label:x.name}))},
   {name:'name',label:'Nama Kelas'},
   {name:'startDate',label:'Tanggal Mulai',type:'date',required:false},
   {name:'endDate',label:'Tanggal Selesai',type:'date',required:false}
  ])+
  '<div class="panel"><h3>Daftar Kelas</h3>'+
  table(b.items,[
   ['name','Kelas'],
   ['program_name','Program'],
   ['start_date','Mulai'],
   ['end_date','Selesai'],
   ['student_count','Jumlah Siswa'],
   ['id','Aksi',x=>'<button class="small-btn" data-edit-class="'+x.id+'">Edit</button>']
  ])+
  '</div>',p
 );

 bindForm('/programs');

 const forms=document.querySelectorAll('.data-form');
 forms[1].onsubmit=async e=>{
  e.preventDefault();
  const o=Object.fromEntries(new FormData(e.currentTarget));
  try{
   await api('/classes',{
    method:'POST',
    body:JSON.stringify({
     programId:Number(o.programId),
     name:o.name,
     startDate:o.startDate,
     endDate:o.endDate
    })
   });
   page(p);
  }catch(x){
   forms[1].querySelector('.form-error').textContent=x.message;
  }
 };

 document.querySelectorAll('[data-edit-class]').forEach(btn=>{
  btn.onclick=async()=>{
   const item=b.items.find(x=>String(x.id)===btn.dataset.editClass);
   if(!item)return;

   const name=prompt('Nama Kelas:',item.name);
   if(name===null)return;
   if(!name.trim()){
    alert('Nama kelas wajib diisi.');
    return;
   }

   const choices=['0: Tanpa pilihan',...a.items.map(x=>x.id+': '+x.name)].join('\n');
   const raw=prompt('Masukkan ID Program:\n'+choices,item.program_id);
   if(raw===null)return;

   const programId=Number(raw);
   if(!Number.isInteger(programId)||!a.items.some(x=>Number(x.id)===programId)){
    alert('ID Program tidak valid.');
    return;
   }

   const startDate=prompt('Tanggal Mulai (YYYY-MM-DD):',item.start_date||'');
   if(startDate===null)return;

   const endDate=prompt('Tanggal Selesai (YYYY-MM-DD):',item.end_date||'');
   if(endDate===null)return;

   try{
    btn.disabled=true;
    await api('/classes/'+item.id,{
     method:'PUT',
     body:JSON.stringify({
      name:name.trim(),
      programId,
      startDate,
      endDate
     })
    });
    alert('Data kelas berhasil diperbarui.');
    page('programs');
   }catch(e){
    alert(e.message);
    btn.disabled=false;
   }
  };
 });

 return;
}if(p==='subjects'){
 const [d,pr]=await Promise.all([api('/subjects'),api('/programs')]);
 shell(formBox('Tambah Mata Pelajaran',[
  {name:'name',label:'Nama Mata Pelajaran'},
  {name:'programId',label:'Program (opsional)',type:'select',required:false,options:[{value:'',label:'Tanpa program'},...pr.items.map(x=>({value:x.id,label:x.name}))]},
  {name:'description',label:'Deskripsi',type:'textarea',required:false}
 ])+'<div class="panel"><h3>Daftar Mata Pelajaran</h3>'+
 table(d.items,[
  ['name','Mata Pelajaran'],
  ['program_name','Program'],
  ['description','Deskripsi'],
  ['id','Aksi',x=>'<button class="small-btn" data-edit-subject="'+x.id+'">Edit</button>']
 ])+'</div>',p);

 bindForm('/subjects',o=>({
  name:o.name,
  programId:o.programId?Number(o.programId):null,
  description:o.description
 }));

 document.querySelectorAll('[data-edit-subject]').forEach(btn=>{
  btn.onclick=async()=>{
   const item=d.items.find(x=>String(x.id)===btn.dataset.editSubject);
   if(!item)return;

   const name=prompt('Nama Mata Pelajaran:',item.name);
   if(name===null)return;
   if(!name.trim()){alert('Nama wajib diisi.');return;}

   const choices=['0: Tanpa program',...pr.items.map(x=>x.id+': '+x.name)].join('\n');
   const raw=prompt('Masukkan ID Program:\n'+choices,item.program_id||0);
   if(raw===null)return;

   const programId=raw.trim()===''||raw.trim()==='0'?null:Number(raw);
   if(programId!==null&&!pr.items.some(x=>Number(x.id)===programId)){
    alert('ID Program tidak valid.');
    return;
   }

   const description=prompt('Deskripsi:',item.description||'');
   if(description===null)return;

   try{
    btn.disabled=true;
    await api('/subjects/'+item.id,{
     method:'PUT',
     body:JSON.stringify({
      name:name.trim(),
      programId,
      description
     })
    });
    alert('Mata Pelajaran berhasil diperbarui.');
    page('subjects');
   }catch(e){
    alert(e.message);
    btn.disabled=false;
   }
  };
 });
 return;
}
if(p==='questions'){const [d,s]=await Promise.all([api('/questions'),api('/subjects')]);const importPanel=`<div class="panel"><h3>Impor Soal dari File</h3><p class="muted">Format: PDF berbasis teks, Word DOCX, atau Excel XLSX. PDF hasil scan/gambar memerlukan OCR. File diproses sementara dan tidak disimpan di folder publik.</p><form id="question-import"><div class="form-grid"><label>Mata Pelajaran<select name="subjectId" required>${s.items.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><label>Pilih File<input type="file" name="file" accept=".pdf,.docx,.xlsx" required></label></div><button class="primary" type="submit">Baca File & Pratinjau</button><div class="error form-error" id="import-error"></div></form><div id="import-preview" hidden><p id="import-summary" class="muted"></p><label>Pratinjau data soal (JSON dapat diperbaiki sebelum impor)<textarea id="import-json" rows="14" style="width:100%;font-family:monospace"></textarea></label><button class="primary" id="confirm-import" type="button">Konfirmasi & Simpan ke Bank Soal</button><div class="error" id="confirm-error"></div></div></div>`;shell(formBox('Tambah Soal',[{name:'subjectId',label:'Mata Pelajaran',type:'select',options:s.items.map(x=>({value:x.id,label:x.name}))},{name:'type',label:'Jenis Soal',type:'select',options:[{value:'multiple_choice',label:'Pilihan Ganda'},{value:'true_false',label:'Benar / Salah'},{value:'essay',label:'Esai'}]},{name:'prompt',label:'Pertanyaan',type:'textarea'},{name:'optA',label:'Opsi A (untuk pilihan ganda)',required:false},{name:'optB',label:'Opsi B',required:false},{name:'optC',label:'Opsi C',required:false},{name:'optD',label:'Opsi D',required:false},{name:'correct',label:'Jawaban benar (A/B/C/D)',required:false},{name:'points',label:'Bobot nilai',type:'number',min:'0.1'}])+importPanel+`<div class="panel"><h3>Bank Soal</h3>${table(d.items,[['id','No.',(x,i)=>i+1],['subject_name','Mapel'],['type','Jenis'],['prompt','Pertanyaan'],['difficulty','Kesulitan'],['points','Bobot']])}</div>`,p);const f=document.querySelector('.data-form');f.onsubmit=async e=>{e.preventDefault();const o=Object.fromEntries(new FormData(f));const opts=['A','B','C','D'].map(l=>({text:o['opt'+l],isCorrect:o.correct===l})).filter(x=>x.text);try{await api('/questions',{method:'POST',body:JSON.stringify({subjectId:Number(o.subjectId),type:o.type,prompt:o.prompt,points:Number(o.points)||1,options:opts})});page(p)}catch(x){f.querySelector('.form-error').textContent=x.message}};const importForm=document.getElementById('question-import');importForm.onsubmit=async e=>{e.preventDefault();const err=document.getElementById('import-error');err.textContent='';const b=importForm.querySelector('button');b.disabled=true;try{const fd=new FormData(importForm);const r=await fetch('/api/questions/import/preview',{method:'POST',body:fd,credentials:'same-origin'});const result=await r.json();if(!r.ok)throw Error(result.error||'Gagal membaca file.');document.getElementById('import-json').value=JSON.stringify(result.items,null,2);document.getElementById('import-summary').textContent=`File: ${result.source} · ${result.total} soal terdeteksi · ${result.needsReview} perlu pemeriksaan kunci/isi.`;document.getElementById('import-preview').hidden=false;}catch(x){err.textContent=x.message}finally{b.disabled=false}};document.getElementById('confirm-import').onclick=async()=>{const err=document.getElementById('confirm-error');err.textContent='';try{const questions=JSON.parse(document.getElementById('import-json').value);const subjectId=Number(importForm.elements.subjectId.value);const result=await api('/questions/import/confirm',{method:'POST',body:JSON.stringify({subjectId,questions})});alert(`${result.imported} soal berhasil dimasukkan ke bank soal.`);page(p)}catch(x){err.textContent=x.message}};return}
 if(p==='exams'&&me.role==='student'){
 const d=await api('/exams');
 const columns=[
  ['title','Ujian'],
  ['subject_name','Mata Pelajaran'],
  ['duration_minutes','Durasi (menit)'],
  ['question_count','Jumlah Soal'],
  ['attempts','Percobaan'],
  ['id','Aksi',x=>'<button class="small-btn" data-start="'+x.id+'">Mulai / Lanjut</button>']
 ];
 shell('<div class="panel"><h3>Ujian Tersedia</h3>'+table(d.items,columns)+'</div>',p);
 document.querySelectorAll('[data-start]').forEach(b=>{
  b.onclick=async()=>{
   try{
    const result=await api('/exams/'+b.dataset.start+'/start',{method:'POST',body:'{}'});
    takeExam(result.attemptId);
   }catch(e){alert(e.message)}
  };
 });
 return;
}
if(p==='exams'){const [d,s,q,c]=await Promise.all([api('/exams'),api('/subjects'),api('/questions').catch(()=>({items:[]})),api('/classes').catch(()=>({items:[]}))]);const isStudent=me.role==='student';shell((isStudent?'':formBox('Buat Paket Ujian',[{name:'subjectId',label:'Mata Pelajaran',type:'select',options:s.items.map(x=>({value:x.id,label:x.name}))},{name:'title',label:'Judul Ujian'},{name:'durationMinutes',label:'Durasi (menit)',type:'number',min:1},{name:'passScore',label:'Nilai lulus (%)',type:'number',min:0},{name:'maxAttempts',label:'Maksimal percobaan',type:'number',min:1},{name:'instructions',label:'Petunjuk',type:'textarea',required:false}])+(isStudent?'':`<div class="panel"><h3>Tambahkan Banyak Soal ke Paket</h3><form id="bulk-questions"><div class="form-grid"><label>Paket Ujian<select name="examId" required>${d.items.map(x=>`<option value="${x.id}">${esc(x.title)}</option>`).join('')}</select></label></div><label>Cari soal<input id="question-search" type="text" placeholder="Cari berdasarkan isi soal..."></label><div id="bulk-question-list" style="max-height:350px;overflow:auto;margin:12px 0">${q.items.map(x=>`<label class="option bulk-question" data-search="${esc(x.prompt.toLowerCase())}" style="display:block;padding:8px"><input type="checkbox" name="questionIds" value="${x.id}"> <b>#${x.id}</b> ${esc(x.prompt.slice(0,180))}</label>`).join('')}</div><p class="muted" id="bulk-count">0 soal dipilih</p><button class="primary" type="submit">Tambahkan Soal Terpilih</button><div class="error form-error"></div></form></div>`+`<div class="panel"><h3>Tugaskan Paket Ujian ke Kelas</h3><form id="assign-class"><label>Paket Ujian<select name="examId" required>${d.items.map(x=>`<option value="${x.id}">${esc(x.title)}</option>`).join('')}</select></label><label>Kelas Tujuan<select name="classId" required>${c.items.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><button class="primary" type="submit">Tugaskan ke Kelas</button><div class="error form-error"></div></form></div>`)+`<div class="panel"><h3>${isStudent?'Ujian Tersedia':'Paket Ujian'}</h3>${table(d.items,isStudent?[['title','Ujian'],['subject_name','Mata Pelajaran'],['duration_minutes','Durasi'],['question_count','Jumlah Soal'],['attempts','Percobaan'],['id','Aksi',x=>`<button class="small-btn" data-start="${x.id}">Mulai / Lanjut</button>`]]:[['title','Judul'],['subject_name','Mapel'],['duration_minutes','Durasi'],['question_count','Soal'],['class_names','Kelas',x=>esc(x.class_names||'Belum ditugaskan')],['status','Status'],['id','Aksi',x=>`<button class="small-btn" data-edit-exam="${x.id}">Edit</button> <button class="small-btn" data-publish="${x.id}" data-status="${x.status}">${x.status==='published'?'Arsipkan':'Terbitkan'}</button>`]])}</div>`),p);if(!isStudent){bindForm('/exams',o=>({subjectId:Number(o.subjectId),title:o.title,durationMinutes:Number(o.durationMinutes),passScore:Number(o.passScore||70),maxAttempts:Number(o.maxAttempts||1),instructions:o.instructions}));const attach=document.getElementById('bulk-questions');
const search=document.getElementById('question-search');
const count=document.getElementById('bulk-count');
const updateCount=()=>{count.textContent=attach.querySelectorAll('input[name="questionIds"]:checked').length+' soal dipilih';};
attach.querySelectorAll('input[name="questionIds"]').forEach(el=>el.addEventListener('change',updateCount));
search.addEventListener('input',()=>{const term=search.value.toLowerCase();attach.querySelectorAll('.bulk-question').forEach(el=>{el.style.display=el.dataset.search.includes(term)?'block':'none';});});
attach.onsubmit=async e=>{
 e.preventDefault();
 const button=attach.querySelector('button[type="submit"]');
 const ids=[...attach.querySelectorAll('input[name="questionIds"]:checked')].map(el=>Number(el.value));
 if(!ids.length){attach.querySelector('.form-error').textContent='Pilih minimal satu soal.';return;}
 button.disabled=true;
 try{
  const examId=attach.elements.examId.value;
  const result=await api(`/exams/${examId}/questions/bulk`,{method:'POST',body:JSON.stringify({questionIds:ids})});
  alert(result.added+' soal berhasil ditambahkan. '+result.skipped+' soal dilewati.');
  page(p);
 }catch(x){
  attach.querySelector('.form-error').textContent=x.message;
 }finally{button.disabled=false;}
};
const assign=document.getElementById('assign-class');

if(assign){
 assign.onsubmit=async e=>{
  e.preventDefault();

  const button=assign.querySelector('button[type="submit"]');
  const error=assign.querySelector('.form-error');

  const examId=Number(assign.elements.examId.value);
  const classId=Number(assign.elements.classId.value);

  error.textContent='';

  if(!Number.isSafeInteger(examId)||examId<1||
     !Number.isSafeInteger(classId)||classId<1){
   error.textContent='Paket ujian atau kelas tidak valid.';
   return;
  }

  button.disabled=true;

  try{
   await api('/exams/'+examId+'/classes',{
    method:'POST',
    body:JSON.stringify({classId})
   });

   alert('Paket ujian berhasil ditugaskan ke kelas.');
   page(p);
  }catch(x){
   error.textContent=x.message;
  }finally{
   button.disabled=false;
  }
 };
}


document.querySelectorAll('[data-edit-exam]').forEach(b=>{
 b.onclick=()=>{
  const x=d.items.find(item=>Number(item.id)===Number(b.dataset.editExam));
  if(!x)return;

  const selected=(x.class_ids||'').split(',').filter(Boolean).map(Number);
  const modal=document.createElement('div');
  modal.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.65);display:grid;place-items:center;padding:14px;';

  modal.innerHTML=`
   <form id="edit-exam-form" class="panel" style="width:min(680px,100%);max-height:92vh;overflow:auto;margin:0">
    <h3>Edit Paket Ujian</h3>
    <div class="form-grid">
     <label>Judul Ujian<input name="title" maxlength="200" required value="${esc(x.title)}"></label>
     <label>Mata Pelajaran<select name="subjectId" required>
      ${s.items.map(v=>`<option value="${v.id}" ${Number(v.id)===Number(x.subject_id)?'selected':''}>${esc(v.name)}</option>`).join('')}
     </select></label>
     <label>Durasi (menit)<input name="durationMinutes" type="number" min="1" max="600" required value="${x.duration_minutes}"></label>
     <label>Nilai lulus (%)<input name="passScore" type="number" min="0" max="100" required value="${x.pass_score}"></label>
     <label>Maksimal percobaan<input name="maxAttempts" type="number" min="1" max="20" required value="${x.max_attempts}"></label>
    </div>
    <label>Petunjuk<textarea name="instructions" rows="3">${esc(x.instructions||'')}</textarea></label>
    <h3>Kelas Peserta</h3>
    <p class="muted">Pilih kelas yang ditugaskan. Jika tidak ada yang dipilih, ujian tersedia untuk semua kelas.</p>
    <div class="form-grid">
     ${c.items.map(k=>`<label class="option" style="padding:8px"><input type="checkbox" name="classIds" value="${k.id}" ${selected.includes(Number(k.id))?'checked':''}> ${esc(k.name)}</label>`).join('')}
    </div>
    <div class="error form-error" style="margin:10px 0"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
     <button class="primary" type="submit">Simpan Perubahan</button>
     <button class="small-btn" type="button" id="cancel-edit-exam">Batal</button>
    </div>
   </form>`;
  document.body.appendChild(modal);

  const form=modal.querySelector('#edit-exam-form');
  modal.querySelector('#cancel-edit-exam').onclick=()=>modal.remove();

  form.onsubmit=async e=>{
   e.preventDefault();
   const button=form.querySelector('button[type="submit"]');
   const error=form.querySelector('.form-error');
   error.textContent='';
   button.disabled=true;

   try{
    const classIds=[...form.querySelectorAll('input[name="classIds"]:checked')].map(el=>Number(el.value));
    await api('/exams/'+x.id,{
     method:'PUT',
     body:JSON.stringify({
      title:form.elements.title.value,
      subjectId:Number(form.elements.subjectId.value),
      durationMinutes:Number(form.elements.durationMinutes.value),
      passScore:Number(form.elements.passScore.value),
      maxAttempts:Number(form.elements.maxAttempts.value),
      instructions:form.elements.instructions.value,
      classIds
     })
    });
    alert('Paket ujian berhasil diperbarui.');
    modal.remove();
    page(p);
   }catch(err){
    error.textContent=err.message;
   }finally{
    button.disabled=false;
   }
  };
 };
});

document.querySelectorAll('[data-publish]').forEach(b=>b.onclick=async()=>{await api(`/exams/${b.dataset.publish}/status`,{method:'PATCH',body:JSON.stringify({status:b.dataset.status==='published'?'archived':'published'})});page(p)});}else document.querySelectorAll('[data-start]').forEach(b=>b.onclick=async()=>{try{const r=await api(`/exams/${b.dataset.start}/start`,{method:'POST',body:'{}'});takeExam(r.attemptId)}catch(e){alert(e.message)}});return}
 if(p==='results'||p==='my-results'){const d=await api(p==='results'?'/results':'/my-results');shell(`<div class="panel"><h3>${p==='results'?'Rekap Hasil Ujian':'Riwayat Hasil Saya'}</h3>${table(d.items,[['exam_title','Ujian'],['student_name','Siswa'],['attempt_number','Percobaan'],['status','Status'],['score','Nilai'],['max_score','Maks. Nilai'],['passed','Lulus',x=>x.passed===null?'Menunggu koreksi':x.passed?'Lulus':'Belum lulus'],...(p==='results'?[['id','Koreksi Esai',x=>`<button class="small-btn" data-review="${x.id}">Periksa</button>`]]:[])])}</div>`,p);document.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>reviewAttempt(b.dataset.review));return} if(p==='attendance'){
  const [d,u]=await Promise.all([
    api('/attendance'),
    api('/students')
  ]);

  const students=u.items||[];
  const attendance=Array.isArray(d)?d:[];

  const statusLabels={
    present:'Hadir',
    sick:'Sakit',
    permission:'Izin',
    absent:'Alpa',
    late:'Terlambat'
  };

  const now=new Date();
  const today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);

  shell(
    formBox('Catat Absensi',[
      {
        name:'studentId',
        label:'Siswa',
        type:'select',
        options:students.map(x=>({
          value:x.id,
          label:x.name
        }))
      },
      {
        name:'date',
        label:'Tanggal',
        type:'date'
      },
      {
        name:'status',
        label:'Status Kehadiran',
        type:'select',
        options:[
          {value:'present',label:'Hadir'},
          {value:'sick',label:'Sakit'},
          {value:'permission',label:'Izin'},
          {value:'absent',label:'Alpa'},
          {value:'late',label:'Terlambat'}
        ]
      },
      {
        name:'note',
        label:'Catatan',
        required:false
      }
    ])+
    '<div class="panel">'+
    '<h3>Riwayat Absensi</h3>'+
    '<p class="muted">Total catatan: '+attendance.length+'</p>'+
    table(attendance,[
      ['attendance_date','Tanggal'],
      ['student_name','Siswa'],
      ['nis','NIS'],
      ['class_name','Kelas'],
      ['status','Status',x=>statusLabels[x.status]||x.status],
      ['note','Catatan']
    ])+
    '</div>',
    p
  );

  const attendanceDateInput=document.querySelector('input[name="date"]');
  if(attendanceDateInput&&!attendanceDateInput.value){
    attendanceDateInput.value=today;
  }

  bindForm('/attendance',o=>({
    studentId:Number(o.studentId),
    date:o.date,
    status:o.status,
    note:o.note
  }));

  return;
}if(p==='reports'){
  const d=await api('/reports/summary');

  const number=v=>Number(v||0).toLocaleString('id-ID');
  const percent=v=>Number(v||0).toFixed(1)+'%';

  const examStatus={
    draft:'Draft',
    published:'Diterbitkan',
    archived:'Diarsipkan'
  };

  const examRows=(d.exams||[]).map(x=>({
    status:examStatus[x.status]||x.status,
    total:x.total
  }));

  const attendanceRows=(d.attendance||[]).map(x=>({
    attendance_date:x.attendance_date,
    status:({
      present:'Hadir',
      sick:'Sakit',
      permission:'Izin',
      absent:'Alpa',
      late:'Terlambat'
    })[x.status]||x.status,
    total:x.total
  }));

  const statCard=(label,value,detail)=>`
    <div class="panel">
      <small class="muted">${label}</small>
      <h2 style="font-size:27px;margin:10px 0 4px">${value}</h2>
      <small class="muted">${detail}</small>
    </div>
  `;

  const totalExams=(d.exams||[])
    .reduce((sum,x)=>sum+Number(x.total||0),0);

  const student=d.students||{};
  const payment=d.payments||{};
  const attempt=d.attempts||{};

  shell(
    '<div class="dash-stat-grid">'+
      statCard('Total Siswa',number(student.total),'Seluruh peserta terdaftar')+
      statCard('Siswa Aktif',number(student.active),'Akun siswa aktif')+
      statCard('Siswa Tidak Aktif',number(student.inactive),'Akun siswa nonaktif')+
      statCard('Total Pembayaran','Rp '+number(payment.total_paid),number(payment.transaction_count)+' transaksi')+
      statCard('Total Paket Ujian',number(totalExams),'Seluruh status ujian')+
      statCard('Total Percobaan',number(attempt.total),'Seluruh pengerjaan ujian')+
      statCard('Ujian Selesai Dinilai',number(attempt.graded),'Sudah dikoreksi')+
      statCard('Rata-rata Nilai',percent(attempt.average_score),'Dari ujian yang sudah dinilai')+
    '</div>'+

    '<div class="panel">'+
      '<h3>Rekap Status Paket Ujian</h3>'+
      table(examRows,[['status','Status Ujian'],['total','Jumlah']])+
    '</div>'+

    '<div class="panel">'+
      '<h3>Rekap Kehadiran</h3>'+
      table(attendanceRows,[
        ['attendance_date','Tanggal'],
        ['status','Status'],
        ['total','Jumlah']
      ])+
    '</div>'+

    '<div class="panel">'+
      '<h3>Ringkasan Pengerjaan Ujian</h3>'+
      table([
        {status:'Sudah dinilai',total:attempt.graded||0},
        {status:'Menunggu penilaian',total:attempt.submitted||0}
      ],[['status','Status'],['total','Jumlah']])+
    '</div>',
    p
  );
  return;
}if(p==='institution'){
  const d=await api('/institution');

  const fields=[
    ['institutionName','Nama Lembaga','institution_name'],
    ['officialAddress','Alamat Resmi','official_address'],
    ['publicHttpsUrl','Alamat Publik HTTPS','public_https_url'],
    ['logoPath','Lokasi File Logo','logo_path'],
    ['signatoryName','Nama Pejabat Penandatangan','signatory_name'],
    ['signatoryTitle','Jabatan Penandatangan','signatory_title'],
    ['signaturePath','Lokasi File Tanda Tangan','signature_path']
  ];

  shell(
    '<form class="panel data-form" id="institution">'+
    '<h3>Pengaturan Identitas Lembaga</h3>'+
    '<p class="muted">Lengkapi identitas lembaga setelah mendapatkan pengesahan resmi.</p>'+
    '<div class="form-grid">'+
    fields.map(([name,label,key])=>
      '<label>'+label+
      '<input name="'+name+'" value="'+esc(d[key]||'')+'">'+
      '</label>'
    ).join('')+
    '</div>'+
    '<button class="primary">Simpan Pengaturan</button>'+
    '<div class="error form-error"></div>'+
    '</form>',
    p
  );

  document.getElementById('institution').onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const button=form.querySelector('button');
    button.disabled=true;

    try{
      await api('/institution',{
        method:'PUT',
        body:JSON.stringify(
          Object.fromEntries(new FormData(form))
        )
      });
      alert('Identitas lembaga berhasil disimpan.');
      page('institution');
    }catch(error){
      form.querySelector('.form-error').textContent=error.message;
    }finally{
      button.disabled=false;
    }
  };
  return;
}if(p==='audit-logs'){
  const d=await api('/audit-logs');
  const logs=Array.isArray(d)?d:(d.items||[]);

  const dateFormat=value=>{
    if(!value)return '-';
    const date=new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString('id-ID');
  };

  const actionLabel=value=>String(value||'-')
    .replaceAll('.',' ')
    .replaceAll('_',' ')
    .replace(/\\b\\w/g,c=>c.toUpperCase());

  shell(
    '<div class="panel">'+
      '<h3>Audit Aktivitas</h3>'+
      '<p class="muted">Riwayat aktivitas pengguna dalam sistem.</p>'+
      '<div class="dash-stat-grid">'+
        '<div><small class="muted">Total aktivitas ditampilkan</small>'+
        '<h2>'+logs.length+'</h2></div>'+
      '</div>'+
      table(logs,[
        ['created_at','Waktu',x=>dateFormat(x.created_at)],
        ['actor_name','Nama Pengguna'],
        ['actor_username','Username'],
        ['action','Aktivitas',x=>actionLabel(x.action)],
        ['entity_type','Jenis Objek'],
        ['entity_id','ID Objek'],
        ['metadata_json','Detail',x=>{
          if(!x.metadata_json)return '-';
          try{
            return '<small>'+esc(JSON.stringify(
              JSON.parse(x.metadata_json)
            ))+'</small>';
          }catch{
            return esc(x.metadata_json);
          }
        }]
      ])+
    '</div>',
    p
  );
  return;
}}catch(e){shell(`<div class="panel"><div class="error">${esc(e.message)}</div></div>`,p)}}function bindForm(url,map=o=>o){const f=document.querySelector('.data-form');if(!f)return;f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{await api(url,{method:'POST',body:JSON.stringify(map(Object.fromEntries(new FormData(f))))});page(url==='/users'?'users':url==='/students'?'students':url==='/training-packages'?'training-packages':url==='/programs'?'programs':url==='/subjects'?'subjects':url==='/questions'?'questions':url==='/exams'?'exams':'attendance')}catch(x){f.querySelector('.form-error').textContent=x.message}finally{b.disabled=false}}}
async function takeExam(id){const d=await api('/attempts/'+id);if(d.finished){page('my-results');return}let answers=Object.fromEntries(d.questions.map(q=>[q.id,q.answer]));app.innerHTML=`<main class="exam-page"><header class="top"><div><small>UJIAN SEDANG BERLANGSUNG</small><h1>${esc(d.attempt.title)}</h1></div><div class="timer" id="timer"></div></header><p>${esc(d.attempt.instructions)}</p><div id="exam-questions">${d.questions.map((q,i)=>`<article class="panel q-card"><small>SOAL ${i+1} · ${q.points} poin</small><h3>${esc(q.prompt)}</h3>${q.type==='essay'?`<textarea data-answer="${q.id}" rows="5">${esc(q.answer)}</textarea>`:q.options.map(o=>`<label class="option"><input type="radio" name="q${q.id}" data-answer="${q.id}" value="${o.id}" ${String(q.answer)===String(o.id)?'checked':''}> ${esc(o.option_text)}</label>`).join('')}</article>`).join('')}</div><button class="primary" id="submit-exam">Kirim Jawaban</button><div id="save-state" class="muted"></div></main>`; let saving=Promise.resolve();const saveTimers={};const pendingAnswers={};let submitting=false;const saveAnswer=qid=>{saving=saving.then(()=>api(`/attempts/${id}/answers/${qid}`,{method:'PUT',body:JSON.stringify({answer:answers[qid]})})).then(()=>{const state=document.getElementById('save-state');if(state&&!submitting)state.textContent='Semua jawaban tersimpan otomatis.'}).catch(e=>{const state=document.getElementById('save-state');if(state)state.textContent='Gagal menyimpan: '+e.message});return saving};document.querySelectorAll('[data-answer]').forEach(el=>el.addEventListener(el.tagName==='TEXTAREA'?'input':'change',()=>{const qid=el.dataset.answer;answers[qid]=el.value;pendingAnswers[qid]=true;document.getElementById('save-state').textContent='Menyimpan jawaban…';clearTimeout(saveTimers[qid]);saveTimers[qid]=setTimeout(()=>{delete pendingAnswers[qid];delete saveTimers[qid];saveAnswer(qid)},el.tagName==='TEXTAREA'?700:0)}));
 const flushPendingAnswers=async()=>{const ids=Object.keys(pendingAnswers);ids.forEach(qid=>{clearTimeout(saveTimers[qid]);delete saveTimers[qid];delete pendingAnswers[qid]});ids.forEach(saveAnswer);await saving};
 const deadline=new Date(d.attempt.deadline_at).getTime();const tick=()=>{const left=Math.max(0,deadline-Date.now());const timerNode=document.getElementById('timer');if(timerNode)timerNode.textContent=`${String(Math.floor(left/60000)).padStart(2,'0')}:${String(Math.floor(left/1000)%60).padStart(2,'0')}`;if(left<=0)submit()};tick();const timer=setInterval(tick,1000);async function submit(){if(submitting)return;submitting=true;clearInterval(timer);const submitButton=document.getElementById('submit-exam');if(submitButton)submitButton.disabled=true;try{await flushPendingAnswers();await api(`/attempts/${id}/submit`,{method:'POST',body:'{}'});alert('Jawaban berhasil dikirim.');page('my-results')}catch(e){submitting=false;if(submitButton)submitButton.disabled=false;alert('Pengiriman jawaban belum berhasil: '+e.message)}}document.getElementById('submit-exam').onclick=()=>{if(confirm('Kirim jawaban dan akhiri ujian?'))submit()}}async function reviewAttempt(id){try{const d=await api(`/attempts/${id}/review`);const essays=d.items.filter(x=>x.type==='essay');if(!essays.length){alert('Tidak ada soal esai yang perlu dikoreksi.');return}const item=essays[0],raw=prompt(`Soal: ${item.prompt}\nJawaban siswa: ${item.answer_text||'(kosong)'}\nNilai 0 sampai ${item.points}:`,item.awarded_points??0);if(raw===null)return;await api(`/results/${id}/grade`,{method:'POST',body:JSON.stringify({questionId:item.id,points:Number(raw)})});alert('Nilai disimpan.');page('results')}catch(e){alert(e.message)}}(async()=>{try{const d=await api('/auth/me');if(d.user){me=d.user;afterAuth()}else login()}catch{login()}})();