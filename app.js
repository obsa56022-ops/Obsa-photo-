/* =========================================
   OBSA PHOTOGRAPHY — MAIN JAVASCRIPT
========================================= */

const cfg = window.OBSA_CONFIG || {};

const configured =
  cfg.SUPABASE_URL?.startsWith("https://") &&
  cfg.SUPABASE_ANON_KEY &&
  cfg.SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";

const db = configured && window.supabase
  ? window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    )
  : null;

const $ = id => document.getElementById(id);


/* 1. BASIC SETUP */

if ($("year")) {
  $("year").textContent = new Date().getFullYear();
}

if ($("menuBtn") && $("mainNav")) {
  $("menuBtn").addEventListener("click", () => {
    $("mainNav").classList.toggle("open");
  });
}

document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => {
    $("mainNav")?.classList.remove("open");
  });
});


/* 2. SECURITY */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol)
      ? url.href
      : "";
  } catch {
    return "";
  }
}


/* 3. LANGUAGE SYSTEM */

function setLanguage(lang) {
  if (!["om", "en", "am"].includes(lang)) {
    lang = "om";
  }

  document.documentElement.lang = lang;

  document.querySelectorAll("[data-om], [data-en], [data-am]").forEach(element => {
    const value = element.getAttribute("data-" + lang);

    if (value === null) return;

    if (element.matches("input, textarea")) {
      element.placeholder = value;
    } else {
      element.textContent = value;
    }
  });

  document.querySelectorAll(
    "[data-placeholder-om], [data-placeholder-en], [data-placeholder-am]"
  ).forEach(element => {
    const value = element.getAttribute("data-placeholder-" + lang);

    if (value !== null) {
      element.placeholder = value;
    }
  });

  document.querySelectorAll(
    "select option[data-om], select option[data-en], select option[data-am]"
  ).forEach(option => {
    const value = option.getAttribute("data-" + lang);

    if (value !== null) {
      option.textContent = value;
    }
  });

  document.querySelectorAll("[data-lang]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.lang === lang
    );
  });

  try {
    localStorage.setItem("obsa-language", lang);
  } catch (error) {
    console.warn("Language preference could not be saved.");
  }
}

document.querySelectorAll("[data-lang]").forEach(button => {
  button.addEventListener("click", () => {
    setLanguage(button.dataset.lang);
  });
});

let savedLanguage = "om";

try {
  savedLanguage = localStorage.getItem("obsa-language") || "om";
} catch (error) {}

setLanguage(savedLanguage);


/* 4. LOAD SERVICES AND GALLERY */

async function loadPublicContent() {
  if (!db) {
    console.warn("Supabase is not configured.");
    return;
  }

  const { data: services, error: serviceError } = await db
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");

  if (serviceError) {
    console.error("Services loading error:", serviceError.message);
  }

  if (services?.length && $("servicesGrid")) {
    $("servicesGrid").innerHTML = services.map(service => `
      <article class="service-card">
        <span>${escapeHtml(service.icon || "📷")}</span>
        <h3>${escapeHtml(service.name)}</h3>
        ${service.description
          ? `<p>${escapeHtml(service.description)}</p>`
          : ""}
      </article>
    `).join("");
  }

  const { data: photos, error: galleryError } = await db
    .from("gallery")
    .select("id,title,image_url")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .range(0, 99);

  if (galleryError) {
    console.error("Gallery loading error:", galleryError.message);
  }

  if (photos?.length && $("galleryGrid")) {
    $("galleryGrid").innerHTML = photos.map(photo => {
      const imageUrl = safeUrl(photo.image_url);

      if (!imageUrl) return "";

      return `
        <img
          src="${escapeHtml(imageUrl)}"
          alt="${escapeHtml(photo.title || "OBSA PHOTOGRAPHY gallery photo")}"
          loading="lazy"
        >
      `;
    }).join("");
  }
}


/* 5. LOAD PACKAGES */

