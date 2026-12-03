/** Set to an image URL when the hero image is ready. */
import HERO_IMAGE from "@src/assets/hero.webp";

const FEATURES = [
	{
		icon: "bi-stopwatch",
		title: "Timed like the real thing",
		text: "A countdown and exam-style layout so test day feels familiar.",
	},
	{
		icon: "bi-collection",
		title: "Switch subjects freely",
		text: "Move between your subjects any time, just like a real CBT.",
	},
	{
		icon: "bi-flag",
		title: "Flag for review",
		text: "Mark tricky questions and come back to them before you submit.",
	},
	{
		icon: "bi-calculator",
		title: "Built-in calculator",
		text: "Work out answers without leaving the exam screen.",
	},
	{
		icon: "bi-lightbulb",
		title: "Learn from every answer",
		text: "See the correct option with an explanation after you finish.",
	},
	{
		icon: "bi-cloud-check",
		title: "Progress stays safe",
		text: "Your answers are kept if your connection drops mid-exam.",
	},
];

const STEPS = [
	{
		title: "Choose your path",
		text: "Pick Science, Arts or Commercial for suggested subjects.",
	},
	{
		title: "Pick your subjects",
		text: "Keep the suggestions or swap in any subject you like.",
	},
	{
		title: "Take the exam",
		text: "Choose JAMB, WAEC or free practice, then start the clock.",
	},
	{
		title: "Review your results",
		text: "See your score per subject and learn from each question.",
	},
];

const EXAMS = [
	{
		name: "JAMB",
		text: "UTME-style practice built around your subject combination.",
		soon: false,
	},
	{ name: "WAEC", text: "Practise across your WASSCE subjects.", soon: false },
	{ name: "NECO", text: "On the way.", soon: true },
	{
		name: "Free practice",
		text: "No exam, no pressure. Practise any subject at your pace.",
		soon: false,
	},
];

const featureCard = (f) => `
  <li class="home-card">
    <i class="bi ${f.icon}" aria-hidden="true"></i>
    <h3>${f.title}</h3>
    <p>${f.text}</p>
  </li>`;

const stepItem = (s) => `
  <li class="home-step">
    <h3>${s.title}</h3>
    <p>${s.text}</p>
  </li>`;

const examCard = (e) => `
  <li class="home-card">
    <h3>${e.name}${e.soon ? ' <span class="home-badge">Coming soon</span>' : ""}</h3>
    <p>${e.text}</p>
  </li>`;

export function HomeView() {
	const el = document.createElement("div");
	el.className = "home";

	el.innerHTML = `
    <section class="home-hero">
      <div class="home-hero__text">
        <h1>Practise for your exams the way you'll sit them.</h1>
        <p>Timed, computer-based practice for JAMB, WAEC and more, with results you can learn from.</p>
        <a href="/subjects" data-navigo class="home-btn">Explore</a>
      </div>
      ${HERO_IMAGE ? `<img class="home-hero__media" src="${HERO_IMAGE}" alt="" />` : ""}
    </section>

    <section class="home-section">
      <h2>Everything you need to practise properly</h2>
      <ul class="home-grid">${FEATURES.map(featureCard).join("")}</ul>
    </section>

    <section class="home-section">
      <h2>How it works</h2>
      <ol class="home-steps">${STEPS.map(stepItem).join("")}</ol>
    </section>

    <section class="home-section">
      <h2>Exams you can practise</h2>
      <ul class="home-grid">${EXAMS.map(examCard).join("")}</ul>
    </section>

    <section class="home-cta">
      <h2>Ready when you are</h2>
      <a href="/subjects" data-navigo class="home-btn">Start practising</a>
    </section>
  `;

	return el;
}
