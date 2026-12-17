const c = window.OBSA_CONFIG || {};

const ready =
  c.SUPABASE_URL?.startsWith("https://") &&
  c.SUPABASE_ANON_KEY &&
  c.SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";

const sb = ready
  ? window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY)
  : null;

const $ = id => document.getElementById(id);

function esc(x) {
  return String(x ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function notice(id, msg) {
  if ($(id)) $(id).textContent = msg;
}

/* =====================================
   AUTHENTICATION
===================================== */

async function sessionCheck() {
  if (!sb) {
    notice("loginStatus", "Configure Supabase URL and anon key in config.js.");
    return;
  }

  const { data, error } = await sb.auth.getSession();

  if (error) {
    notice("loginStatus", error.message);
    return;
  }

  if (data.session) {
    await showDashboard(data.session.user);
  }
}

async function showDashboard(user) {
  const { data: profile, error } = await sb
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (error || profile?.role !== "admin") {
    await sb.auth.signOut();

    notice(
      "loginStatus",
      error
        ? error.message
        : "This account is not registered as an OBSA admin."
    );

    $("loginPanel").classList.remove("hidden");
    $("dashboard").classList.add("hidden");
    return;
  }

  $("loginPanel").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
  $("adminEmail").textContent = user.email || "";

  await Promise.all([
    loadBookings(),
    loadGallery(),
    loadServices(),
    loadMessages(),
    loadDashboardStats(),
    loadPackagesAdmin(),
    loadCustomers(),
    loadFinance(),
    loadSettings()
  ]);
}

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!sb) {
    notice("loginStatus", "Configure Supabase first.");
    return;
  }

  const f = new FormData(e.currentTarget);

  const { data, error } = await sb.auth.signInWithPassword({
    email: f.get("email"),
    password: f.get("password")
  });

  if (error) {
    notice("loginStatus", error.message);
    return;
  }

  await showDashboard(data.user);
});

$("logoutBtn").onclick = async () => {
  await sb.auth.signOut();
  location.reload();
};

/* =====================================
   ADMIN TABS
===================================== */

document.querySelectorAll("[data-tab]").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll("[data-tab]").forEach(x => {
      x.classList.toggle("active", x === b);
    });

    [
      "bookings",
      "gallery",
      "packages",
      "customers",
      "finance",
      "settings",
      "services",
      "messages"
    ].forEach(t => {
      $("tab-" + t).classList.toggle("hidden", t !== b.dataset.tab);
    });
  };
});

/* =====================================
   BOOKINGS
===================================== */

