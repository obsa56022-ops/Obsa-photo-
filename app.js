const cfg=window.OBSA_CONFIG||{};
const configured=cfg.SUPABASE_URL?.startsWith("https://")&&cfg.SUPABASE_ANON_KEY&&cfg.SUPABASE_ANON_KEY!=="YOUR_SUPABASE_ANON_KEY";
const db=configured?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
document.getElementById("year").textContent=new Date().getFullYear();
document.getElementById("menuBtn").addEventListener("click",()=>document.getElementById("mainNav").classList.toggle("open"));
document.querySelectorAll("#mainNav a").forEach(a=>a.addEventListener("click",()=>document.getElementById("mainNav").classList.remove("open")));
async function loadPublicContent(){
 if(!db)return;
 const {data:services}=await db.from("services").select("*").eq("is_active",true).order("sort_order");
 if(services?.length)document.getElementById("servicesGrid").innerHTML=services.map(s=>`<article class="service-card"><span>${escapeHtml(s.icon||"📷")}</span><h3>${escapeHtml(s.name)}</h3>${s.description?`<small>${escapeHtml(s.description)}</small>`:""}</article>`).join("");
 const {data:photos}=await db.from("gallery").select("*").eq("is_published",true).order("created_at",{ascending:false}).limit(12);
 if(photos?.length)document.getElementById("galleryGrid").innerHTML=photos.map(p=>`<img src="${safeUrl(p.image_url)}" alt="${escapeHtml(p.title||"OBSA PICTURE gallery photo")}" loading="lazy">`).join("");
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function safeUrl(v){try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}}
async function submitTo(table,form,statusId){
 const status=document.getElementById(statusId);status.textContent="";
 if(!db){status.textContent="Website setup is not complete yet. Please configure Supabase.";return}
 const values=Object.fromEntries(new FormData(form).entries());
 const {error}=await db.from(table).insert(values);
 status.textContent=error?"Could not send. Please try again or contact us by phone.":"Thank you! Your request has been sent.";
 if(!error)form.reset();
}
document.getElementById("bookingForm").addEventListener("submit",e=>{e.preventDefault();submitTo("bookings",e.currentTarget,"bookingStatus")});
document.getElementById("messageForm").addEventListener("submit",e=>{e.preventDefault();submitTo("messages",e.currentTarget,"messageStatus")});
document.querySelectorAll("[data-lang]").forEach(b=>b.addEventListener("click",()=>{alert("Language version: "+b.dataset.lang+". Add translated content to enable full multilingual display.")}));
loadPublicContent();