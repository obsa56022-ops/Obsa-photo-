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
  const el = $(id);
  if (el) el.textContent = msg;
}

// LOGIN SESSION
async function sessionCheck() {
  if (!sb) {
    notice("loginStatus", "Supabase URL fi anon key config.js keessatti sirreessi.");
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

// ADMIN DASHBOARD
async function showDashboard(user) {
  $("loginPanel")?.classList.add("hidden");
  $("dashboard")?.classList.remove("hidden");

  if ($("adminEmail")) {
    $("adminEmail").textContent = user.email || "";
  }

  await Promise.all([
    loadBookings(),
    loadGallery(),
    loadServices(),
    loadMessages()
  ]);
}

// LOGIN FORM
$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!sb) {
    notice("loginStatus", "Supabase configuration sirreessi.");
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

  notice("loginStatus", "");
  await showDashboard(data.user);
});

// LOGOUT
if ($("logoutBtn")) {
  $("logoutBtn").onclick = async () => {
    if (sb) await sb.auth.signOut();
    location.reload();
  };
}

// DASHBOARD TABS
document.querySelectorAll("[data-tab]").forEach(button => {
  button.onclick = () => {
    document.querySelectorAll("[data-tab]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    ["bookings", "gallery", "services", "messages"].forEach(tab => {
      $("tab-" + tab)?.classList.toggle(
        "hidden",
        tab !== button.dataset.tab
      );
    });
  };
});

// BOOKINGS
async function loadBookings() {
  if (!sb) return;

  const { data, error } = await sb
    .from("bookings")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("bookingsList").innerHTML = esc(error.message);
    return;
  }

  $("bookingsList").innerHTML = `
    <table class="admin-table">
      <tr>
        <th>Name</th>
        <th>Service</th>
        <th>Date</th>
        <th>Phone</th>
        <th>Status</th>
        <th>Action</th>
      </tr>

      ${(data || []).map(x => `
        <tr>
          <td>${esc(x.customer_name)}</td>
          <td>${esc(x.service)}</td>
          <td>${esc(x.event_date || "")}</td>
          <td>${esc(x.phone)}</td>
          <td>${esc(x.status)}</td>
          <td>
            <button onclick="setBookingStatus('${x.id}','confirmed')">
              Confirm
            </button>
            <button onclick="setBookingStatus('${x.id}','completed')">
              Done
            </button>
          </td>
        </tr>
      `).join("")}
    </table>
  `;
}

window.setBookingStatus = async (id, status) => {
  const { error } = await sb
    .from("bookings")
    .update({ status })
    .eq("id", id);

  if (error) {
    alert(error.message);
  } else {
    loadBookings();
  }
};

// GALLERY
async function loadGallery() {
  if (!sb) return;

  const { data, error } = await sb
    .from("gallery")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("galleryList").innerHTML = esc(error.message);
    return;
  }

  $("galleryList").innerHTML = (data || []).map(x => `
    <div class="gallery-admin-item">
      <img
        src="${esc(x.image_url)}"
        alt="${esc(x.title)}"
        style="width:100px;height:80px;object-fit:cover;"
      >

      <span>${esc(x.title)}</span>

      <button onclick="deleteGallery('${x.id}','${esc(x.storage_path || "")}')">
        Delete
      </button>
    </div>
  `).join("");
}

// DELETE GALLERY IMAGE
window.deleteGallery = async (id, path) => {
  if (!confirm("Suuraa kana haquu barbaaddaa?")) return;

  const { error: dbError } = await sb
    .from("gallery")
    .delete()
    .eq("id", id);

  if (dbError) {
    alert(dbError.message);
    return;
  }

  if (path) {
    const { error: storageError } = await sb
      .storage
      .from("gallery-images")
      .remove([path]);

    if (storageError) {
      alert("Gallery database irraa haqame, garuu storage irraa haqamuu hin dandeenye: " + storageError.message);
    }
  }

  await loadGallery();
};