async function loadBookings() {
  const { data, error } = await sb
    .from("bookings")
    .select("*")
    .order("created_at", { ascending: false })
    .range(0, 499);

  if (error) {
    $("bookingsList").textContent = error.message;
    return;
  }

  const rows = await Promise.all((data || []).map(async x => {
    let proofLink = "No proof";

    if (x.payment_proof_path) {
      const { data: signed } = await sb.storage
        .from("payment-proofs")
        .createSignedUrl(x.payment_proof_path, 300);

      if (signed?.signedUrl) {
        proofLink = `
          <a href="${esc(signed.signedUrl)}"
             target="_blank"
             rel="noopener">
             View proof
          </a>`;
      }
    }

    let actions = "";

    if (x.status === "confirmed") {
      actions = "<b>Confirmed</b>";
    } else if (x.status === "cancelled" || x.deposit_status === "rejected") {
      actions = "<b>Rejected</b>";
    } else if (x.deposit_status === "verified") {
      actions = `
        <button onclick="setBookingStatus('${x.id}','confirmed')">
          Confirm booking
        </button>`;
    } else {
      actions = `
        <button onclick="verifyPayment('${x.id}')">
          Verify 200 ETB
        </button>
        <button onclick="rejectPayment('${x.id}')">
          Reject payment
        </button>`;
    }

    return `
      <tr>
        <td>${esc(x.customer_name)}</td>
        <td>${esc(x.service)}</td>
        <td>${esc(x.event_date || "")}</td>
        <td>${esc(x.phone)}</td>
        <td>
          ${esc(x.deposit_amount ?? 200)} ETB
          <br>${esc(x.deposit_status || "not checked")}
        </td>
        <td>${esc(x.status)}</td>
        <td>${proofLink}</td>
        <td>${actions}</td>
      </tr>`;
  }));

  $("bookingsList").innerHTML = `
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Service</th>
            <th>Date</th>
            <th>Phone</th>
            <th>Deposit</th>
            <th>Booking status</th>
            <th>Payment proof</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${rows.join("") ||
            '<tr><td colspan="8">No booking requests yet.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

/* VERIFY PAYMENT */

window.verifyPayment = async id => {
  if (!confirm("Have you checked the screenshot and confirmed receipt of exactly 200 ETB?")) {
    return;
  }

  const { error } = await sb
    .from("bookings")
    .update({ deposit_status: "verified" })
    .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadBookings();
  await loadDashboardStats();
};

/* REJECT PAYMENT */

window.rejectPayment = async id => {
  if (!confirm("Reject this payment proof and cancel the booking request?")) {
    return;
  }

  const { error } = await sb
    .from("bookings")
    .update({
      deposit_status: "rejected",
      status: "cancelled"
    })
    .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadBookings();
  await loadDashboardStats();
};

/* =====================================
   CONFIRM BOOKING + SEND EMAIL
===================================== */

window.setBookingStatus = async (id, status) => {
  if (status !== "confirmed") return;

  if (!confirm("Confirm this booking and send an email to the customer?")) {
    return;
  }

  const { error } = await sb
    .from("bookings")
    .update({ status: "confirmed" })
    .eq("id", id)
    .eq("deposit_status", "verified");

  if (error) {
    alert("Booking confirmation failed: " + error.message);
    return;
  }

  await loadBookings();
  await loadDashboardStats();

  const { data, error: emailError } = await sb.functions.invoke(
    "send-booking-confirmation",
    {
      body: { booking_id: id }
    }
  );

  if (emailError || data?.error) {
    alert(
      "Booking confirmed, but email could not be sent. " +
      (emailError?.message || data?.error || "")
    );
    return;
  }

  alert("Booking confirmed! Customer email sent successfully.");
};

/* =====================================
   GALLERY
===================================== */

async function loadGallery() {
  const { data, error } = await sb
    .from("gallery")
    .select("*")
    .order("created_at", { ascending: false })
    .range(0, 999);

  $("galleryList").innerHTML = error
    ? esc(error.message)
    : (data || []).map(x => `
        <p>
          ${esc(x.title)}
          —
          <button onclick="deleteGallery('${x.id}','${esc(x.storage_path || "")}')">
            Delete
          </button>
        </p>
      `).join("") ||
      '<div class="empty-gallery">No gallery photos yet.</div>';
}

window.deleteGallery = async (id, path) => {
  if (!confirm("Delete this gallery item?")) return;

  const { error } = await sb
    .from("gallery")
    .delete()
    .eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  if (path) {
    const r = await sb.storage.from("gallery").remove([path]);

    if (r.error) alert(r.error.message);
  }

  await loadGallery();
};

$("galleryForm").onsubmit = async e => {
  e.preventDefault();

  const f = new FormData(e.currentTarget);
  const files = [
    ...($("galleryForm").querySelector('input[type="file"]').files || [])
  ];

  if (!files.length) {
    notice("galleryStatus", "Choose one or more photos.");
    return;
  }

  notice("galleryStatus", `Uploading ${files.length} photo(s)...`);

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    if (!file.type.startsWith("image/")) {
      notice("galleryStatus", `${file.name} is not an image.`);
      return;
    }

    const path =
      `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

    const up = await sb.storage
      .from("gallery")
      .upload(path, file, {
        upsert: false,
        contentType: file.type
      });

    if (up.error) {
      notice("galleryStatus", up.error.message);
      return;
    }

    const { data: url } = sb.storage
      .from("gallery")
      .getPublicUrl(path);

    const title = files.length === 1
      ? f.get("title")
      : `${f.get("title")} (${i + 1})`;

    const ins = await sb.from("gallery").insert({
      title,
      image_url: url.publicUrl,
      storage_path: path,
      is_published: true
    });

    if (ins.error) {
      await sb.storage.from("gallery").remove([path]);
      notice("galleryStatus", ins.error.message);
      return;
    }
  }

  e.currentTarget.reset();
  notice("galleryStatus", `${files.length} photo(s) uploaded.`);
  await loadGallery();
};

/* =====================================
   SERVICES
===================================== */

