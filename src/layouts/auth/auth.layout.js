import './auth.layout.css';
import { appConfig } from '../../config/app.config.js';

export default function AuthLayout() {
   const el = document.createElement('div');
   el.className = 'auth-layout';
   
   el.innerHTML = `
    <aside class="auth-layout__intro">
      <a href="/" data-navigo class="auth-layout__brand">${appConfig.APP_NAME}</a>
      <p class="auth-layout__blurb">Practice for your exams under real test conditions.</p>
    </aside>
    <main class="auth-layout__content" data-outlet></main>
  `;
   
   return el;
}