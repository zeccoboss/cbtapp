import './app.layout.css';
import { createSidebar } from '../../components/sidebar/sidebar.js';

export default function AppLayout({ onDestroy }) {
   const el = document.createElement('div');
   el.className = 'app-layout';
   
   el.innerHTML = `
    <aside class="app-layout__sidebar" data-sidebar></aside>
    <main class="app-layout__content" data-outlet></main>
  `;
   
   // Sidebar gets onDestroy so it can unsubscribe its bus listeners when the layout goes
   el.querySelector('[data-sidebar]').append(createSidebar({ onDestroy }));
   
   return el;
}