// UPLOAD GALLERY IMAGE
$("galleryForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!sb) {
    notice("galleryStatus", "Supabase configuration hin guutamne.");
    return;
  }

  const f = new FormData(e.currentTarget);
  const file = f.get("image");
  const title = f.get("title");

  if (!file || !file.name || file.size === 0) {
    notice("galleryStatus", "Maaloo suuraa filadhu.");
    return;
  }

  if (!title || !String(title).trim()) {
    notice("galleryStatus", "Maqaa suuraa guuti.");
    return;
  }

  if (!file.type.startsWith("image/")) {
    notice("galleryStatus", "Faayila suuraa qofa filadhu.");
    return;
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${Date.now()}-${safeName}`;

  notice("galleryStatus", "Suuraa upload gochaa jira...");

  // UPLOAD TO THE EXISTING BUCKET
  const { error: uploadError } = await sb
    .storage
    .from("gallery-images")
    .upload(path, file, {
      upsert: false,
      contentType: file.type
    });

  if (uploadError) {
    notice("galleryStatus", "Upload hin milkoofne: " + uploadError.message);
    return;
  }

  // GET PUBLIC IMAGE URL
  const { data: urlData } = sb
    .storage
    .from("gallery-images")
    .getPublicUrl(path);

  // SAVE IMAGE INFORMATION IN DATABASE
  const { error: insertError } = await sb
    .from("gallery")
    .insert({
      title: String(title).trim(),
      image_url: urlData.publicUrl,
      storage_path: path,
      is_published: true
    });

  if (insertError) {
    notice(
      "galleryStatus",
      "Suuraan Storage keessa olkaa'ameera, garuu database keessatti galmaa'uu hin dandeenye: " + insertError.message
    );
    return;
  }

  e.currentTarget.reset();

  notice("galleryStatus", "Suuraan milkaa'inaan upload ta'eera!");

  await loadGallery();
});

// SERVICES
async function loadServices() {
  if (!sb) return;

  const { data, error } = await sb
    .from("services")
    .select("*")
    .order("sort_order");

  if (error) {
    $("servicesList").innerHTML = esc(error.message);
    return;
  }

  $("servicesList").innerHTML = (data || []).map(x => `
    <p>
      ${esc(x.icon)}
      ${esc(x.name)}
      — ${x.is_active ? "Active" : "Hidden"}

      <button onclick="toggleService('${x.id}',${!x.is_active})">
        Toggle
      </button>

      <button onclick="removeService('${x.id}')">
        Delete
      </button>
    </p>
  `).join("");
}

window.toggleService = async (id, value) => {
  const { error } = await sb
    .from("services")
    .update({ is_active: value })
    .eq("id", id);

  if (error) alert(error.message);

  await loadServices();
};

window.removeService = async id => {
  if (!confirm("Service kana haquu barbaaddaa?")) return;

  const { error } = await sb
    .from("services")
    .delete()
    .eq("id", id);

  if (error) alert(error.message);

  await loadServices();
};

$("serviceForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  const f = new FormData(e.currentTarget);

  const { error } = await sb
    .from("services")
    .insert({
      name: f.get("name"),
      icon: f.get("icon"),
      description: f.get("description")
    });

  notice(
    "serviceStatus",
    error ? error.message : "Service added successfully."
  );

  if (!error) {
    e.currentTarget.reset();
    await loadServices();
  }
});

// CUSTOMER MESSAGES
async function loadMessages() {
  if (!sb) return;

  const { data, error } = await sb
    .from("messages")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("messagesList").innerHTML = esc(error.message);
    return;
  }

  $("messagesList").innerHTML = (data || []).map(x => `
    <div>
      <b>${esc(x.name)}</b>
      (${esc(x.email || "")})

      <p>${esc(x.message)}</p>

      <small>${esc(x.created_at)}</small>
      <hr>
    </div>
  `).join("");
}

// START
sessionCheck();
