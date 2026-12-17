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
async function loadPackages(){
 const grid=$("packagesGrid"); if(!grid)return;
 if(!db)return;
 const {data,error}=await db.from("packages").select("*").eq("is_active",true).order("sort_order");
 if(error){console.warn("Packages:",error.message);return;}
 if(data?.length)grid.innerHTML=data.map(p=>`<article class="package-card ${p.name==="Standard"?"featured":""}"><span class="package-label">${escapeHtml(p.name.toUpperCase())}</span><h3>${escapeHtml(p.name)}</h3><div class="package-price">${Number(p.price_etb).toLocaleString()} <small>ETB</small></div><p>${escapeHtml(p.photo_count)} Photos · ${escapeHtml(p.video_count)} Videos</p><a class="btn gradient" href="#booking" data-package="${escapeHtml(p.name)}">Book ${escapeHtml(p.name)}</a></article>`).join("");
 grid.querySelectorAll("[data-package]").forEach(a=>a.addEventListener("click",()=>{const sel=$("bookingPackage");if(sel)sel.value=a.dataset.package;}));
}
async function loadWebsiteSettings(){
 if(!db)return;const {data}=await db.from("website_settings").select("setting_key,setting_value");
 const values=Object.fromEntries((data||[]).map(x=>[x.setting_key,x.setting_value]));
 document.querySelectorAll("[data-setting]").forEach(el=>{const key=el.dataset.setting;if(values[key])el.textContent=values[key];});
}
function showBookingReceipt(row, bookingId){
 const date=new Date().toLocaleString();
 const packagePrices={Basic:7000,Standard:15000,Premium:25000};
 const price=packagePrices[row.package_name]||0;
 const receiptHtml=`<!doctype html><html><head><meta charset="utf-8"><title>OBSA PHOTOGRAPHY Receipt</title><style>body{font-family:Arial,sans-serif;background:#f3f4f6;padding:24px;color:#111}.receipt{max-width:680px;margin:auto;background:white;padding:32px;border:2px solid #111;border-radius:16px}.brand{text-align:center;color:#b5122b;font-size:28px;font-weight:bold}.muted{color:#555}.line{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:10px 0;gap:15px}.thanks{text-align:center;margin-top:28px;font-weight:bold;line-height:1.7}.sign{text-align:right;margin-top:30px;font-style:italic;font-weight:bold}.stamp{margin-top:18px;padding:12px;background:#fff4df;border-radius:8px}</style></head><body><main class="receipt"><div class="brand">OBSA PHOTOGRAPHY</div><p style="text-align:center">BOOKING RECEIPT</p><div class="line"><b>Customer Name</b><span>${escapeHtml(row.customer_name)}</span></div><div class="line"><b>Booking ID</b><span>${escapeHtml(bookingId)}</span></div><div class="line"><b>Package</b><span>${escapeHtml(row.package_name)} — ${price.toLocaleString()} ETB</span></div><div class="line"><b>Booking Fee</b><span>200 ETB</span></div><div class="line"><b>Payment Method</b><span>${escapeHtml(row.payment_method)}</span></div><div class="line"><b>Booking Date</b><span>${escapeHtml(date)}</span></div><div class="stamp">Status: <b>Pending payment verification</b><br>This receipt confirms that your booking request was submitted. It is not proof that payment has been verified or that the booking is confirmed.</div><div class="thanks">WAAN NU FILATTANIIF GUDDAA GALATOOMAA<br>OBSA PICTURE FILAANOO KESSAAN YEROO HUNDUMAA<br>OBSA PHOTOGRAPHY</div><div class="sign">Signature: obsa lami</div><p class="muted" style="text-align:center">Thank you for choosing OBSA PHOTOGRAPHY.</p><button onclick="window.print()">Print / Save as PDF</button></main></body></html>`;
 const box=$("bookingReceipt");
 box.hidden=false;
 box.innerHTML=`<h3>Booking request submitted successfully!</h3><p>Your Booking ID: <strong>${escapeHtml(bookingId)}</strong></p><p>Your receipt is ready. Tap below to open and save it as PDF.</p><button type="button" class="btn gradient" id="openReceiptBtn">View / Download Receipt</button>`;
 $("openReceiptBtn").addEventListener("click",()=>{const blob=new Blob([receiptHtml],{type:"text/html"});const url=URL.createObjectURL(blob);const w=window.open(url,"_blank");if(!w){const a=document.createElement("a");a.href=url;a.download=`OBSA-Receipt-${bookingId}.html`;a.click();}setTimeout(()=>URL.revokeObjectURL(url),60000);});
}
async function submitBooking(form){
 const status=$("bookingStatus");status.textContent="";$("bookingReceipt").hidden=true;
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
 const row={customer_name:fd.get("customer_name"),phone:fd.get("phone"),email:fd.get("email")||null,service:fd.get("service"),package_name:fd.get("package_name"),event_date:fd.get("event_date")||null,location:fd.get("location")||null,message:fd.get("message")||null,payment_method:fd.get("payment_method"),status:"pending",deposit_amount:200,deposit_status:"pending",payment_proof_path:path};
 status.textContent="Submitting booking...";
 const {data,error}=await db.from("bookings").insert(row).select("id").single();
 if(error){await db.storage.from("payment-proofs").remove([path]);status.textContent="Booking could not be submitted: "+error.message;return}
 form.reset();
 status.textContent="Booking submitted. Admin must verify your payment before confirming it.";
 showBookingReceipt(row,data?.id||"OBSA-"+Date.now());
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
loadPackages();
loadWebsiteSettings();
document.querySelectorAll("[data-package]").forEach(a=>a.addEventListener("click",()=>{const sel=$("bookingPackage");if(sel)sel.value=a.dataset.package;}));
async function copyAccount(number, button) {
  try {
    await navigator.clipboard.writeText(number);
    button.textContent = "Copied ✓";

    setTimeout(() => {
      button.textContent = "Copy";
    }, 1800);
  } catch (error) {
    const input = document.createElement("textarea");
    input.value = number;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
    button.textContent = "Copied ✓";
  }
               }
// OBSA SCROLL REVEAL ANIMATION

document.addEventListener("DOMContentLoaded", () => {
  const elements = document.querySelectorAll(`
    .hero-content,
    .services-panel,
    .service-card,
    .packages-section,
    .package-card,
    .gallery-section,
    .about,
    .booking-layout,
    .contact,
    .form-card
  `);

  elements.forEach(element => {
    element.classList.add("reveal");
  });

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("show");
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.12
  });

  elements.forEach(element => {
    observer.observe(element);
  });
});
/* =========================================
OBSA PHOTOGRAPHY – NEW EFFECTS
Add this at the END of app.js
========================================= */

