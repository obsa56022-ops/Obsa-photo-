OBSA PHOTOGRAPHY — admin.js

// =====================================
// OBSA PHOTOGRAPHY - ADMIN JAVASCRIPT
// =====================================

const c = window.OBSA_CONFIG || {};

const ready =
  c.SUPABASE_URL?.startsWith("https://") &&
  c.SUPABASE_ANON_KEY &&
  c.SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";

const sb =
  ready && window.supabase
    ? window.supabase.createClient(
        c.SUPABASE_URL,
        c.SUPABASE_ANON_KEY
      )
    : null;

const $ = id => document.getElementById(id);

// =====================================
// HELPERS
// =====================================

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function notice(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

// =====================================
// ADMIN ACCOUNT VERIFICATION
// =====================================

async function verifyAdmin(user) {
  if (!sb || !user || !user.email) {
    return {
      allowed: false,
      message: "Account kee mirkaneessuu hin dandeenye."
    };
  }

  const { data, error } = await sb
    .from("admin_users")
    .select("email")
    .eq("email", user.email)
    .maybeSingle();

  if (error) {
    return {
      allowed: false,
      message:
        "Admin account mirkaneessuu irratti rakkoon uumame: " +
        error.message
    };
  }

  if (!data) {
    return {
      allowed: false,
      message:
        "Account kana admin_users keessatti hin arganne. " +
        "Admin account kee database keessatti mirkaneessi."
    };
  }

  return { allowed: true };
}

// =====================================
// SESSION CHECK
// =====================================

async function sessionCheck() {
  if (!sb) {
    notice(
      "loginStatus",
      "Supabase URL fi anon key config.js keessatti sirreessi."
    );
    return;
  }

  const { data, error } = await sb.auth.getSession();

  if (error) {
    notice("loginStatus", error.message);
    return;
  }

  if (!data.session) {
    $("loginPanel")?.classList.remove("hidden");
    $("dashboard")?.classList.add("hidden");
    return;
  }

  const result = await verifyAdmin(data.session.user);

  if (!result.allowed) {
    notice("loginStatus", result.message);
    await sb.auth.signOut();
    $("loginPanel")?.classList.remove("hidden");
    $("dashboard")?.classList.add("hidden");
    return;
  }

  await showDashboard(data.session.user);
}

// =====================================
// ADMIN DASHBOARD
// =====================================

async function showDashboard(user) {
  $("loginPanel")?.classList.add("hidden");
  $("dashboard")?.classList.remove("hidden");

  if ($("adminEmail")) {
    $("adminEmail").textContent = user.email || "";
  }

  await Promise.allSettled([
    loadBookings(),
    loadGallery(),
    loadServices(),
    loadMessages()
  ]);
}

// =====================================
// LOGIN
// =====================================

$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!sb) {
    notice("loginStatus", "Supabase configuration sirreessi.");
    return;
  }

  const form = new FormData(e.currentTarget);
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");

  const button = e.currentTarget.querySelector(
    '[type="submit"]'
  );

  if (!email || !password) {
    notice("loginStatus", "Email fi password guuti.");
    return;
  }

  if (button) button.disabled = true;

  notice("loginStatus", "Login gochaa jira...");

  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      notice("loginStatus", "Login hin milkoofne: " + error.message);
      return;
    }

    const result = await verifyAdmin(data.user);

    if (!result.allowed) {
      notice("loginStatus", result.message);
      await sb.auth.signOut();
      return;
    }

    notice("loginStatus", "");
    await showDashboard(data.user);

  } catch (error) {
    notice(
      "loginStatus",
      "Dogoggora: " + error.message
    );
  } finally {
    if (button) button.disabled = false;
  }
});

// =====================================
// LOGOUT
// =====================================

if ($("logoutBtn")) {
  $("logoutBtn").onclick = async () => {
    if (sb) {
      await sb.auth.signOut();
    }

    location.reload();
  };
}

// =====================================
// DASHBOARD TABS
// =====================================

document.querySelectorAll("[data-tab]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    ["bookings", "gallery", "services", "messages"].forEach(tab => {
      $("tab-" + tab)?.classList.toggle(
        "hidden",
        tab !== button.dataset.tab
      );
    });
  });
});

// =====================================
// BOOKINGS - LOAD
// =====================================

