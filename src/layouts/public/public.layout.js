import './public.layout.css';
import { appConfig } from '../../config/app.config.js';

export default function PublicLayout() {
   const el = document.createElement('div');
   el.className = 'public-layout';
   
   el.innerHTML = `
    <header class="public-layout__header">
      <a href="/" data-navigo class="public-layout__brand">${appConfig.APP_NAME}</a>
      <nav class="public-layout__nav">
        <a href="/login" data-navigo>Log in</a>
        <a href="/signup" data-navigo>Sign up</a>
      </nav>
    </header>
    <main class="public-layout__content" data-outlet></main>
    <footer class="public-layout__footer">
      <small>&copy; ${new Date().getFullYear()} ${appConfig.APP_NAME}</small>
    </footer>
  `;
   
   return el;
}