async function loadPackages() {
  const grid = $("packagesGrid");

  if (!grid || !db) return;

  const { data, error } = await db
    .from("packages")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");

  if (error) {
    console.warn("Packages loading error:", error.message);
    return;
  }

  if (!data?.length) return;

  grid.innerHTML = data.map(packageItem => `
    <article class="package-card ${
      packageItem.name === "Standard" ? "featured" : ""
    }">

      <span class="package-label">
        ${escapeHtml(packageItem.name.toUpperCase())}
      </span>

      <h3>${escapeHtml(packageItem.name)}</h3>

      <div class="package-price">
        ${Number(packageItem.price_etb).toLocaleString()}
        <small>ETB</small>
      </div>

      <p>
        ${escapeHtml(packageItem.photo_count)} Photos ·
        ${escapeHtml(packageItem.video_count)} Videos
      </p>

      <a
        class="btn gradient"
        href="#booking"
        data-package="${escapeHtml(packageItem.name)}"
      >
        Book ${escapeHtml(packageItem.name)}
      </a>

    </article>
  `).join("");
}


/* 6. PACKAGE BUTTON SELECTION */

document.addEventListener("click", event => {
  const button = event.target.closest("[data-package]");

  if (!button) return;

  const select = $("bookingPackage");

  if (select) {
    select.value = button.dataset.package;
  }
});


/* 7. WEBSITE SETTINGS */

async function loadWebsiteSettings() {
  if (!db) return;

  const { data, error } = await db
    .from("website_settings")
    .select("setting_key, setting_value");

  if (error) {
    console.warn("Website settings error:", error.message);
    return;
  }

  const values = Object.fromEntries(
    (data || []).map(item => [
      item.setting_key,
      item.setting_value
    ])
  );

  document.querySelectorAll("[data-setting]").forEach(element => {
    const key = element.dataset.setting;

    if (values[key]) {
      element.textContent = values[key];
    }
  });
}


/* 8. COPY PAYMENT ACCOUNT */

window.copyAccount = async function(number, button) {
  const status = $("copyStatus");
  const originalText = button.textContent;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(number);
    } else {
      const input = document.createElement("textarea");

      input.value = number;
      input.style.position = "fixed";
      input.style.opacity = "0";

      document.body.appendChild(input);
      input.focus();
      input.select();

      const copied = document.execCommand("copy");
      input.remove();

      if (!copied) {
        throw new Error("Copy failed");
      }
    }

    button.textContent = "Copied ✓";

    if (status) {
      status.textContent = "Account number copied successfully!";
    }

  } catch (error) {
    console.error("Copy error:", error);

    button.textContent = "Copy failed";

    if (status) {
      status.textContent = "Please copy the account number manually.";
    }
  }

  setTimeout(() => {
    button.textContent = originalText;
  }, 2000);
};


/* 9. BOOKING RECEIPT */