async function loadBookings() {
  if (!sb || !$("bookingsList")) return;

  const { data, error } = await sb
    .from("bookings")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("bookingsList").textContent = error.message;
    return;
  }

  $("bookingsList").innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Service</th>
            <th>Date</th>
            <th>Phone</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${(data || []).map(item => `
            <tr>
              <td>${esc(item.customer_name)}</td>
              <td>${esc(item.service)}</td>
              <td>${esc(item.event_date || "")}</td>
              <td>${esc(item.phone)}</td>
              <td>${esc(item.status)}</td>
              <td>
                <button type="button"
                  onclick="setBookingStatus('${esc(item.id)}','confirmed')">
                  Confirm
                </button>

                <button type="button"
                  onclick="setBookingStatus('${esc(item.id)}','completed')">
                  Done
                </button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

// =====================================
// BOOKINGS - UPDATE STATUS
// =====================================

window.setBookingStatus = async (id, status) => {
  if (!sb) return;

  const { error } = await sb
    .from("bookings")
    .update({ status })
    .eq("id", id);

  if (error) {
    alert(error.message);
  } else {
    await loadBookings();
  }
};

// =====================================
// GALLERY - LOAD IMAGES
// =====================================

async function loadGallery() {
  if (!sb || !$("galleryList")) return;

  const { data, error } = await sb
    .from("gallery")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("galleryList").textContent = error.message;
    return;
  }

  $("galleryList").innerHTML = (data || []).map(item => `
    <div class="gallery-admin-item">
      <img
        src="${esc(item.image_url)}"
        alt="${esc(item.title)}"
        loading="lazy"
        style="width:150px;height:120px;object-fit:cover;"
      >

      <span>${esc(item.title)}</span>

      <button
        type="button"
        onclick="deleteGallery('${esc(item.id)}')">
        Delete
      </button>
    </div>
  `).join("");
}

// =====================================
// GALLERY - DELETE IMAGE
// =====================================

window.deleteGallery = async id => {
  if (!sb) return;

  if (!confirm("Suuraa kana haquu barbaaddaa?")) return;

  const { data: item, error: findError } = await sb
    .from("gallery")
    .select("storage_path")
    .eq("id", id)
    .single();

  if (findError) {
    alert("Suuraa argachuu hin dandeenye: " + findError.message);
    return;
  }

  const { error: dbError } = await sb
    .from("gallery")
    .delete()
    .eq("id", id);

  if (dbError) {
    alert("Database: " + dbError.message);
    return;
  }

  if (item?.storage_path) {
    const { error: storageError } = await sb.storage
      .from("gallery-images")
      .remove([item.storage_path]);

    if (storageError) {
      alert(
        "Database irraa haqame, Storage irraa garuu hin haqamne: " +
        storageError.message
      );
    }
  }

  await loadGallery();
};

// =====================================
// GALLERY - MULTIPLE IMAGE UPLOAD
// =====================================

const galleryForm = $("galleryForm");

if (galleryForm) {
  galleryForm.addEventListener("submit", async e => {
    e.preventDefault();

    if (!sb) {
      notice("galleryStatus", "Supabase configuration hin guutamne.");
      return;
    }

    const form = e.currentTarget;
    const formData = new FormData(form);

    const files = Array.from(formData.getAll("image"))
      .filter(file => file instanceof File && file.size > 0);

    const title = String(
      formData.get("title") || ""
    ).trim();

    const button = form.querySelector('[type="submit"]');

    if (!title) {
      notice("galleryStatus", "Maqaa suuraa guuti.");
      return;
    }

    if (files.length === 0) {
      notice("galleryStatus", "Suuraawwan filadhu.");
      return;
    }

    const maxSize = 10 * 1024 * 1024;
    const successFiles = [];
    const failedFiles = [];

    if (button) button.disabled = true;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        notice(
          "galleryStatus",
          `Suuraa ${i + 1}/${files.length} upload gochaa jira: ${file.name}`
        );

        if (!file.type.startsWith("image/")) {
          failedFiles.push(file.name + ": Faayila suuraa miti.");
          continue;
        }

        if (file.size > maxSize) {
          failedFiles.push(
            file.name + ": Suuraan 10 MB ol ta'uu hin qabu."
          );
          continue;
        }

        const safeName = file.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        );

        const path =
          `${Date.now()}-${i}-${safeName}`;

        // UPLOAD TO STORAGE

        let uploadResult;

        try {
          uploadResult = await Promise.race([
            sb.storage
              .from("gallery-images")
              .upload(path, file, {
                upsert: false,
                contentType: file.type,
                cacheControl: "3600"
              }),

            new Promise((_, reject) => {
              setTimeout(() => {
                reject(
                  new Error(
                    "Upload yeroo isaa darbe. Network fi Storage ilaali."
                  )
                );
              }, 60000);
            })
          ]);

        } catch (uploadException) {
          failedFiles.push(
            file.name + ": " + uploadException.message
          );
          continue;
        }

        if (uploadResult.error) {
          failedFiles.push(
            file.name + ": Storage - " +
            uploadResult.error.message
          );
          continue;
        }

        // GET PUBLIC URL

        const { data: urlData } = sb.storage
          .from("gallery-images")
          .getPublicUrl(path);

        const publicUrl = urlData?.publicUrl;

        if (!publicUrl) {
          failedFiles.push(
            file.name + ": Public URL argachuu hin dandeenye."
          );
          continue;
        }

        // SAVE TO DATABASE

        const { error: insertError } = await sb
          .from("gallery")
          .insert({
            title: title,
            image_url: publicUrl,
            storage_path: path,
            is_published: true
          });

        if (insertError) {
          // Remove uploaded file if database insert fails.
          await sb.storage
            .from("gallery-images")
            .remove([path]);

          failedFiles.push(
            file.name + ": Database - " +
            insertError.message
          );

          continue;
        }

        successFiles.push(file.name);
      }

      await loadGallery();

      if (failedFiles.length === 0) {
        form.reset();

        notice(
          "galleryStatus",
          `Milkaa'e! Suuraa ${successFiles.length} upload ta'eera.`
        );

      } else {
        notice(
          "galleryStatus",
          `Milkaa'e: ${successFiles.length}. Rakkoo: ${failedFiles.join(" | ")}`
        );
      }

    } catch (error) {
      notice(
        "galleryStatus",
        "Dogoggora: " + error.message
      );

    } finally {
      if (button) button.disabled = false;
    }
  });
}

