const cfg=window.OBSA_CONFIG||{};
const configured=cfg.SUPABASE_URL?.startsWith("https://")&&cfg.SUPABASE_ANON_KEY&&cfg.SUPABASE_ANON_KEY!=="YOUR_SUPABASE_ANON_KEY";
const db=configured?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);
$("year").textContent=new Date().getFullYear();
$("menuBtn").addEventListener("click",()=>$("mainNav").classList.toggle("open"));
document.querySelectorAll("#mainNav a").forEach(a=>a.addEventListener("click",()=>$("mainNav").classList.remove("open")));
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function safeUrl(v){try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}}
function setLanguage(lang){
 if(!["om","en","am"].includes(lang))lang="om";
 document.documentElement.lang=lang;
 document.querySelectorAll("[data-om][data-en][data-am]").forEach(el=>{
  const value=el.dataset[lang]; if(value==null)return;
  if(el.matches("input,textarea"))el.placeholder=value; else el.textContent=value;
 });
 document.querySelectorAll("[data-placeholder-om]").forEach(el=>{const v=el.getAttribute("data-placeholder-"+lang);if(v)el.placeholder=v});
 document.querySelectorAll("select option[data-om]").forEach(el=>{el.textContent=el.dataset[lang]||el.dataset.en});
 document.querySelectorAll("[data-lang]").forEach(b=>b.classList.toggle("active",b.dataset.lang===lang));
 localStorage.setItem("obsa-language",lang);
}
document.querySelectorAll("[data-lang]").forEach(b=>b.addEventListener("click",()=>setLanguage(b.dataset.lang)));
setLanguage(localStorage.getItem("obsa-language")||"om");

async function loadPublicContent(){
 if(!db)return;
 const {data:services}=await db.from("services").select("*").eq("is_active",true).order("sort_order");
 if(services?.length)$("servicesGrid").innerHTML=services.map(s=>`<article class="service-card"><span>${escapeHtml(s.icon||"📷")}</span><h3>${escapeHtml(s.name)}</h3>${s.description?`<small>${escapeHtml(s.description)}</small>`:""}</article>`).join("");
 const {data:photos,error}=await db.from("gallery").select("id,title,image_url").eq("is_published",true).order("created_at",{ascending:false}).range(0,99);
 if(error)console.error("Gallery load:",error.message);
 if(photos?.length)$("galleryGrid").innerHTML=photos.map(p=>`<img src="${safeUrl(p.image_url)}" alt="${escapeHtml(p.title||"OBSA PICTURE gallery photo")}" loading="lazy">`).join("");
}
async function submitBooking(form){
 const status=$("bookingStatus");status.textContent="";
 if(!db){status.textContent="Website setup is not complete. Please contact OBSA.";return}
 const fd=new FormData(form),proof=fd.get("payment_proof");
 if(!(proof instanceof File)||!proof.size){status.textContent="Please upload your 200 ETB payment screenshot.";return}
 if(!proof.type.startsWith("image/")){status.textContent="Please upload an image file.";return}
 if(proof.size>5*1024*1024){status.textContent="Image must be 5 MB or smaller.";return}
 status.textContent="Uploading payment proof...";
 const safeName=proof.name.replace(/[^a-zA-Z0-9._-]/g,"_");
 const path=`pending/${crypto.randomUUID()}-${safeName}`;
 const upload=await db.storage.from("payment-proofs").upload(path,proof,{upsert:false,contentType:proof.type});
 if(upload.error){status.textContent="Payment proof upload failed: "+upload.error.message;return}
 const row={
  customer_name:fd.get("customer_name"),phone:fd.get("phone"),email:fd.get("email")||null,
  service:fd.get("service"),event_date:fd.get("event_date")||null,location:fd.get("location")||null,
  message:fd.get("message")||null,status:"pending",deposit_amount:200,deposit_status:"pending",payment_proof_path:path
 };
 status.textContent="Sending booking request...";
 const {error}=await db.from("bookings").insert(row);
 if(error){await db.storage.from("payment-proofs").remove([path]);status.textContent="Booking could not be submitted: "+error.message;return}
 form.reset();
 status.textContent="Your booking request and payment proof have been submitted. It is pending admin verification. Your booking is not confirmed until OBSA approves the payment.";
}
async function submitMessage(form){
 const status=$("messageStatus");status.textContent="";
 if(!db){status.textContent="Website setup is not complete. Please contact OBSA.";return}
 const values=Object.fromEntries(new FormData(form).entries());
 const {error}=await db.from("messages").insert(values);
 status.textContent=error?"Could not send. Please try again or contact us by phone.":"Thank you! Your message has been sent.";
 if(!error)form.reset();
}
$("bookingForm").addEventListener("submit",e=>{e.preventDefault();submitBooking(e.currentTarget)});
$("messageForm").addEventListener("submit",e=>{e.preventDefault();submitMessage(e.currentTarget)});
loadPublicContent();
