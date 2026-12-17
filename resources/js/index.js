(function () {
  "use strict";

  const RSS_TO_JSON = "https://api.rss2json.com/v1/api.json?rss_url=";
  const CATEGORY_NAMES = ["Politics", "Space", "Sports"];
  const accordion = document.getElementById("news-accordion");
  const status = document.getElementById("feed-status");
  const feeds = Array.isArray(window.magazines) ? window.magazines : [];

  function textOnly(value) {
    const node = document.createElement("div");
    node.innerHTML = value || "";
    return (node.textContent || node.innerText || "").replace(/\s+/g, " ").trim();
  }

  function getImage(item) {
    if (item.thumbnail) return item.thumbnail;
    if (item.enclosure && item.enclosure.link) return item.enclosure.link;
    const html = [item.description, item.content].filter(Boolean).join(" ");
    const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    return match ? match[1] : "";
  }

  function escapeAttribute(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function getArticleImage(item) {
    const image = getImage(item);
    if (image) {
      return `<a href="${escapeAttribute(item.link)}" target="_blank" rel="noopener noreferrer"><img src="${escapeAttribute(image)}" alt="${escapeAttribute(textOnly(item.title))}" class="card-img-top" loading="lazy"></a>`;
    }
    // Keep the required image element in the card even when a publisher omits a thumbnail.
    return `<a href="${escapeAttribute(item.link)}" target="_blank" rel="noopener noreferrer"><img src="https://placehold.co/1200x600/e9ecef/6c757d?text=Crio+News+Feed" alt="${escapeAttribute(textOnly(item.title))}" class="card-img-top" loading="lazy"></a>`;
  }

  function renderCard(item, index) {
    const title = textOnly(item.title) || "News update";
    const description = textOnly(item.description || item.content || "");
    const shortDescription = description.length > 280 ? `${description.slice(0, 277)}...` : description;
    const author = textOnly(item.author || "Crio News Feed");
    const dateValue = item.pubDate ? new Date(item.pubDate) : null;
    const date = dateValue && !Number.isNaN(dateValue.getTime())
      ? dateValue.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" })
      : "";
    const link = item.link || "#";

    return `<article class="card news-card ${index === 0 ? "is-active" : ""}">
      ${getArticleImage({ ...item, link })}
      <div class="card-body">
        <h2 class="card-title">${title}</h2>
        <p class="article-meta">${author}${date ? ` <span aria-hidden="true">•</span> ${date}` : ""}</p>
        <p class="card-text">${shortDescription}</p>
      </div>
    </article>`;
  }

  function renderCategory(items, index) {
    const collapseId = `news-category-${index}`;
    const headingId = `news-heading-${index}`;
    const category = CATEGORY_NAMES[index] || `News ${index + 1}`;
    const articles = items.slice(0, 10);
    while (articles.length < 10) {
      articles.push({
        title: "More stories coming soon",
        description: "There are no additional stories available in this feed right now.",
        link: "#",
        thumbnail: ""
      });
    }

    return `<div class="accordion-item news-accordion-item">
      <h2 class="accordion-header" id="${headingId}">
        <button class="accordion-button ${index === 0 ? "" : "collapsed"}" type="button"
          data-bs-toggle="collapse" data-bs-target="#${collapseId}"
          aria-expanded="${index === 0 ? "true" : "false"}" aria-controls="${collapseId}">
          ${category}
        </button>
      </h2>
      <div id="${collapseId}" class="accordion-collapse collapse ${index === 0 ? "show" : ""}"
        aria-labelledby="${headingId}" data-bs-parent="#news-accordion">
        <button class="carousel-arrow carousel-prev" type="button" aria-label="Previous ${category} article" data-direction="previous">‹</button>
        ${articles.map((article, articleIndex) => renderCard(article, articleIndex)).join("")}
        <button class="carousel-arrow carousel-next" type="button" aria-label="Next ${category} article" data-direction="next">›</button>
      </div>
    </div>`;
  }

  async function loadFeed(url) {
    const response = await fetch(`${RSS_TO_JSON}${encodeURIComponent(url)}`);
    if (!response.ok) throw new Error(`RSS request failed: ${response.status}`);
    const result = await response.json();
    if (result.status !== "ok" || !Array.isArray(result.items)) {
      throw new Error(result.message || "Invalid RSS response");
    }
    return result.items;
  }

  function bindCarouselControls() {
    document.querySelectorAll(".accordion-collapse").forEach((panel) => {
      const cards = Array.from(panel.querySelectorAll(":scope > .news-card"));
      const previousButton = panel.querySelector(".carousel-prev");
      const nextButton = panel.querySelector(".carousel-next");

      function showCard(index) {
        cards.forEach((card, cardIndex) => {
          const isActive = cardIndex === index;
          card.classList.toggle("is-active", isActive);
          card.setAttribute("aria-hidden", String(!isActive));
        });

        // The first card has no previous item. After moving forward,
        // show the previous arrow as in the Crio desktop/mobile reference.
        if (previousButton) {
          previousButton.hidden = index === 0;
        }
        if (nextButton) {
          nextButton.hidden = false;
        }
      }

      showCard(Math.max(0, cards.findIndex((card) => card.classList.contains("is-active"))));

      panel.querySelectorAll(".carousel-arrow").forEach((button) => {
        button.addEventListener("click", () => {
          if (!cards.length) return;
          const activeIndex = cards.findIndex((card) => card.classList.contains("is-active"));
          const current = activeIndex < 0 ? 0 : activeIndex;
          const direction = button.dataset.direction === "next" ? 1 : -1;
          const next = (current + direction + cards.length) % cards.length;
          showCard(next);
        });
      });
    });
  }

  async function init() {
    if (!feeds.length) {
      status.textContent = "No news feeds are configured.";
      return;
    }

    const results = await Promise.all(feeds.slice(0, 3).map(async (url) => {
      try {
        return await loadFeed(url);
      } catch (error) {
        console.error("Unable to load news feed:", error);
        return [];
      }
    }));

    accordion.innerHTML = results.map(renderCategory).join("");
    bindCarouselControls();
    if (results.every((items) => items.length === 0)) {
      status.textContent = "News feeds are temporarily unavailable. Please refresh to try again.";
    }
  }

  init();
})();