async function loadServices() {
  const { data, error } = await sb
    .from("services")
    .select("*")
    .order("sort_order");

  $("servicesList").innerHTML = error
    ? esc(error.message)
    : (data || []).map(x => `
        <p>
          ${esc(x.icon)} ${esc(x.name)}
          — ${x.is_active ? "Active" : "Hidden"}
          <button onclick="toggleService('${x.id}',${!x.is_active})">Toggle</button>
          <button onclick="removeService('${x.id}')">Delete</button>
        </p>
      `).join("");
}

window.toggleService = async (id, v) => {
  const { error } = await sb
    .from("services")
    .update({ is_active: v })
    .eq("id", id);

  if (error) alert(error.message);
  else await loadServices();
};

window.removeService = async id => {
  if (!confirm("Delete service?")) return;

  const { error } = await sb
    .from("services")
    .delete()
    .eq("id", id);

  if (error) alert(error.message);
  else await loadServices();
};

$("serviceForm").onsubmit = async e => {
  e.preventDefault();

  const f = new FormData(e.currentTarget);

  const { error } = await sb.from("services").insert({
    name: f.get("name"),
    icon: f.get("icon"),
    description: f.get("description")
  });

  notice("serviceStatus", error ? error.message : "Service added.");

  if (!error) {
    e.currentTarget.reset();
    await loadServices();
  }
};

/* =====================================
   MESSAGES
===================================== */

async function loadMessages() {
  const { data, error } = await sb
    .from("messages")
    .select("*")
    .order("created_at", { ascending: false })
    .range(0, 499);

  $("messagesList").innerHTML = error
    ? esc(error.message)
    : (data || []).map(x => `
        <div>
          <b>${esc(x.name)}</b>
          (${esc(x.email || "")})
          <p>${esc(x.message)}</p>
          <small>${esc(x.created_at)}</small>
          <hr>
        </div>
      `).join("");
}

/* =====================================
   DASHBOARD STATISTICS
===================================== */

async function loadDashboardStats() {
  const { data, error } = await sb
    .from("bookings")
    .select("deposit_amount,deposit_status,status")
    .range(0, 4999);

  if (error) return;

  const rows = data || [];

  const verified = rows.filter(x => x.deposit_status === "verified");
  const pending = rows.filter(x => x.deposit_status === "pending");
  const rejected = rows.filter(x => x.deposit_status === "rejected");

  $("statBookings").textContent = rows.length;

  $("statRevenue").textContent =
    verified.reduce((n, x) => n + Number(x.deposit_amount || 200), 0)
      .toLocaleString() + " ETB";

  $("statPending").textContent = pending.length;
  $("statApproved").textContent = verified.length;
  $("statRejected").textContent = rejected.length;
}

/* =====================================
   PACKAGES
===================================== */

async function loadPackagesAdmin() {
  const { data, error } = await sb
    .from("packages")
    .select("*")
    .order("sort_order");

  $("packagesList").innerHTML = error
    ? esc(error.message)
    : (data || []).map(x => `
        <p>
          <b>${esc(x.name)}</b>
          — ${x.photo_count} photos
          — ${x.video_count} videos
          — ${Number(x.price_etb).toLocaleString()} ETB
          — ${x.is_active ? "Active" : "Hidden"}

          <button onclick="editPackage('${x.id}')">Edit</button>

          <button onclick="togglePackage('${x.id}',${!x.is_active})">
            ${x.is_active ? "Hide" : "Show"}
          </button>
        </p>
      `).join("") || "No packages.";
}

window.editPackage = async id => {
  const { data, error } = await sb
    .from("packages")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    alert(error.message);
    return;
  }

  const f = $("packageForm");

  for (const k of ["name", "photo_count", "video_count", "price_etb"]) {
    f.elements[k].value = data[k];
  }

  f.dataset.editId = id;
};

window.togglePackage = async (id, v) => {
  const { error } = await sb
    .from("packages")
    .update({ is_active: v })
    .eq("id", id);

  if (error) alert(error.message);
  else await loadPackagesAdmin();
};

$("packageForm").onsubmit = async e => {
  e.preventDefault();

  const f = new FormData(e.currentTarget);

  const row = {
    name: f.get("name"),
    photo_count: Number(f.get("photo_count")),
    video_count: Number(f.get("video_count")),
    price_etb: Number(f.get("price_etb")),
    is_active: true
  };

  const id = e.currentTarget.dataset.editId;

  const result = id
    ? await sb.from("packages").update(row).eq("id", id)
    : await sb.from("packages").upsert(row, { onConflict: "name" });

  notice("packageStatus", result.error ? result.error.message : "Package saved.");

  if (!result.error) {
    e.currentTarget.reset();
    delete e.currentTarget.dataset.editId;
    await loadPackagesAdmin();
  }
};