function showBookingReceipt(row, bookingId) {
  const date = new Date().toLocaleString();

  const packagePrices = {
    Basic: 7000,
    Standard: 15000,
    Premium: 25000
  };

  const price = packagePrices[row.package_name] || 0;

  const receiptHtml = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>OBSA PHOTOGRAPHY Receipt</title>

      <style>
        body {
          font-family: Arial, sans-serif;
          background: #f3f4f6;
          padding: 24px;
          color: #111;
        }

        .receipt {
          max-width: 680px;
          margin: auto;
          background: white;
          padding: 32px;
          border: 2px solid #111;
          border-radius: 16px;
        }

        .brand {
          text-align: center;
          color: #b5122b;
          font-size: 28px;
          font-weight: bold;
        }

        .muted {
          color: #555;
        }

        .line {
          display: flex;
          justify-content: space-between;
          border-bottom: 1px solid #ddd;
          padding: 10px 0;
          gap: 15px;
        }

        .thanks {
          text-align: center;
          margin-top: 28px;
          font-weight: bold;
          line-height: 1.7;
        }

        .sign {
          text-align: right;
          margin-top: 30px;
          font-style: italic;
          font-weight: bold;
        }

        .stamp {
          margin-top: 18px;
          padding: 12px;
          background: #fff4df;
          border-radius: 8px;
        }

        button {
          display: block;
          margin: 25px auto;
          padding: 13px 25px;
          background: #b5122b;
          color: white;
          border: 0;
          border-radius: 8px;
          cursor: pointer;
        }

        @media print {
          body {
            background: white;
            padding: 0;
          }

          .receipt {
            border: none;
          }

          button {
            display: none;
          }
        }
      </style>
    </head>

    <body>
      <div class="receipt">

        <div class="brand">OBSA PHOTOGRAPHY</div>
        <p style="text-align:center">BOOKING RECEIPT</p>

        <div class="line">
          <strong>Customer Name</strong>
          <span>${escapeHtml(row.customer_name)}</span>
        </div>

        <div class="line">
          <strong>Booking ID</strong>
          <span>${escapeHtml(bookingId)}</span>
        </div>

        <div class="line">
          <strong>Package</strong>
          <span>
            ${escapeHtml(row.package_name)} —
            ${price.toLocaleString()} ETB
          </span>
        </div>

        <div class="line">
          <strong>Booking Fee</strong>
          <span>200 ETB</span>
        </div>

        <div class="line">
          <strong>Payment Method</strong>
          <span>${escapeHtml(row.payment_method)}</span>
        </div>

        <div class="line">
          <strong>Booking Date</strong>
          <span>${escapeHtml(date)}</span>
        </div>

        <div class="stamp">
          <strong>Status: Pending payment verification</strong>

          <p>
            This receipt confirms that your booking request was submitted.
            It is not proof that payment has been verified or that the
            booking is confirmed.
          </p>
        </div>

        <div class="thanks">
          WAAN NU FILATTANIIF GUDDAA GALATOOMAA<br>
          OBSA PHOTOGRAPHY
        </div>

        <div class="sign">
          Signature: OBSA LAMI
        </div>

        <p class="muted" style="text-align:center">
          Thank you for choosing OBSA PHOTOGRAPHY.
        </p>

        <button onclick="window.print()">
          Print / Save as PDF
        </button>

      </div>
    </body>
    </html>
  `;

  const box = $("bookingReceipt");

  if (!box) return;

  box.hidden = false;

  box.innerHTML = `
    <h3>Booking request submitted successfully!</h3>

    <p>
      Your Booking ID:
      <strong>${escapeHtml(bookingId)}</strong>
    </p>

    <p>
      Your receipt is ready. Tap below to open and save it as PDF.
    </p>

    <button type="button" class="btn gradient" id="openReceiptBtn">
      View / Download Receipt
    </button>
  `;

  $("openReceiptBtn").addEventListener("click", () => {
    const blob = new Blob(
      [receiptHtml],
      { type: "text/html" }
    );

    const url = URL.createObjectURL(blob);
    const newWindow = window.open(url, "_blank");

    if (!newWindow) {
      const link = document.createElement("a");

      link.href = url;
      link.download = `OBSA-Receipt-${bookingId}.html`;
      link.click();
    }

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 60000);
  });
}


/* 10. BOOKING SUBMISSION */

async function submitBooking(form) {
  const status = $("bookingStatus");

  if (status) {
    status.textContent = "";
  }

  if ($("bookingReceipt")) {
    $("bookingReceipt").hidden = true;
  }

  if (!db) {
    if (status) {
      status.textContent =
        "Website setup is not complete. Please contact OBSA.";
    }
    return;
  }

  const formData = new FormData(form);
  const proof = formData.get("payment_proof");

  if (!(proof instanceof File) || !proof.size) {
    status.textContent =
      "Please upload your 200 ETB payment screenshot.";
    return;
  }

  if (!proof.type.startsWith("image/")) {
    status.textContent = "Please upload an image file.";
    return;
  }

  if (proof.size > 5 * 1024 * 1024) {
    status.textContent = "Image must be 5 MB or smaller.";
    return;
  }

  status.textContent = "Uploading payment proof...";

  const safeName = proof.name.replace(/[^a-zA-Z0-9.-]/g, "");
  const path = `pending/${crypto.randomUUID()}-${safeName}`;

  const upload = await db.storage
    .from("payment-proofs")
    .upload(path, proof, {
      upsert: false,
      contentType: proof.type
    });

  if (upload.error) {
    status.textContent =
      "Payment proof upload failed: " + upload.error.message;
    return;
  }

  const row = {
    customer_name: formData.get("customer_name"),
    phone: formData.get("phone"),
    email: formData.get("email") || null,
    service: formData.get("service"),
    package_name: formData.get("package_name"),
    event_date: formData.get("event_date") || null,
    location: formData.get("location") || null,
    message: formData.get("message") || null,
    payment_method: formData.get("payment_method"),
    status: "pending",
    deposit_amount: 200,
    deposit_status: "pending",
    payment_proof_path: path
  };

  status.textContent = "Submitting booking...";

  const { data, error } = await db
    .from("bookings")
    .insert(row)
    .select("id")
    .single();

  if (error) {
    await db.storage
      .from("payment-proofs")
      .remove([path]);

    status.textContent =
      "Booking could not be submitted: " + error.message;

    return;
  }

  form.reset();

  status.textContent =
    "Booking submitted. Admin must verify your payment before confirming it.";

  showBookingReceipt(
    row,
    data?.id || "OBSA-" + Date.now()
  );
}


/* 11. CONTACT MESSAGE */

async function submitMessage(form) {
  const status = $("messageStatus");

  if (status) {
    status.textContent = "";
  }

  if (!db) {
    status.textContent =
      "Website setup is not complete. Please contact OBSA.";
    return;
  }

  const values = Object.fromEntries(
    new FormData(form).entries()
  );

  const { error } = await db
    .from("messages")
    .insert(values);

  if (error) {
    console.error("Message error:", error.message);

    status.textContent =
      "Could not send. Please try again or contact us by phone.";

  } else {
    status.textContent =
      "Thank you! Your message has been sent.";

    form.reset();
  }
}


/* 12. FORM EVENTS */

if ($("bookingForm")) {
  $("bookingForm").addEventListener("submit", event => {
    event.preventDefault();
    submitBooking(event.currentTarget);
  });
}

if ($("messageForm")) {
  $("messageForm").addEventListener("submit", event => {
    event.preventDefault();
    submitMessage(event.currentTarget);
  });
}


/* 13. SCROLL REVEAL */

function initializeReveal() {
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

  if (!("IntersectionObserver" in window)) {
    elements.forEach(element => {
      element.classList.add("show");
    });
    return;
  }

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
}


/* 14. GALLERY LIGHTBOX */

(function() {
  const gallery = $("galleryGrid");

  if (!gallery) return;

  const lightbox = document.createElement("div");
  lightbox.id = "obsaLightbox";

  lightbox.innerHTML = `
    <button class="obsa-lightbox-close" aria-label="Close">
      &times;
    </button>

    <button class="obsa-lightbox-prev" aria-label="Previous">
      ‹
    </button>

    <img src="" alt="Gallery preview">

    <button class="obsa-lightbox-next" aria-label="Next">
      ›
    </button>

    <p class="obsa-lightbox-caption"></p>
  `;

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

  gallery.addEventListener("click", event => {
    const image = event.target.closest("img");

    if (!image) return;

    showImage(images().indexOf(image));
  });

  lightbox.querySelector(".obsa-lightbox-close")
    .addEventListener("click", closeLightbox);

  lightbox.querySelector(".obsa-lightbox-prev")
    .addEventListener("click", () => showImage(current - 1));

  lightbox.querySelector(".obsa-lightbox-next")
    .addEventListener("click", () => showImage(current + 1));

  lightbox.addEventListener("click", event => {
    if (event.target === lightbox) {
      closeLightbox();
    }
  });

  document.addEventListener("keydown", event => {
    if (lightbox.style.display !== "flex") return;

    if (event.key === "Escape") {
      closeLightbox();
    }

    if (event.key === "ArrowRight") {
      showImage(current + 1);
    }

    if (event.key === "ArrowLeft") {
      showImage(current - 1);
    }
  });
})();


/* 15. HERO SLIDESHOW */

(function() {
  const hero = document.querySelector(".hero");

  if (!hero) return;

  const slides = [
    "https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=2000&q=85",
    "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=85",
    "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=2000&q=85"
  ];

  let activeSlide = 0;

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

  slides.forEach(src => {
    const image = new Image();
    image.src = src;
  });

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setInterval(changeSlide, 6000);
  }
})();


/* 16. MOUSE TILT EFFECT */

(function() {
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


/* 17. INITIALIZE WEBSITE */

function initializeWebsite() {
  initializeReveal();

  loadPublicContent();
  loadPackages();
  loadWebsiteSettings();

  console.log("OBSA PHOTOGRAPHY website initialized successfully.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeWebsite);
} else {
  initializeWebsite();
                        }
