let quizModule;
let timelineModule;
const firstOpenHandlers = new Map();

function unbindFirstOpen(id) {
  const handler = firstOpenHandlers.get(id);
  if (!handler) return;
  document.getElementById(id)?.removeEventListener("click", handler);
  firstOpenHandlers.delete(id);
}

function loadQuiz() {
  quizModule ??= import("./disasterQuizModal.js").then(module => {
    unbindFirstOpen("disaster-quiz-button");
    module.setupDisasterQuizModal();
    return module;
  }).catch(error => {
    quizModule = undefined;
    throw error;
  });
  return quizModule;
}

function loadTimeline() {
  timelineModule ??= import("./disasterTimelineModal.js").then(module => {
    unbindFirstOpen("disaster-timeline-button");
    module.setupDisasterTimelineModal();
    return module;
  }).catch(error => {
    timelineModule = undefined;
    throw error;
  });
  return timelineModule;
}

function bindFirstOpen(id, open) {
  const button = document.getElementById(id);
  if (!button) return;
  const onClick = () => {
    unbindFirstOpen(id);
    void open().catch(error => {
      if (!firstOpenHandlers.has(id)) {
        firstOpenHandlers.set(id, onClick);
        button.addEventListener("click", onClick);
      }
      console.warn("[MeteoScope] failed to open disaster tool", error);
    });
  };
  firstOpenHandlers.set(id, onClick);
  button.addEventListener("click", onClick);
}

export function setupDisasterQuizModal() {
  bindFirstOpen("disaster-quiz-button", openDisasterQuizModal);
}

export async function openDisasterQuizModal() {
  const module = await loadQuiz();
  module.openDisasterQuizModal();
}

export function setupDisasterTimelineModal() {
  bindFirstOpen("disaster-timeline-button", async () => {
    const module = await loadTimeline();
    module.openDisasterTimelineModal();
  });
}
