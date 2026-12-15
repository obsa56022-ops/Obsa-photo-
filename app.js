const cfg = window.OBSA_CONFIG || {};

const configured =
    cfg.SUPABASE_URL?.startsWith("https://") &&
    cfg.SUPABASE_ANON_KEY &&
    cfg.SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";

const db = configured
    ? window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY
    )
    : null;


// ===============================
// WEBSITE INITIALIZATION
// ===============================

const yearElement = document.getElementById("year");

if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}


// MOBILE MENU

const menuBtn = document.getElementById("menuBtn");
const mainNav = document.getElementById("mainNav");

if (menuBtn && mainNav) {
    menuBtn.addEventListener("click", () => {
        mainNav.classList.toggle("open");
    });

    document.querySelectorAll("#mainNav a").forEach(a => {
        a.addEventListener("click", () => {
            mainNav.classList.remove("open");
        });
    });
}


// ===============================
// LANGUAGE SYSTEM
// ===============================

let currentLanguage = localStorage.getItem("obsa_language") || "om";

function setLanguage(language) {

    if (!["om", "am"].includes(language)) {
        return;
    }

    currentLanguage = language;

    localStorage.setItem("obsa_language", language);

    document.documentElement.lang = language;

    // Change text content
    document.querySelectorAll("[data-om][data-am]").forEach(element => {

        const translatedText = element.getAttribute(
            language === "om" ? "data-om" : "data-am"
        );

        if (translatedText !== null) {
            element.textContent = translatedText;
        }

    });

    // Change placeholders
    document.querySelectorAll("[data-placeholder-om][data-placeholder-am]")
        .forEach(element => {

            element.placeholder = element.getAttribute(
                language === "om"
                    ? "data-placeholder-om"
                    : "data-placeholder-am"
            );

        });

    // Change button active status
    document.querySelectorAll("[data-lang]").forEach(button => {

        const active = button.dataset.lang === language;

        button.classList.toggle("active", active);

        button.setAttribute("aria-pressed", active ? "true" : "false");

    });

}


// Language buttons

document.querySelectorAll("[data-lang]").forEach(button => {

    button.addEventListener("click", () => {
        setLanguage(button.dataset.lang);
    });

});


// ===============================
// SUPABASE PUBLIC CONTENT
// ===============================

async function loadPublicContent() {

    if (!db) return;

    try {

        // SERVICES

        const { data: services, error: serviceError } = await db
            .from("services")
            .select("*")
            .eq("is_active", true)
            .order("sort_order");

        if (!serviceError && services?.length) {

            const servicesGrid = document.getElementById("servicesGrid");

            if (servicesGrid) {

                servicesGrid.innerHTML = services.map(service => {

                    const serviceName =
                        currentLanguage === "am"
                            ? (service.name_am || service.name)
                            : (service.name_om || service.name);

                    const serviceDescription =
                        currentLanguage === "am"
                            ? (service.description_am || service.description)
                            : (service.description_om || service.description);

                    return `
                        <article class="service-card">

                            <span>${escapeHtml(service.icon || "📷")}</span>

                            <h3>${escapeHtml(serviceName)}</h3>

                            ${
                                serviceDescription
                                    ? `<small>${escapeHtml(serviceDescription)}</small>`
                                    : ""
                            }

                        </article>
                    `;

                }).join("");

            }

        }


        // GALLERY

        const { data: photos, error: galleryError } = await db
            .from("gallery")
            .select("*")
            .eq("is_published", true)
            .order("created_at", { ascending: false })
            .limit(12);

        if (!galleryError && photos?.length) {

            const galleryGrid = document.getElementById("galleryGrid");

            if (galleryGrid) {

                galleryGrid.innerHTML = photos.map(photo => {

                    const title =
                        currentLanguage === "am"
                            ? (photo.title_am || photo.title)
                            : (photo.title_om || photo.title);

                    return `
                        <img
                            src="${safeUrl(photo.image_url)}"
                            alt="${escapeHtml(title || "OBSA Photography gallery")}"
                            loading="lazy"
                        >
                    `;

                }).join("");

            }

        }

    } catch (error) {

        console.error("Public content loading error:", error);

    }

}


// ===============================
// SECURITY HELPERS
// ===============================

function escapeHtml(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[character]));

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


// ===============================
// FORM SUBMISSION
// ===============================

async function submitTo(table, form, statusId) {

    const status = document.getElementById(statusId);

    if (!status) return;

    status.textContent = "";

    if (!db) {

        status.textContent =
            "Website setup is not complete yet. Please configure Supabase.";

        return;

    }

    const values = Object.fromEntries(
        new FormData(form).entries()
    );

    try {

        const { error } = await db
            .from(table)
            .insert(values);

        if (error) {

            console.error(error);

            status.textContent =
                "Could not send. Please try again or contact us by phone.";

            return;

        }

        status.textContent =
            currentLanguage === "am"
                ? "እናመሰግናለን! ጥያቄዎ ተልኳል።"
                : "Galatoomaa! Ergaan keessan ergameera.";

        form.reset();

    } catch (error) {

        console.error(error);

        status.textContent =
            "Could not send. Please try again.";

    }

}


// BOOKING FORM

const bookingForm = document.getElementById("bookingForm");

if (bookingForm) {

    bookingForm.addEventListener("submit", event => {

        event.preventDefault();

        submitTo(
            "bookings",
            event.currentTarget,
            "bookingStatus"
        );

    });

}


// CONTACT FORM

const messageForm = document.getElementById("messageForm");

if (messageForm) {

    messageForm.addEventListener("submit", event => {

        event.preventDefault();

        submitTo(
            "messages",
            event.currentTarget,
            "messageStatus"
        );

    });

}


// ===============================
// START WEBSITE
// ===============================

setLanguage(currentLanguage);

loadPublicContent()