// =====================================
// SERVICES - LOAD
// =====================================

async function loadServices() {
  if (!sb || !$("servicesList")) return;

  const { data, error } = await sb
    .from("services")
    .select("*")
    .order("sort_order");

  if (error) {
    $("servicesList").textContent = error.message;
    return;
  }

  $("servicesList").innerHTML = (data || []).map(item => `
    <div class="service-admin-item">
      <p>
        ${esc(item.icon)}
        ${esc(item.name)}
        — ${item.is_active ? "Active" : "Hidden"}
      </p>

      <button
        type="button"
        onclick="toggleService('${esc(item.id)}',${!item.is_active})">
        Toggle
      </button>

      <button
        type="button"
        onclick="removeService('${esc(item.id)}')">
        Delete
      </button>
    </div>
  `).join("");
}

// =====================================
// SERVICES - UPDATE
// =====================================

window.toggleService = async (id, value) => {
  if (!sb) return;

  const { error } = await sb
    .from("services")
    .update({ is_active: value })
    .eq("id", id);

  if (error) {
    alert(error.message);
  }

  await loadServices();
};

// =====================================
// SERVICES - DELETE
// =====================================

window.removeService = async id => {
  if (!sb) return;

  if (!confirm("Service kana haquu barbaaddaa?")) return;

  const { error } = await sb
    .from("services")
    .delete()
    .eq("id", id);

  if (error) {
    alert(error.message);
  }

  await loadServices();
};

// =====================================
// SERVICES - ADD
// =====================================

$("serviceForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!sb) return;

  const form = e.currentTarget;
  const formData = new FormData(form);

  const { error } = await sb
    .from("services")
    .insert({
      name: formData.get("name"),
      icon: formData.get("icon"),
      description: formData.get("description")
    });

  notice(
    "serviceStatus",
    error
      ? error.message
      : "Service added successfully."
  );

  if (!error) {
    form.reset();
    await loadServices();
  }
});

// =====================================
// CUSTOMER MESSAGES
// =====================================

async function loadMessages() {
  if (!sb || !$("messagesList")) return;

  const { data, error } = await sb
    .from("messages")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("messagesList").textContent = error.message;
    return;
  }

  $("messagesList").innerHTML = (data || []).map(item => `
    <div class="message-admin-item">
      <strong>
        ${esc(item.name)}
        (${esc(item.email || "")})
      </strong>

      <p>${esc(item.message)}</p>

      <small>${esc(item.created_at)}</small>

      <hr>
    </div>
  `).join("");
}

// =====================================
// START ADMIN
// =====================================

sessionCheck();
