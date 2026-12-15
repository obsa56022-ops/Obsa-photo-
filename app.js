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


// =============================
// LANGUAGE SYSTEM
// =============================

let currentLanguage =
    localStorage.getItem("obsa_language") || "om";

function setLanguage(language) {

    if (!["om", "en", "am"].includes(language)) {
        return;
    }

    currentLanguage = language;

    localStorage.setItem("obsa_language", language);

    document.documentElement.lang = language;

    // Translate all HTML text
    document.querySelectorAll("[data-om][data-en][data-am]")
        .forEach(element => {

            const translation = element.getAttribute(
                "data-" + language
            );

            if (translation !== null) {
                element.textContent = translation;
            }

        });

    // Translate placeholders
    document.querySelectorAll(
        "[data-placeholder-om][data-placeholder-en][data-placeholder-am]"
    ).forEach(element => {

        element.placeholder =
            element.getAttribute("data-placeholder-" + language);

    });

    // Update active language button
    document.querySelectorAll("[data-lang]").forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.lang === language
        );

    });

}


// Language buttons
document.querySelectorAll("[data-lang]").forEach(button => {

    button.addEventListener("click", function () {

        setLanguage(this.dataset.lang);

    });

});


// =============================
// YEAR
// =============================

const year = document.getElementById("year");

if (year) {
    year.textContent = new Date().getFullYear();
}


// =============================
// MOBILE MENU
// =============================

const menuBtn = document.getElementById("menuBtn");
const mainNav = document.getElementById("mainNav");

if (menuBtn && mainNav) {

    menuBtn.addEventListener("click", () => {
        mainNav.classList.toggle("open");
    });

    document.querySelectorAll("#mainNav a").forEach(link => {

        link.addEventListener("click", () => {
            mainNav.classList.remove("open");
        });

    });

}


// =============================
// SECURITY FUNCTIONS
// =============================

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


// =============================
// LOAD PUBLIC CONTENT
// =============================

async function loadPublicContent() {

    if (!db) return;

    try {

        // SERVICES
        const { data: services, error: serviceError } =
            await db.from("services")
                .select("*")
                .eq("is_active", true)
                .order("sort_order");

        if (!serviceError && services?.length) {

            const grid = document.getElementById("servicesGrid");

            if (grid) {

                grid.innerHTML = services.map(service => {

                    let name = service.name;
                    let description = service.description;

                    if (currentLanguage === "om") {
                        name = service.name_om || name;
                        description = service.description_om || description;
                    }

                    if (currentLanguage === "am") {
                        name = service.name_am || name;
                        description = service.description_am || description;
                    }

                    return `
                        <article class="service-card">
                            <span>${escapeHtml(service.icon || "📷")}</span>
                            <h3>${escapeHtml(name)}</h3>
                            ${
                                description
                                    ? `<small>${escapeHtml(description)}</small>`
                                    : ""
                            }
                        </article>
                    `;

                }).join("");

            }

        }


        // GALLERY
        const { data: photos, error: galleryError } =
            await db.from("gallery")
                .select("*")
                .eq("is_published", true)
                .order("created_at", { ascending: false })
                .limit(12);

        if (!galleryError && photos?.length) {

            const gallery = document.getElementById("galleryGrid");

            if (gallery) {

                gallery.innerHTML = photos.map(photo => {

                    return `
                        <img
                            src="${safeUrl(photo.image_url)}"
                            alt="${escapeHtml(photo.title || "OBSA PICTURE")}"
                            loading="lazy"
                        >
                    `;

                }).join("");

            }

        }

    } catch (error) {

        console.error("Content loading error:", error);

    }

}


// =============================
// FORM SUBMISSION
// =============================

async function submitTo(table, form, statusId) {

    const status = document.getElementById(statusId);

    if (!status) return;

    status.textContent = "";

    if (!db) {

        status.textContent =
            "Website setup is not complete. Please configure Supabase.";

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
                "Could not send. Please try again or contact us.";

            return;

        }

        status.textContent =
            currentLanguage === "am"
                ? "እናመሰግናለን! ጥያቄዎ ተልኳል።"
                : currentLanguage === "en"
                    ? "Thank you! Your request has been sent."
                    : "Galatoomaa! Gaaffiin keessan ergameera.";

        form.reset();

    } catch (error) {

        console.error(error);

        status.textContent = "Something went wrong.";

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


// =============================
// START WEBSITE
// =============================

setLanguage(currentLanguage);

loadPublicContent();