/* =====================================
   CUSTOMERS
===================================== */

async function loadCustomers() {
  const { data, error } = await sb
    .from("bookings")
    .select("customer_name,phone,email,created_at,service,package_name")
    .order("created_at", { ascending: false })
    .range(0, 999);

  $("customersList").innerHTML = error
    ? esc(error.message)
    : `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <tr>
            <th>Customer</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Service</th>
            <th>Package</th>
            <th>Booking date</th>
          </tr>

          ${(data || []).map(x => `
            <tr>
              <td>${esc(x.customer_name)}</td>
              <td>${esc(x.phone)}</td>
              <td>${esc(x.email)}</td>
              <td>${esc(x.service)}</td>
              <td>${esc(x.package_name || "—")}</td>
              <td>${esc(x.created_at)}</td>
            </tr>
          `).join("")}
        </table>
      </div>`;
}

/* =====================================
   FINANCE
===================================== */

async function loadFinance() {
  const [
    { data: bookings, error: bErr },
    { data: expenses, error: eErr }
  ] = await Promise.all([
    sb.from("bookings").select("deposit_amount,deposit_status"),
    sb.from("expenses").select("*").order("expense_date", { ascending: false })
  ]);

  if (bErr || eErr) {
    $("financeSummary").textContent = (bErr || eErr).message;
    return;
  }

  const income = (bookings || [])
    .filter(x => x.deposit_status === "verified")
    .reduce((n, x) => n + Number(x.deposit_amount || 200), 0);

  const cost = (expenses || [])
    .reduce((n, x) => n + Number(x.amount_etb), 0);

  $("financeSummary").innerHTML = `
    <h3>Verified deposit income: ${income.toLocaleString()} ETB</h3>
    <h3>Total expenses: ${cost.toLocaleString()} ETB</h3>
    <h3>Balance: ${(income - cost).toLocaleString()} ETB</h3>`;

  $("expensesList").innerHTML = (expenses || []).map(x => `
    <p>
      ${esc(x.expense_date)}
      — ${esc(x.description)}
      — ${Number(x.amount_etb).toLocaleString()} ETB
      <button onclick="deleteExpense('${x.id}')">Delete</button>
    </p>
  `).join("") || "No expenses recorded.";
}

$("expenseForm").onsubmit = async e => {
  e.preventDefault();

  const f = new FormData(e.currentTarget);

  const { error } = await sb.from("expenses").insert({
    description: f.get("description"),
    amount_etb: Number(f.get("amount_etb")),
    expense_date:
      f.get("expense_date") || new Date().toISOString().slice(0, 10)
  });

  notice("expenseStatus", error ? error.message : "Expense saved.");

  if (!error) {
    e.currentTarget.reset();
    await loadFinance();
  }
};

window.deleteExpense = async id => {
  if (!confirm("Delete this expense?")) return;

  const { error } = await sb
    .from("expenses")
    .delete()
    .eq("id", id);

  if (error) alert(error.message);
  else await loadFinance();
};

/* =====================================
   WEBSITE SETTINGS
===================================== */

async function loadSettings() {
  const { data, error } = await sb
    .from("website_settings")
    .select("*");

  if (error) return;

  const vals = Object.fromEntries(
    (data || []).map(x => [x.setting_key, x.setting_value])
  );

  const f = $("settingsForm");

  for (const k of ["headline", "phone", "email", "location"]) {
    if (f.elements[k]) {
      f.elements[k].value = vals[k] || "";
    }
  }
}

$("settingsForm").onsubmit = async e => {
  e.preventDefault();

  const f = new FormData(e.currentTarget);

  const rows = ["headline", "phone", "email", "location"].map(k => ({
    setting_key: k,
    setting_value: f.get(k) || "",
    updated_at: new Date().toISOString()
  }));

  const { error } = await sb
    .from("website_settings")
    .upsert(rows, { onConflict: "setting_key" });

  notice("settingsStatus", error ? error.message : "Website settings saved.");
};

/* =====================================
   START
===================================== */

sessionCheck();
