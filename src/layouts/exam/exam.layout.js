import './exam.layout.css';

export default function ExamLayout() {
   const el = document.createElement('div');
   el.className = 'exam-layout';
   el.innerHTML = `<main class="exam-layout__content" data-outlet></main>`;
   return el;
}