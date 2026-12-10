(() => {
  const STORAGE_KEY = "campus_notices_v1";

  const form = document.querySelector("#submit form");
  const main = document.querySelector("main");

  if (!form || !main) return;

  // Ensure #notices anchor works smoothly if not already set on <main>
  if (!main.id) {
    main.id = "notices";
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;

    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const dateObj = new Date(year, month, day);

    if (Number.isNaN(dateObj.getTime())) return isoDate;

    return dateObj.toLocaleDateString("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function getSavedNotices() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveNotices(notices) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notices));
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }

  function createNoticeElement(notice, { removable = false, onRemove = null } = {}) {
    const article = document.createElement("article");
    article.className = "notice";
    if (notice.category) {
      article.dataset.category = notice.category;
    }

    const heading = document.createElement("h2");
    heading.textContent = notice.title;
    article.appendChild(heading);

    const metaParts = [];
    if (notice.category) {
      metaParts.push(
        `Category: ${notice.category.charAt(0).toUpperCase() + notice.category.slice(1)}`
      );
    }
    if (notice.date) {
      metaParts.push(`Date: ${formatDisplayDate(notice.date)}`);
    }
    if (notice.email) {
      metaParts.push(`Posted by: ${notice.email}`);
    }

    if (metaParts.length > 0) {
      const meta = document.createElement("p");
      meta.className = "notice-meta";
      meta.textContent = metaParts.join(" · ");
      article.appendChild(meta);
    }

    const body = document.createElement("p");
    body.textContent = notice.message;
    article.appendChild(body);

    if (removable && typeof onRemove === "function") {
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "remove-notice";
      removeBtn.textContent = "Remove";
      removeBtn.setAttribute("aria-label", `Remove notice: ${notice.title}`);
      removeBtn.addEventListener("click", () => {
        article.remove();
        onRemove(notice.id);
      });
      article.appendChild(removeBtn);
    }

    return article;
  }

  function removeSavedNotice(id) {
    const updated = getSavedNotices().filter((item) => item.id !== id);
    saveNotices(updated);
  }

  // Restore previously posted notices on load
  const existingSaved = getSavedNotices();
  existingSaved
    .slice()
    .reverse()
    .forEach((notice) => {
      const el = createNoticeElement(notice, {
        removable: true,
        onRemove: removeSavedNotice,
      });
      main.prepend(el);
    });

  // Handle new notice submissions
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!form.reportValidity()) return;

    const titleInput = form.querySelector("#title");
    const categorySelect = form.querySelector("#category");
    const dateInput = form.querySelector("#date");
    const messageTextarea = form.querySelector("#message");
    const emailInput = form.querySelector("#email");

    const title = titleInput ? titleInput.value.trim() : "";
    const category = categorySelect ? categorySelect.value : "general";
    const date = dateInput ? dateInput.value : "";
    const message = messageTextarea ? messageTextarea.value.trim() : "";
    const email = emailInput ? emailInput.value.trim() : "";

    if (!title || !message || !email) return;

    const newNotice = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      category,
      date,
      message,
      email,
    };

    const updated = [newNotice, ...getSavedNotices()];
    saveNotices(updated);

    const article = createNoticeElement(newNotice, {
      removable: true,
      onRemove: removeSavedNotice,
    });
    main.prepend(article);

    form.reset();
    titleInput?.focus();
    article.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
})();