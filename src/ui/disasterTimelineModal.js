import { escapeHtmlPadded as escapeHtml } from "../utils/html.js";
import {
  DISASTER_TIMELINE_CATEGORIES,
  DISASTER_TIMELINE_EVENTS,
  filterDisasterTimelineEvents,
  formatDisasterTimelineDate
} from "../domain/disasterTimeline.js";

let initialized = false;
let previouslyFocused = null;

const CATEGORY_LABELS = Object.fromEntries(
  DISASTER_TIMELINE_CATEGORIES.map((category) => [category.id, category.label])
);

export function setupDisasterTimelineModal() {
  if (initialized) return;
  initialized = true;

  const button = document.getElementById("disaster-timeline-button");
  const modal = document.getElementById("disaster-timeline-modal");
  if (!button || !modal) return;

  button.addEventListener("click", openDisasterTimelineModal);
  modal.addEventListener("click", handleModalClick);
  modal.querySelector("#disaster-timeline-search")?.addEventListener("input", renderDisasterTimeline);
  modal.querySelectorAll(".disaster-timeline-selects select").forEach((select) => {
    select.addEventListener("change", renderDisasterTimeline);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) closeDisasterTimelineModal();
  });

  renderDisasterTimeline();
}

export function openDisasterTimelineModal() {
  const modal = document.getElementById("disaster-timeline-modal");
  if (!modal) return;
  previouslyFocused = document.activeElement;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  document.getElementById("disaster-timeline-button")?.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => modal.querySelector("[data-disaster-timeline-close]")?.focus());
}

export function closeDisasterTimelineModal() {
  const modal = document.getElementById("disaster-timeline-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.getElementById("disaster-timeline-button")?.setAttribute("aria-expanded", "false");
  if (![...document.querySelectorAll(".warning-modal:not([hidden])")].length) {
    document.body.classList.remove("modal-open");
  }
  const fallbackFocus = document.getElementById("map-utility-menu-toggle");
  const focusTarget = previouslyFocused?.closest?.("#map-utility-actions")
    ? fallbackFocus
    : previouslyFocused;
  if (focusTarget instanceof HTMLElement) focusTarget.focus();
  previouslyFocused = null;
}

function handleModalClick(event) {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest("[data-disaster-timeline-close]")) {
    closeDisasterTimelineModal();
    return;
  }

  const modal = event.currentTarget;
  if (event.target.closest("[data-disaster-timeline-reset]")) {
    const search = modal.querySelector("#disaster-timeline-search");
    search.value = "";
    modal.querySelector("#disaster-timeline-era").value = "all";
    modal.querySelector("#disaster-timeline-order").value = "desc";
    selectTimelineCategory(modal, "all");
    renderDisasterTimeline();
    search.focus({ preventScroll: true });
    return;
  }
  const categoryButton = event.target.closest("[data-disaster-timeline-category]");
  if (!categoryButton) return;
  selectTimelineCategory(modal, categoryButton.dataset.disasterTimelineCategory);
  renderDisasterTimeline();
}

function selectTimelineCategory(modal, category) {
  modal.querySelectorAll("[data-disaster-timeline-category]").forEach((button) => {
    const selected = button.dataset.disasterTimelineCategory === category;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

export function buildDisasterTimelineMarkup(events) {
  if (!events.length) {
    return `
      <div class="disaster-timeline-empty" role="status">
        <strong>該当する災害がありません</strong>
        <p>分類、年代、検索語を変更してください。</p>
        <button class="disaster-timeline-reset" type="button" data-disaster-timeline-reset>絞り込みを解除</button>
      </div>
    `;
  }

  const yearGroups = new Map();
  for (const item of events) {
    const year = item.occurredOn.slice(0, 4);
    if (!yearGroups.has(year)) yearGroups.set(year, []);
    yearGroups.get(year).push(item);
  }
  return [...yearGroups].map(([year, items]) => `
    <section class="disaster-timeline-year">
    <h3><time datetime="${escapeHtml(year)}">${escapeHtml(year)}</time></h3>
    <ol class="disaster-timeline-list">
      ${items.map((item) => `
        <li class="disaster-timeline-item is-${escapeHtml(item.category)}">
          <div class="disaster-timeline-marker" aria-hidden="true"></div>
          <article class="disaster-timeline-card">
            <div class="disaster-timeline-card-meta">
              <time datetime="${escapeHtml(item.occurredOn)}">${escapeHtml(formatDisasterTimelineDate(item))}</time>
              <span class="disaster-timeline-category">${escapeHtml(CATEGORY_LABELS[item.category] || item.category)}</span>
            </div>
            <h4>${escapeHtml(item.title)}</h4>
            <p class="disaster-timeline-region">${escapeHtml(item.region)}</p>
            <p class="disaster-timeline-summary">${escapeHtml(item.summary)}</p>
            <a class="disaster-timeline-source" href="${escapeHtml(item.source.url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(item.source.label)}<span aria-hidden="true">↗</span>
            </a>
          </article>
        </li>
      `).join("")}
    </ol>
    </section>
  `).join("");
}

export function renderDisasterTimeline() {
  const modal = document.getElementById("disaster-timeline-modal");
  const results = document.getElementById("disaster-timeline-results");
  const count = document.getElementById("disaster-timeline-count");
  if (!modal || !results) return;

  const activeCategory = modal.querySelector("[data-disaster-timeline-category].is-active")?.getAttribute("data-disaster-timeline-category") || "all";
  const era = modal.querySelector("#disaster-timeline-era")?.value || "all";
  const direction = modal.querySelector("#disaster-timeline-order")?.value || "desc";
  const query = modal.querySelector("#disaster-timeline-search")?.value || "";
  const events = filterDisasterTimelineEvents(DISASTER_TIMELINE_EVENTS, {
    category: activeCategory,
    era,
    direction,
    query
  });

  if (count) count.textContent = `${events.length}件`;
  const reset = modal.querySelector(".disaster-timeline-filter-heading [data-disaster-timeline-reset]");
  if (reset) reset.hidden = activeCategory === "all" && era === "all" && direction === "desc" && !query.trim();
  results.innerHTML = buildDisasterTimelineMarkup(events);
}