/* 1. GALLERY LIGHTBOX */
(function () {
const gallery = document.getElementById("galleryGrid");
if (!gallery) return;

const lightbox = document.createElement("div");
lightbox.id = "obsaLightbox";

lightbox.innerHTML = "<button class="obsa-lightbox-close" aria-label="Close">&times;</button> <button class="obsa-lightbox-prev" aria-label="Previous">‹</button> <img src="" alt="Gallery preview"> <button class="obsa-lightbox-next" aria-label="Next">›</button> <p class="obsa-lightbox-caption"></p>";

Object.assign(lightbox.style, {
display: "none",
position: "fixed",
inset: "0",
zIndex: "99999",
background: "rgba(0,0,0,.95)",
alignItems: "center",
justifyContent: "center",
flexDirection: "column",
padding: "25px"
});

document.body.appendChild(lightbox);

const preview = lightbox.querySelector("img");
const caption = lightbox.querySelector(".obsa-lightbox-caption");

Object.assign(preview.style, {
maxWidth: "90%",
maxHeight: "80vh",
objectFit: "contain",
borderRadius: "12px",
boxShadow: "0 0 35px #000"
});

function images() {
return [...gallery.querySelectorAll("img")];
}

let current = 0;

function showImage(index) {
const list = images();
if (!list.length) return;

current = (index + list.length) % list.length;
preview.src = list[current].src;
preview.alt = list[current].alt || "OBSA Photography";
caption.textContent =
  list[current].alt || `Photo ${current + 1} of ${list.length}`;

lightbox.style.display = "flex";
document.body.style.overflow = "hidden";

}

function closeLightbox() {
lightbox.style.display = "none";
document.body.style.overflow = "";
}

gallery.addEventListener("click", function (event) {
const img = event.target.closest("img");
if (!img) return;

showImage(images().indexOf(img));

});

lightbox.querySelector(".obsa-lightbox-close")
.addEventListener("click", closeLightbox);

lightbox.querySelector(".obsa-lightbox-prev")
.addEventListener("click", () => showImage(current - 1));

lightbox.querySelector(".obsa-lightbox-next")
.addEventListener("click", () => showImage(current + 1));

lightbox.addEventListener("click", event => {
if (event.target === lightbox) closeLightbox();
});

document.addEventListener("keydown", event => {
if (lightbox.style.display !== "flex") return;

if (event.key === "Escape") closeLightbox();
if (event.key === "ArrowRight") showImage(current + 1);
if (event.key === "ArrowLeft") showImage(current - 1);

});
})();

/* 2. HERO AUTOMATIC SLIDESHOW */
(function () {
const hero = document.querySelector(".hero");
if (!hero) return;

const slides = [
"https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=2000&q=85",
"https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=85",
"https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=2000&q=85"
];

let activeSlide = 0;

hero.style.transition = "background-image 1s ease";

function changeSlide() {
activeSlide = (activeSlide + 1) % slides.length;

hero.style.backgroundImage = `
  linear-gradient(90deg, rgba(0,0,0,.94), rgba(0,0,0,.38)),
  linear-gradient(0deg, #07090f, transparent 40%),
  url("${slides[activeSlide]}")
`;

hero.style.backgroundPosition = "center, center, center 38%";
hero.style.backgroundSize = "cover";

}

slides.slice(1).forEach(src => {
const img = new Image();
img.src = src;
});

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
setInterval(changeSlide, 6000);
}
})();

/* 3. SMOOTH MOUSE TILT EFFECT */
(function () {
if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
return;
}

const cards = document.querySelectorAll(
".service-card, .package-card, .stat-card"
);

cards.forEach(card => {
card.addEventListener("mousemove", event => {
const rect = card.getBoundingClientRect();

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const rotateX = ((y / rect.height) - 0.5) * -5;
  const rotateY = ((x / rect.width) - 0.5) * 5;

  card.style.transform =
    `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-5px)`;
});

card.addEventListener("mouseleave", () => {
  card.style.transform = "";
});

});
})();
