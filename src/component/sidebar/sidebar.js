import './sidebar.css';
import { appConfig } from '../../config/app.config.js';
import { bus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-names.js';
import { ROLE_RANK } from '../../core/constants.js';
import { router } from '../../router/router.js';
import { getCurrentUser } from '../../services/api/auth.service.js';

const NAV_ITEMS = [
   { href: '/subjects', label: 'Practice', icon: 'bi-journal-check', minRole: 'member' },
   { href: '/settings', label: 'Settings', icon: 'bi-gear', minRole: 'member' },
   { href: '/admin', label: 'Dashboard', icon: 'bi-speedometer2', minRole: 'admin' },
];

export function createSidebar({ onDestroy }) {
   const el = document.createElement('nav');
   el.className = 'sidebar';
   el.setAttribute('aria-label', 'Main');
   
   let role = 'member'; // app routes already require at least member
   let destroyed = false;
   
   /** Marks the link matching the current URL (CSS styles [aria-current]). */
   const markActive = () => {
      const path = location.pathname;
      for (const link of el.querySelectorAll('.sidebar__link')) {
         const href = link.getAttribute('href');
         const active = path === href || path.startsWith(`${href}/`);
         if (active) link.setAttribute('aria-current', 'page');
         else link.removeAttribute('aria-current');
      }
   };
   
   const render = () => {
      const items = NAV_ITEMS.filter((i) => ROLE_RANK[role] >= ROLE_RANK[i.minRole]);
      
      el.innerHTML = `
      <a href="/" data-navigo class="sidebar__brand">${appConfig.APP_NAME}</a>
      <ul class="sidebar__list">
        ${items
          .map(
            (i) => `
          <li>
            <a href="${i.href}" data-navigo class="sidebar__link">
              <i class="bi ${i.icon}" aria-hidden="true"></i>
              <span>${i.label}</span>
            </a>
          </li>`,
          )
          .join('')}
      </ul>
    `;
      markActive();
   };
   
   render(); // sync: member links show immediately
   
   // Admins get their extra link once the real role is known
   getCurrentUser()
      .then((user) => {
         if (destroyed || !user || user.role === role) return;
         role = user.role;
         render();
         router.updatePageLinks(); // new anchors need binding to Navigo
      })
      .catch((error) => console.error('Sidebar role lookup failed:', error));
   
   onDestroy(bus.on(EVENTS.ROUTER.NAVIGATED, markActive));
   onDestroy(() => {
      destroyed = true;
   });
   
   return el;
}