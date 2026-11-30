const $ = (id) => document.getElementById(id);
const state = { tab:"orders", access:"", refresh:"", user:null, buyers:[], styles:[], suppliers:[], materials:[], warehouses:[], inventory:[], production:[], qc:[], packing:[], shipments:[], procurement:[], boms:[], movements:[], finishedGoods:[], users:[], roles:[], selectedOrder:null };
const config = {
  orders:{title:"Daftar Pesanan",hint:"Purchase order pelanggan",path:"/api/v1/garment/orders",columns:[["po_number","Nomor PO"],["buyer_id","ID Buyer"],["order_date","Tanggal"],["status","Status"]]},
  buyers:{title:"Data Buyer",hint:"Pelanggan dan pemesan",path:"/api/v1/garment/buyers",columns:[["code","Kode"],["name","Nama"],["email","Email"],["phone","Telepon"]]},
  styles:{title:"Data Style",hint:"Master produk garment",path:"/api/v1/garment/styles",columns:[["style_code","Kode Style"],["name","Nama"],["product_type","Jenis"],["season","Musim"]]},
  suppliers:{title:"Data Supplier",hint:"Pemasok bahan baku dan jasa",path:"/api/v1/garment/suppliers",columns:[["code","Kode"],["name","Nama"],["email","Email"],["phone","Telepon"],["is_active","Status"]]},
  materials:{title:"Master Material",hint:"Bahan baku produksi dan satuan",path:"/api/v1/garment/materials",columns:[["code","Kode"],["name","Nama"],["category","Kategori"],["unit_code","Satuan"],["is_active","Status"]]},
  warehouses:{title:"Gudang",hint:"Lokasi penyimpanan material dan barang",path:"/api/v1/garment/warehouses",columns:[["code","Kode"],["name","Nama"],["branch_id","Cabang"],["is_active","Status"]]},
  inventory:{title:"Persediaan Material",hint:"Saldo stok per lot dan gudang",path:"/api/v1/garment/inventory/balances",columns:[["material_code","Kode Material"],["material_name","Material"],["lot_number","Lot"],["warehouse_name","Gudang"],["quantity_on_hand","Stok"]]},
  movements:{title:"Mutasi Stok",hint:"Riwayat penerimaan dan pengeluaran per lot",path:"/api/v1/garment/inventory/movements",columns:[["posted_at","Waktu"],["movement_type","Jenis"],["material_code","Material"],["lot_number","Lot"],["warehouse_name","Gudang"],["quantity_delta","Perubahan"],["reference_type","Referensi"],["reference_id","ID Referensi"]]},
  finishedGoods:{title:"Stok Barang Jadi",hint:"Saldo barang hasil produksi yang lolos QC dan siap packing",path:"/api/v1/garment/inventory/finished-goods",columns:[["lot_number","Lot Barang Jadi"],["style_code","Style"],["job_number","Job Produksi"],["warehouse_name","Gudang"],["produced_quantity","Hasil"],["qc_accepted_quantity","QC Lolos"],["qc_status","Status QC"],["quantity_on_hand","Stok"]]},
  production:{title:"Produksi",hint:"Perintah kerja produksi per item pesanan",path:"/api/v1/garment/production/orders",columns:[["id","ID Job"],["job_number","Nomor Job"],["po_number","Nomor PO"],["order_line_id","ID Baris PO"],["planned_quantity","Target"],["produced_quantity","Hasil"],["status","Status"]]},
  qc:{title:"Quality Control",hint:"Pemeriksaan mutu barang jadi",path:"/api/v1/garment/qc/inspections",columns:[["inspection_number","Nomor QC"],["production_order_id","ID Job"],["job_number","Nomor Job"],["inspected_quantity","Diperiksa"],["accepted_quantity","Lolos"],["rejected_quantity","Cacat"],["result","Hasil"]]},
  packing:{title:"Packing",hint:"Batch packing dan jumlah karton",path:"/api/v1/garment/packing/batches",columns:[["id","ID Batch"],["batch_number","Batch"],["po_number","Nomor PO"],["carton_count","Karton"],["packed_quantity","Jumlah"],["status","Status"]]},
  shipments:{title:"Shipment",hint:"Pengiriman barang jadi ke buyer",path:"/api/v1/garment/shipments",columns:[["id","ID Shipment"],["shipment_number","Shipment"],["po_number","Nomor PO"],["packing_batch_id","ID Batch"],["status","Status"],["carrier","Ekspedisi"],["tracking_number","Resi"]]},
  procurement:{title:"Pembelian Bahan Baku",hint:"Purchase order supplier",path:"/api/v1/garment/procurement/purchase-orders",columns:[["id","ID PO"],["po_number","Nomor PO"],["supplier_name","Supplier"],["warehouse_name","Gudang"],["line_id","ID Baris PO"],["material_code","Material"],["ordered_quantity","Pesan"],["received_quantity","Diterima"],["order_date","Tanggal"],["status","Status"]]},
  boms:{title:"Bill of Materials",hint:"Kebutuhan material per style",path:"/api/v1/garment/boms",columns:[["id","ID BOM"],["style_code","Style"],["style_name","Nama Style"],["version","Versi"],["material_count","Komponen"],["status","Status"]]},
  users:{title:"Pengguna",hint:"Akun pengguna dalam organisasi ini",path:"/api/v1/garment/users",columns:[["full_name","Nama"],["email","Email"],["role_names","Peran"],["is_active","Status"],["last_login_at","Login Terakhir"]]},
  roles:{title:"Peran & Hak Akses",hint:"Peran dan izin yang berlaku dalam organisasi ini",path:"/api/v1/garment/roles",columns:[["code","Kode"],["name","Nama Peran"],["user_count","Jumlah Pengguna"],["permission_codes","Hak Akses"]]}
};
function showError(id,message){$(id).textContent=message;$(id).classList.remove("hidden")}
function clearError(id){$(id).textContent="";$(id).classList.add("hidden")}
async function api(path,{method="GET",body,auth=true}={}){
 const headers={"content-type":"application/json"};if(auth&&state.access)headers.authorization="Bearer "+state.access;
 const response=await fetch(path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:"same-origin"});
 const data=await response.json().catch(()=>({error:"invalid_server_response"}));
 if(response.status===401&&auth&&state.refresh&&path!=="/api/v1/auth/password/change"){await renew();return api(path,{method,body,auth});}
 if(!response.ok)throw new Error(data.error||"Permintaan gagal ("+response.status+")");
 return data;
}
async function renew(){
 const old=state.refresh;if(!old)throw new Error("Sesi berakhir. Silakan masuk kembali.");
 const result=await api("/api/v1/auth/refresh",{method:"POST",body:{refresh_token:old},auth:false});
 state.access=result.access_token;state.refresh=result.refresh_token;sessionStorage.setItem("garment_refresh",state.refresh);
}
async function enforcePasswordChange(){
 if(!state.user?.password_change_required)return true;
 const current_password=prompt("Akun ini wajib mengganti password sementara. Masukkan password sementara:");
 if(current_password===null)return false;
 const new_password=prompt("Buat password baru minimal 12 karakter:");
 if(new_password===null)return false;
 const confirmation=prompt("Ulangi password baru:");
 if(confirmation===null)return false;
 if(new_password!==confirmation){showError("dataError","Konfirmasi password tidak sama.");return false;}
 try{
  const result=await api("/api/v1/auth/password/change",{method:"POST",body:{current_password,new_password}});
  setLoggedIn(result);
  return true;
 }catch(err){showError("dataError",err.message);return false;}
}
function setLoggedIn(result){
 state.access=result.access_token;state.refresh=result.refresh_token;state.user=result.user;
 sessionStorage.setItem("garment_refresh",state.refresh);
 $("loginPanel").classList.add("hidden");$("appPanel").classList.remove("hidden");$("logout").classList.remove("hidden");
 $("welcome").textContent=result.user.full_name+" · "+result.user.email;
}
async function loadSession(){
 const saved=sessionStorage.getItem("garment_refresh");if(!saved)return;
 state.refresh=saved;
 try{const result=await api("/api/v1/auth/refresh",{method:"POST",body:{refresh_token:saved},auth:false});setLoggedIn(result);if(await enforcePasswordChange())await loadTab();}
 catch{sessionStorage.removeItem("garment_refresh");state.refresh="";}
}
$("loginForm").addEventListener("submit",async(e)=>{
 e.preventDefault();clearError("loginError");$("loginButton").disabled=true;
 try{const result=await api("/api/v1/auth/login",{method:"POST",body:{email:$("email").value,password:$("password").value},auth:false});setLoggedIn(result);$("password").value="";if(await enforcePasswordChange())await loadTab();}
 catch(err){showError("loginError",err.message==="invalid_credentials"?"Email atau password tidak valid.":err.message);}
 finally{$("loginButton").disabled=false;}
});
async function loadTab(){
 const cfg=config[state.tab];$("addButton").classList.toggle("hidden",state.tab==="movements"||state.tab==="finishedGoods"||state.tab==="roles");$("sectionTitle").textContent=cfg.title;$("sectionHint").textContent=cfg.hint;clearError("dataError");
 $("tableHead").innerHTML="<tr>"+cfg.columns.map(c=>"<th>"+c[1]+"</th>").join("")+"<th>Aksi</th>"+"</tr>";
 $("tableBody").innerHTML='<tr><td colspan="'+(cfg.columns.length+1)+'">Memuat…</td></tr>';
 try{
  const result=await api(cfg.path);const rows=result.data||[];
  if(state.tab==="buyers")state.buyers=rows;if(state.tab==="styles")state.styles=rows;if(state.tab==="suppliers")state.suppliers=rows;if(state.tab==="materials")state.materials=rows;if(state.tab==="warehouses")state.warehouses=rows;if(state.tab==="inventory")state.inventory=rows;if(state.tab==="production")state.production=rows;if(state.tab==="qc")state.qc=rows;if(state.tab==="packing")state.packing=rows;if(state.tab==="shipments")state.shipments=rows;if(state.tab==="procurement")state.procurement=rows;if(state.tab==="boms")state.boms=rows;if(state.tab==="users"){state.users=rows;const roleResult=await api("/api/v1/garment/roles");state.roles=roleResult.data||[];}if(state.tab==="roles")state.roles=rows;if(state.tab==="movements")state.movements=rows;if(state.tab==="finishedGoods")state.finishedGoods=rows;
  $("tableBody").innerHTML=rows.length?rows.map(row=>"<tr>"+cfg.columns.map(c=>"<td>"+escapeHtml(state.tab==="users"&&c[0]==="is_active"?(Number(row.is_active)===1?"Aktif":"Nonaktif"):(row[c[0]]??"—"))+"</td>").join("")+(state.tab==="orders"?"<td><button type='button' class='secondary' data-order-detail='"+escapeHtml(row.id)+"'>Detail</button></td>":state.tab==="inventory"?"<td><button type='button' class='secondary' data-inventory-issue='"+escapeHtml(row.lot_id)+"' data-stock='"+escapeHtml(row.quantity_on_hand)+"'>Keluarkan</button></td>":state.tab==="production"?"<td>"+(row.status==="PLANNED"?"<button type='button' class='secondary' data-production-status='IN_PROGRESS' data-id='"+escapeHtml(row.id)+"'>Mulai</button>":row.status==="IN_PROGRESS"?"<button type='button' class='secondary' data-production-status='COMPLETED' data-id='"+escapeHtml(row.id)+"'>Selesai</button>":"—")+"</td>":state.tab==="packing"?"<td><button type='button' class='secondary' data-carton='"+escapeHtml(row.id)+"'>Tambah Karton</button> "+(row.status==="OPEN"?"<button type='button' class='secondary' data-pack='"+escapeHtml(row.id)+"'>Selesaikan</button>":"—")+"</td>":state.tab==="shipments"?"<td>"+(row.status==="READY"?"<button type='button' class='secondary' data-shipment-status='SHIPPED' data-id='"+escapeHtml(row.id)+"'>Kirim</button>":row.status==="SHIPPED"?"<button type='button' class='secondary' data-shipment-status='DELIVERED' data-id='"+escapeHtml(row.id)+"'>Diterima</button>":"—")+"</td>":state.tab==="users"?"<td><button type=\"button\" class=\"secondary\" data-user-profile=\""+escapeHtml(row.id)+"\" data-email=\""+escapeHtml(row.email)+"\" data-name=\""+escapeHtml(row.full_name)+"\">Edit Profil</button> <button type=\"button\" class=\"secondary\" data-user-roles=\""+escapeHtml(row.id)+"\" data-role-codes=\""+escapeHtml(row.role_codes||"")+"\">Edit Peran</button> <button type=\"button\" class=\"secondary\" data-user-password-reset=\""+escapeHtml(row.id)+"\">Reset Password</button> <button type=\"button\" class=\"secondary\" data-user-status=\""+escapeHtml(row.id)+"\" data-active=\""+escapeHtml(row.is_active)+"\">"+(Number(row.is_active)===1?"Nonaktifkan":"Aktifkan")+"</button></td>":state.tab==="movements"||state.tab==="finishedGoods"||state.tab==="roles"?"<td>—</td>":state.tab==="procurement"?"<td>"+(row.status==="DRAFT"?"<button type='button' class='secondary' data-procurement-approve='"+escapeHtml(row.id)+"'>Setujui PO</button>":"—")+"</td>":state.tab==="boms"?"<td>"+(row.status==="DRAFT"?"<button type='button' class='secondary' data-bom-activate='"+escapeHtml(row.id)+"'>Aktifkan</button>":"—")+"</td>":state.tab==="qc"?"<td>"+(["HOLD","FAIL"].includes(row.result)?"<button type='button' class='secondary' data-qc-resolve='"+escapeHtml(row.id)+"'>Rework Lulus</button>":"—")+"</td>":"<td><button type='button' class='secondary' data-edit-record='"+escapeHtml(row.id)+"'>Ubah</button> "+(["buyers","styles"].includes(state.tab)&&row.is_active!==0?"<button type='button' class='secondary' data-archive-record='"+escapeHtml(row.id)+"'>Arsipkan</button>":"")+"</td>")+"</tr>").join(""):'<tr><td colspan="'+(cfg.columns.length+1)+'" class="muted">Belum ada data.</td></tr>';
 }catch(err){$("tableBody").innerHTML="";showError("dataError",err.message);}
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
const allowedOrderTransitions = {
 DRAFT:["SUBMITTED","CANCELLED"],SUBMITTED:["APPROVED","CANCELLED"],
 APPROVED:["IN_PRODUCTION","CANCELLED"],IN_PRODUCTION:["QC_HOLD","CANCELLED"],
 QC_HOLD:["IN_PRODUCTION"],PACKING:[],SHIPPED:[],CLOSED:[],CANCELLED:[]
};
async function openOrderDetail(id){
 try{
  const result=await api("/api/v1/garment/orders/"+encodeURIComponent(id));
  const order=result.data;state.selectedOrder=order;
  $("detailTitle").textContent="Pesanan "+order.po_number;
  $("detailBody").innerHTML='<div class="order-detail-grid">'+
   '<div><div class="muted">ID Pesanan</div><div class="detail-value">'+escapeHtml(order.id)+'</div></div>'+
   '<div><div class="muted">Buyer</div><div class="detail-value">'+escapeHtml(order.buyer_code+" — "+order.buyer_name)+'</div></div>'+
   '<div><div class="muted">Tanggal</div><div class="detail-value">'+escapeHtml(order.order_date)+'</div></div>'+
   '<div><div class="muted">Status</div><div class="detail-value">'+escapeHtml(order.status)+'</div></div>'+
   '<div><div class="muted">Ex-factory</div><div class="detail-value">'+escapeHtml(order.ex_factory_date||"—")+'</div></div></div>'+
   (order.notes?'<p>'+escapeHtml(order.notes)+'</p>':"")+
   '<h3>Item Pesanan</h3>'+
   ((order.lines||[]).map(line=>'<div class="line-card"><div class="muted">ID Baris Pesanan: '+escapeHtml(line.id)+'</div><strong>'+escapeHtml(line.style_code+" — "+line.style_name)+'</strong><div>'+escapeHtml(line.color_name+" ("+line.color_code+")")+" · "+escapeHtml(line.quantity)+'</div><div class="muted">Ukuran: '+escapeHtml((line.sizes||[]).map(x=>x.size_code+": "+x.quantity).join(", ")||"Tidak ada rincian ukuran")+'</div></div>').join("")||'<p class="muted">Belum ada item.</p>');
  const options=allowedOrderTransitions[order.status]||[];
  $("statusSelect").innerHTML=options.map(status=>'<option value="'+status+'">'+status.replaceAll("_"," ")+'</option>').join("");
  $("statusSelect").disabled=!options.length;$("statusSave").disabled=!options.length;
  $("statusSave").textContent=options.length?"Simpan Status":"Tidak Ada Transisi";
  $("orderDetailDialog").showModal();
 }catch(err){showError("dataError",err.message);}
}
$("tableBody").addEventListener("click",event=>{
 const userProfile=event.target.closest("[data-user-profile]");
 if(userProfile){
  const full_name=prompt("Nama lengkap pengguna",userProfile.dataset.name||"");
  if(full_name===null)return;
  const email=prompt("Email pengguna",userProfile.dataset.email||"");
  if(email===null)return;
  api("/api/v1/garment/users/"+encodeURIComponent(userProfile.dataset.userProfile),{method:"PATCH",body:{full_name:full_name.trim(),email:email.trim()}}).then(loadTab).catch(err=>showError("dataError",err.message));
  return;
 }
 const userRoles=event.target.closest("[data-user-roles]");
 if(userRoles){
  const available=state.roles||[];
  const choices=available.map(role=>role.code+" — "+role.name+" [ID: "+role.id+"]").join("\\n");
  const current=userRoles.dataset.roleCodes||"";
  const entered=prompt("Masukkan kode peran dipisah koma. Peran tersedia:\\n"+choices,current);
  if(entered===null)return;
  const codes=[...new Set(entered.split(",").map(value=>value.trim()).filter(Boolean).map(value=>value.toUpperCase()))];
  const selected=codes.map(code=>available.find(role=>role.code.toUpperCase()===code));
  if(!codes.length||selected.some(role=>!role)){showError("dataError","Kode peran tidak valid. Periksa daftar peran.");return;}
  api("/api/v1/garment/users/"+encodeURIComponent(userRoles.dataset.userRoles)+"/roles",{method:"PATCH",body:{role_ids:selected.map(role=>role.id)}}).then(loadTab).catch(err=>showError("dataError",err.message));
  return;
 }
 const userPasswordReset=event.target.closest("[data-user-password-reset]");
 if(userPasswordReset){
  if(!confirm("Reset password pengguna ini? Semua sesi aktifnya akan dicabut dan ia wajib mengganti password saat login berikutnya."))return;
  api("/api/v1/garment/users/"+encodeURIComponent(userPasswordReset.dataset.userPasswordReset)+"/password-reset",{method:"POST"}).then(result=>{
   const temporary=result.data?.temporary_password;
   if(temporary)alert("PASSWORD SEMENTARA (hanya ditampilkan sekali):\\n\\n"+temporary+"\\n\\nSampaikan melalui saluran aman. Pengguna wajib menggantinya saat login.");
   loadTab();
  }).catch(err=>showError("dataError",err.message));
  return;
 }
 const userStatus=event.target.closest("[data-user-status]");
 if(userStatus){const nextActive=Number(userStatus.dataset.active)!==1;if(!confirm(nextActive?"Aktifkan kembali pengguna ini?":"Nonaktifkan pengguna ini?"))return;api("/api/v1/garment/users/"+encodeURIComponent(userStatus.dataset.userStatus)+"/status",{method:"PATCH",body:{is_active:nextActive}}).then(loadTab).catch(err=>showError("dataError",err.message));return;}
 const detail=event.target.closest("[data-order-detail]");
 if(detail){openOrderDetail(detail.dataset.orderDetail);return;}
 const edit=event.target.closest("[data-edit-record]");
 if(edit){openEditRecord(state.tab,edit.dataset.editRecord);return;}
 const issue=event.target.closest("[data-inventory-issue]");
 if(issue){
  const quantity=Number(prompt("Jumlah yang dikeluarkan (stok tersedia: "+issue.dataset.stock+")"));
  if(!Number.isFinite(quantity)||quantity<=0)return;
  const referenceId=prompt("Nomor referensi produksi/pemakaian");
  if(!referenceId)return;
  api("/api/v1/garment/inventory/issues",{method:"POST",body:{lot_id:issue.dataset.inventoryIssue,quantity,idempotency_key:crypto.randomUUID(),reference_type:"PRODUCTION",reference_id:referenceId.trim()}}).then(loadTab).catch(err=>showError("dataError",err.message));
  return;
 }
 const qcResolve=event.target.closest("[data-qc-resolve]");
 if(qcResolve){if(!confirm("Konfirmasi rework selesai dan hasil inspeksi menjadi PASS?"))return;api("/api/v1/garment/qc/inspections/"+encodeURIComponent(qcResolve.dataset.qcResolve)+"/resolve",{method:"PATCH",body:{result:"PASS"}}).then(loadTab).catch(err=>showError("dataError",err.message));return;}
 const approvePo=event.target.closest("[data-procurement-approve]");
 if(approvePo){api("/api/v1/garment/procurement/purchase-orders/"+encodeURIComponent(approvePo.dataset.procurementApprove)+"/status",{method:"PATCH",body:{status:"APPROVED"}}).then(loadTab).catch(err=>showError("dataError",err.message));return;}
 const activateBom=event.target.closest("[data-bom-activate]");
 if(activateBom){api("/api/v1/garment/boms/"+encodeURIComponent(activateBom.dataset.bomActivate)+"/activate",{method:"POST"}).then(loadTab).catch(err=>showError("dataError",err.message));return;}
 const production=event.target.closest("[data-production-status]");
 if(production){
  let body={status:production.dataset.productionStatus};
  if(body.status==="COMPLETED"){const qty=Number(prompt("Jumlah barang selesai diproduksi"));if(!Number.isSafeInteger(qty)||qty<=0)return;body.produced_quantity=qty;}
  api("/api/v1/garment/production/orders/"+encodeURIComponent(production.dataset.id)+"/status",{method:"PATCH",body}).then(loadTab).catch(err=>showError("dataError",err.message));return;
 }
 const carton=event.target.closest("[data-carton]");
 if(carton){
  const cartonNumber=prompt("Nomor karton");const lineId=prompt("ID item/baris pesanan");const qty=Number(prompt("Jumlah dalam karton"));
  if(!cartonNumber||!lineId||!Number.isSafeInteger(qty)||qty<=0)return;
  api("/api/v1/garment/packing/batches/"+encodeURIComponent(carton.dataset.carton)+"/cartons",{method:"POST",body:{carton_number:cartonNumber.trim(),items:[{order_line_id:lineId.trim(),quantity:qty}]}}).then(loadTab).catch(err=>showError("dataError",err.message));return;
 }
 const pack=event.target.closest("[data-pack]");
 if(pack){if(!confirm("Tandai batch ini sudah selesai dipacking?"))return;api("/api/v1/garment/packing/batches/"+encodeURIComponent(pack.dataset.pack)+"/status",{method:"PATCH"}).then(loadTab).catch(err=>showError("dataError",err.message));return;}
 const shipment=event.target.closest("[data-shipment-status]");
 if(shipment){
  const status=shipment.dataset.shipmentStatus;const body={status};
  if(status==="SHIPPED"){body.carrier=prompt("Nama ekspedisi");body.tracking_number=prompt("Nomor resi");if(!body.carrier||!body.tracking_number)return;}
  api("/api/v1/garment/shipments/"+encodeURIComponent(shipment.dataset.id)+"/status",{method:"PATCH",body}).then(loadTab).catch(err=>showError("dataError",err.message));return;
 }
 const archive=event.target.closest("[data-archive-record]");
 if(archive){
  const label=state.tab==="buyers"?"Buyer":state.tab==="styles"?"Style":"Supplier";
  if(!confirm("Arsipkan "+label+" ini? Riwayat transaksi tetap disimpan."))return;
  api(config[state.tab].path+"/"+encodeURIComponent(archive.dataset.archiveRecord)+"/archive",{method:"POST"}).then(loadTab).catch(err=>showError("dataError",err.message));
 }
});
$("closeDetail").addEventListener("click",()=>$("orderDetailDialog").close());
$("statusForm").addEventListener("submit",async event=>{
 event.preventDefault();
 if(!state.selectedOrder||!$("statusSelect").value)return;
 $("statusSave").disabled=true;
 try{
  await api("/api/v1/garment/orders/"+encodeURIComponent(state.selectedOrder.id)+"/status",{method:"PATCH",body:{status:$("statusSelect").value}});
  $("orderDetailDialog").close();await loadTab();
 }catch(err){showError("dataError",err.message);}
 finally{$("statusSave").disabled=false;}
});
document.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",()=>{state.tab=button.dataset.tab;document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b===button));loadTab();}));
$("refresh").addEventListener("click",loadTab);
$("logout").addEventListener("click",async()=>{try{await api("/api/v1/auth/logout",{method:"POST",body:{refresh_token:state.refresh},auth:false});}catch{}state.access="";state.refresh="";state.user=null;sessionStorage.removeItem("garment_refresh");$("appPanel").classList.add("hidden");$("logout").classList.add("hidden");$("loginPanel").classList.remove("hidden");});
function field(label,name,type="text",required=true,options=null){
 const wrapper=document.createElement("div");wrapper.className="field";const l=document.createElement("label");l.textContent=label;l.htmlFor="field_"+name;wrapper.append(l);
 let el;if(options){el=document.createElement("select");el.innerHTML='<option value="">Pilih…</option>'+options.map(o=>'<option value="'+escapeHtml(o.value)+'">'+escapeHtml(o.label)+'</option>').join("");}
 else{el=document.createElement("input");el.type=type;el.maxLength=type==="email"?254:160;if(type==="date")el.maxLength=10;}
 el.id="field_"+name;el.name=name;el.required=required;wrapper.append(el);return wrapper;
}
async function openEditRecord(tab,id){
 const record=(tab==="buyers"?state.buyers:tab==="styles"?state.styles:tab==="suppliers"?state.suppliers:tab==="materials"?state.materials:state.warehouses).find(item=>item.id===id);
 if(!record)return;
 $("entryFields").replaceChildren();$("entryForm").dataset.tab=tab;$("entryForm").dataset.mode="edit";$("entryForm").dataset.recordId=id;
 if(tab==="buyers"){
  $("dialogTitle").textContent="Ubah Buyer";
  $("entryFields").append(field("Kode Buyer","code"),field("Nama Buyer","name"),field("Email","email","email",false),field("Telepon","phone","tel",false));
  for(const key of ["code","name","email","phone"])$("field_"+key).value=record[key]||"";
 }else if(tab==="styles"){
  $("dialogTitle").textContent="Ubah Style";
  $("entryFields").append(field("Kode Style","style_code"),field("Nama Style","name"),field("Jenis Produk","product_type","text",false),field("Musim","season","text",false),field("Deskripsi","description","text",false));
  for(const key of ["style_code","name","product_type","season","description"])$("field_"+key).value=record[key]||"";
 }else if(tab==="suppliers"){
  $("dialogTitle").textContent="Ubah Supplier";
  $("entryFields").append(field("Kode Supplier","code"),field("Nama Supplier","name"),field("Email","email","email",false),field("Telepon","phone","tel",false));
  for(const key of ["code","name","email","phone"])$("field_"+key).value=record[key]||"";
 }else if(tab==="materials"){
  $("dialogTitle").textContent="Ubah Material";
  $("entryFields").append(field("Kode Material","code"),field("Nama Material","name"),field("Kategori","category"),field("Satuan","unit_code"));
  for(const key of ["code","name","category","unit_code"])$("field_"+key).value=record[key]||"";
 }else{
  $("dialogTitle").textContent="Ubah Gudang";
  $("entryFields").append(field("Kode Gudang","code"),field("Nama Gudang","name"),field("ID Cabang (opsional)","branch_id","text",false));
  for(const key of ["code","name","branch_id"])$("field_"+key).value=record[key]||"";
 }
 $("entryDialog").showModal();
}

$("addButton").addEventListener("click",async()=>{
 $("entryFields").replaceChildren();$("entryForm").dataset.tab=state.tab;$("entryForm").dataset.mode="create";delete $("entryForm").dataset.recordId;
 if(state.tab==="users"){
  try{
   const result=await api(config.roles.path);state.roles=result.data||[];
   $("dialogTitle").textContent="Tambah Pengguna";
   $("entryFields").append(field("Nama Lengkap","full_name"),field("Email","email","email"),field("Password Awal (minimal 12 karakter)","password","password"),field("Peran","role_id","text",true,state.roles.map(x=>({value:x.id,label:x.name+" ("+x.code+")"}))));
   $("field_password").maxLength=256;
   $("field_password").minLength=12;
   $("field_password").autocomplete="new-password";
  }catch(err){showError("dataError",err.message);return;}
 }
 if(state.tab==="buyers"){$("dialogTitle").textContent="Tambah Buyer";$("entryFields").append(field("Kode Buyer","code"),field("Nama Buyer","name"),field("Email","email","email",false),field("Telepon","phone","tel",false));}
 if(state.tab==="styles"){$("dialogTitle").textContent="Tambah Style";$("entryFields").append(field("Kode Style","style_code"),field("Nama Style","name"),field("Jenis Produk","product_type","text",false),field("Musim","season","text",false),field("Deskripsi","description","text",false));}
 if(state.tab==="suppliers"){$("dialogTitle").textContent="Tambah Supplier";$("entryFields").append(field("Kode Supplier","code"),field("Nama Supplier","name"),field("Email","email","email",false),field("Telepon","phone","tel",false));}
 if(state.tab==="materials"){$("dialogTitle").textContent="Tambah Material";$("entryFields").append(field("Kode Material","code"),field("Nama Material","name"),field("Kategori","category"),field("Satuan","unit_code"));}
 if(state.tab==="warehouses"){$("dialogTitle").textContent="Tambah Gudang";$("entryFields").append(field("Kode Gudang","code"),field("Nama Gudang","name"),field("ID Cabang (opsional)","branch_id","text",false));}
 if(state.tab==="production"){
  try{
   const warehouses=await api(config.warehouses.path);state.warehouses=warehouses.data||[];
   $("dialogTitle").textContent="Buat Perintah Produksi";
   $("entryFields").append(field("ID Baris Pesanan","order_line_id"),field("Nomor Job","job_number"),field("Gudang Hasil Produksi","output_warehouse_id","text",true,state.warehouses.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Jumlah Target","planned_quantity","number"),field("Tanggal Mulai Rencana","planned_start_date","date"),field("Tanggal Selesai Rencana","planned_end_date","date"));
   $("field_planned_quantity").min="1";$("field_planned_quantity").step="1";
  }catch(err){showError("dataError",err.message);return;}
 }
 if(state.tab==="qc"){
  $("dialogTitle").textContent="Catat Pemeriksaan QC";
  $("entryFields").append(field("ID Perintah Produksi","production_order_id"),field("Nomor Inspeksi","inspection_number"),field("Jumlah Diperiksa","inspected_quantity","number"),field("Jumlah Lolos","accepted_quantity","number"),field("Jumlah Cacat","rejected_quantity","number"),field("Hasil","result","text",true,[{value:"PASS",label:"Lulus"},{value:"FAIL",label:"Gagal"},{value:"HOLD",label:"Ditahan"}]),field("Catatan","notes","text",false));
 }
 if(state.tab==="packing"){
  $("dialogTitle").textContent="Buat Batch Packing";
  $("entryFields").append(field("ID Pesanan","customer_order_id"),field("Nomor Batch","batch_number"));
 }
 if(state.tab==="shipments"){
  $("dialogTitle").textContent="Buat Shipment";
  $("entryFields").append(field("ID Batch Packing","packing_batch_id"),field("Nomor Shipment","shipment_number"));
 } if(state.tab==="procurement"){
  try{
   const [sup,wh,mat]=await Promise.all([api(config.suppliers.path),api(config.warehouses.path),api(config.materials.path)]);
   state.suppliers=sup.data||[];state.warehouses=wh.data||[];state.materials=mat.data||[];
   $("dialogTitle").textContent="Buat Purchase Order Supplier";
   $("entryFields").append(field("Supplier","supplier_id","text",true,state.suppliers.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Gudang Tujuan","warehouse_id","text",true,state.warehouses.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Nomor PO","po_number"),field("Tanggal PO","order_date","date"),field("Tanggal Kedatangan","expected_date","date",false),field("Material","material_id","text",true,state.materials.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Jumlah Pesan","ordered_quantity","number"),field("Harga Satuan (minor)","unit_cost_minor","number"));
   $("field_ordered_quantity").min="0.0001";$("field_ordered_quantity").step="any";$("field_unit_cost_minor").min="0";$("field_unit_cost_minor").step="1";
  }catch(err){showError("dataError",err.message);return;}
 }
 if(state.tab==="boms"){
  try{
   const [sty,mat]=await Promise.all([api(config.styles.path),api(config.materials.path)]);
   state.styles=sty.data||[];state.materials=mat.data||[];
   $("dialogTitle").textContent="Buat Bill of Materials";
   $("entryFields").append(field("Style","style_id","text",true,state.styles.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.style_code+" — "+x.name}))),field("Versi BOM","version"),field("Tanggal Efektif","effective_from","date",false),field("Material","material_id","text",true,state.materials.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Kebutuhan per Unit","quantity_per_unit","number"),field("Waste (%)","wastage_percent","number"));
   $("field_quantity_per_unit").min="0.0001";$("field_quantity_per_unit").step="any";$("field_wastage_percent").min="0";$("field_wastage_percent").max="100";$("field_wastage_percent").step="any";
  }catch(err){showError("dataError",err.message);return;}
 }

 if(state.tab==="inventory"){
  try{
   const [m,w]=await Promise.all([api(config.materials.path),api(config.warehouses.path)]);
   state.materials=m.data||[];state.warehouses=w.data||[];
   $("dialogTitle").textContent="Terima Material";
   $("entryFields").append(field("Gudang","warehouse_id","text",true,state.warehouses.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Material","material_id","text",true,state.materials.filter(x=>x.is_active!==0).map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Nomor Lot","lot_number"),field("ID Baris PO (opsional)","purchase_order_line_id","text",false),field("Tanggal Terima","received_at","date"),field("Jumlah","quantity","number"),field("Rincian Ukuran (contoh S:10,M:20)","size_distribution","text",false));
   $("field_quantity").min="0.0001";$("field_quantity").step="any";$("field_received_at").value=new Date().toISOString().slice(0,10);
  }catch(err){showError("dataError",err.message);return;}
 }

 if(state.tab==="orders"){
  if(!state.buyers.length||!state.styles.length){try{const [b,s]=await Promise.all([api(config.buyers.path),api(config.styles.path)]);state.buyers=b.data||[];state.styles=s.data||[];}catch(err){showError("dataError",err.message);return;}}
  $("dialogTitle").textContent="Buat Pesanan";$("entryFields").append(field("Nomor PO","po_number"),field("Buyer","buyer_id","text",true,state.buyers.map(x=>({value:x.id,label:x.code+" — "+x.name}))),field("Tanggal Pesanan","order_date","date"),field("Tanggal Ex-factory","ex_factory_date","date",false),field("Style","style_id","text",true,state.styles.map(x=>({value:x.id,label:x.style_code+" — "+x.name}))),field("Kode Warna","color_code"),field("Nama Warna","color_name"),field("Jumlah","quantity","number"));
  $("field_quantity").min="1";$("field_quantity").step="1";
 }
 $("entryDialog").showModal();
});
$("cancelDialog").addEventListener("click",()=>$("entryDialog").close());
$("entryForm").addEventListener("submit",async(e)=>{
 e.preventDefault();$("saveButton").disabled=true;const data=Object.fromEntries(new FormData(e.currentTarget).entries());
 try{
  let path=config[state.tab].path,body=data,method="POST";
  if(state.tab==="users"){body={email:data.email,full_name:data.full_name,password:data.password,role_id:data.role_id};}
  if(state.tab==="procurement"){body={supplier_id:data.supplier_id,warehouse_id:data.warehouse_id,po_number:data.po_number,order_date:data.order_date,expected_date:data.expected_date||null,lines:[{material_id:data.material_id,ordered_quantity:Number(data.ordered_quantity),unit_cost_minor:Number(data.unit_cost_minor)}]};}
  if(state.tab==="boms"){body={style_id:data.style_id,version:data.version,effective_from:data.effective_from||null,lines:[{material_id:data.material_id,quantity_per_unit:Number(data.quantity_per_unit),wastage_percent:Number(data.wastage_percent||0)}]};}
  if(state.tab==="inventory"){path="/api/v1/garment/inventory/receipts";body={warehouse_id:data.warehouse_id,material_id:data.material_id,lot_number:data.lot_number,received_at:data.received_at,quantity:Number(data.quantity),purchase_order_line_id:data.purchase_order_line_id||null,idempotency_key:crypto.randomUUID()};}
  if(state.tab==="orders"){body={po_number:data.po_number,buyer_id:data.buyer_id,order_date:data.order_date,ex_factory_date:data.ex_factory_date||null,lines:[{style_id:data.style_id,color_code:data.color_code,color_name:data.color_name,quantity:Number(data.quantity),unit_price_minor:0,sizes:(data.size_distribution||"").split(",").filter(Boolean).map(part=>{const [size_code,qty]=part.split(":");return {size_code:(size_code||"").trim(),quantity:Number(qty)};})}]};}
  if(state.tab!=="orders"&&$("entryForm").dataset.mode==="edit"){path+="/"+encodeURIComponent($("entryForm").dataset.recordId);method="PATCH";}
  await api(path,{method,body});$("entryDialog").close();await loadTab();
 }catch(err){showError("dataError",err.message);}
 finally{$("saveButton").disabled=false;}
});
loadSession();
