const c=window.OBSA_CONFIG||{};
const ready=c.SUPABASE_URL?.startsWith("https://")&&c.SUPABASE_ANON_KEY&&c.SUPABASE_ANON_KEY!=="YOUR_SUPABASE_ANON_KEY";
const sb=ready?window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);
function esc(x){return String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function notice(id,msg){$(id).textContent=msg}
async function sessionCheck(){
 if(!sb){notice("loginStatus","Set the Supabase URL and publishable/anon key in config.js first.");return}
 const {data,error}=await sb.auth.getSession();
 if(error)return notice("loginStatus",error.message);
 if(data.session)await showDashboard(data.session.user);
}
async function showDashboard(user){
 const {data:profile,error}=await sb.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(error||profile?.role!=="admin"){
  await sb.auth.signOut();
  notice("loginStatus",error?error.message:"This account is not registered as an OBSA admin. Ask the project owner to grant admin access.");
  $("loginPanel").classList.remove("hidden");$("dashboard").classList.add("hidden");return;
 }
 $("loginPanel").classList.add("hidden");$("dashboard").classList.remove("hidden");$("adminEmail").textContent=user.email||"";
 await Promise.all([loadBookings(),loadGallery(),loadServices(),loadMessages()]);
}
$("loginForm").addEventListener("submit",async e=>{
 e.preventDefault();if(!sb)return notice("loginStatus","Configure Supabase first.");
 const f=new FormData(e.currentTarget);
 const {data,error}=await sb.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});
 if(error)return notice("loginStatus",error.message);
 await showDashboard(data.user);
});
$("logoutBtn").onclick=async()=>{await sb.auth.signOut();location.reload()};
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{
 document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));
 ["bookings","gallery","services","messages"].forEach(t=>$("tab-"+t).classList.toggle("hidden",t!==b.dataset.tab));
});
async function loadBookings(){
 const {data,error}=await sb.from("bookings").select("*").order("created_at",{ascending:false}).range(0,499);
 if(error){$("bookingsList").textContent=error.message;return}
 const rows=await Promise.all((data||[]).map(async x=>{
  let proofLink="No proof";
  if(x.payment_proof_path){
   const {data:signed}=await sb.storage.from("payment-proofs").createSignedUrl(x.payment_proof_path,300);
   if(signed?.signedUrl)proofLink=`<a href="${esc(signed.signedUrl)}" target="_blank" rel="noopener">View proof</a>`;
  }
  const actions=x.deposit_status==="verified"
   ?`<button onclick="setBookingStatus('${x.id}','confirmed')">Confirm booking</button>`
   :`<button onclick="verifyPayment('${x.id}')">Verify 200 ETB</button> <button onclick="rejectPayment('${x.id}')">Reject payment</button>`;
  return `<tr><td>${esc(x.customer_name)}</td><td>${esc(x.service)}</td><td>${esc(x.event_date||"")}</td><td>${esc(x.phone)}</td><td>${esc(x.deposit_amount??200)} ETB<br>${esc(x.deposit_status||"not checked")}</td><td>${esc(x.status)}</td><td>${proofLink}</td><td>${actions}</td></tr>`;
 }));
 $("bookingsList").innerHTML=`<table class="admin-table"><thead><tr><th>Name</th><th>Service</th><th>Date</th><th>Phone</th><th>Deposit</th><th>Booking status</th><th>Payment proof</th><th>Action</th></tr></thead><tbody>${rows.join("")||'<tr><td colspan="8">No booking requests yet.</td></tr>'}</tbody></table>`;
}
window.verifyPayment=async id=>{
 if(!confirm("Have you checked the screenshot and confirmed receipt of exactly 200 ETB?"))return;
 const {error}=await sb.from("bookings").update({deposit_status:"verified"}).eq("id",id);
 if(error)alert(error.message);else await loadBookings();
};
window.rejectPayment=async id=>{
 if(!confirm("Reject this payment proof and cancel the booking request?"))return;
 const {error}=await sb.from("bookings").update({deposit_status:"rejected",status:"cancelled"}).eq("id",id);
 if(error)alert(error.message);else await loadBookings();
};
window.setBookingStatus=async(id,status)=>{
 const {error}=await sb.from("bookings").update({status}).eq("id",id);
 if(error)alert(error.message);else await loadBookings();
};
async function loadGallery(){
 const {data,error}=await sb.from("gallery").select("*").order("created_at",{ascending:false}).range(0,999);
 $("galleryList").innerHTML=error?esc(error.message):(data||[]).map(x=>`<p>${esc(x.title)} — <button onclick="deleteGallery('${x.id}','${esc(x.storage_path||"")}')">Delete</button></p>`).join("")||"No gallery photos yet.";
}
window.deleteGallery=async(id,path)=>{
 if(!confirm("Delete this gallery item?"))return;
 const {error}=await sb.from("gallery").delete().eq("id",id);
 if(error)return alert(error.message);
 if(path){const r=await sb.storage.from("gallery").remove([path]);if(r.error)alert(r.error.message)}
 await loadGallery();
};
$("galleryForm").onsubmit=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget),files=[...($("galleryForm").querySelector('input[type="file"]').files||[])];
 if(!files.length)return notice("galleryStatus","Choose one or more photos.");
 notice("galleryStatus",`Uploading ${files.length} photo(s)...`);
 for(let i=0;i<files.length;i++){
  const file=files[i];if(!file.type.startsWith("image/")){notice("galleryStatus",`${file.name} is not an image.`);return}
  const path=`${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
  const up=await sb.storage.from("gallery").upload(path,file,{upsert:false,contentType:file.type});
  if(up.error){notice("galleryStatus",up.error.message);return}
  const {data:url}=sb.storage.from("gallery").getPublicUrl(path);
  const title=files.length===1?f.get("title"):`${f.get("title")} (${i+1})`;
  const ins=await sb.from("gallery").insert({title,image_url:url.publicUrl,storage_path:path,is_published:true});
  if(ins.error){await sb.storage.from("gallery").remove([path]);notice("galleryStatus",ins.error.message);return}
 }
 e.currentTarget.reset();notice("galleryStatus",`${files.length} photo(s) uploaded.`);await loadGallery();
};
async function loadServices(){
 const {data,error}=await sb.from("services").select("*").order("sort_order");
 $("servicesList").innerHTML=error?esc(error.message):(data||[]).map(x=>`<p>${esc(x.icon)} ${esc(x.name)} — ${x.is_active?"Active":"Hidden"} <button onclick="toggleService('${x.id}',${!x.is_active})">Toggle</button> <button onclick="removeService('${x.id}')">Delete</button></p>`).join("");
}
window.toggleService=async(id,v)=>{const {error}=await sb.from("services").update({is_active:v}).eq("id",id);if(error)alert(error.message);else loadServices()};
window.removeService=async id=>{if(confirm("Delete service?")){const {error}=await sb.from("services").delete().eq("id",id);if(error)alert(error.message);else loadServices()}};
$("serviceForm").onsubmit=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const {error}=await sb.from("services").insert({name:f.get("name"),icon:f.get("icon"),description:f.get("description")});
 notice("serviceStatus",error?error.message:"Service added.");if(!error){e.currentTarget.reset();loadServices()}
};
async function loadMessages(){
 const {data,error}=await sb.from("messages").select("*").order("created_at",{ascending:false}).range(0,499);
 $("messagesList").innerHTML=error?esc(error.message):(data||[]).map(x=>`<div><b>${esc(x.name)}</b> (${esc(x.email||"")})<p>${esc(x.message)}</p><small>${esc(x.created_at)}</small><hr></div>`).join("");
}
sessionCheck();
