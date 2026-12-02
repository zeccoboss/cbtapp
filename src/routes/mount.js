const root = document.querySelector('#app');

const layoutLoaders = {
   public: () => import('../layouts/public/public.layout.js'),
   auth: () => import('../layouts/auth/auth.layout.js'),
   app: () => import('../layouts/app/app.layout.js'),
   exam: () => import('../layouts/exam/exam.layout.js'),
};

/** Collects cleanup callbacks; destroy() runs them all, once. */
function createLifecycle() {
   const fns = [];
   return {
      onDestroy: (fn) => fns.push(fn),
      destroy: () => {
         for (const fn of fns.splice(0)) {
            try {
               fn();
            } catch (error) {
               console.error('Cleanup failed:', error);
            }
         }
      },
   };
}

const current = { layoutName: null, layoutLife: null, pageLife: null, outlet: null };
let renderId = 0;

export async function mountRoute(route, match) {
   const id = ++renderId;
   
   try {
      const [layoutModule, pageModule] = await Promise.all([
         layoutLoaders[route.layout](),
         route.load(),
      ]);
      if (id !== renderId) return;
      
      // Layout changed? Tear down old page + layout, build the new layout.
      if (current.layoutName !== route.layout) {
         current.pageLife?.destroy();
         current.pageLife = null;
         current.layoutLife?.destroy();
         
         const layoutLife = createLifecycle();
         const layoutEl = layoutModule.default({ onDestroy: layoutLife.onDestroy }); // sync
         
         current.layoutLife = layoutLife;
         current.layoutName = route.layout;
         current.outlet = layoutEl.querySelector('[data-outlet]');
         root.replaceChildren(layoutEl);
      }
      
      const pageLife = createLifecycle();
      const pageEl = await pageModule.default({
         params: match?.data ?? {},
         query: match?.params ?? {},
         onDestroy: pageLife.onDestroy,
      });
      
      // A newer navigation won while this page was building: clean it up and drop it
      if (id !== renderId) {
         pageLife.destroy();
         return;
      }
      
      current.pageLife?.destroy();
      current.pageLife = pageLife;
      current.outlet.replaceChildren(pageEl);
   } catch (error) {
      console.error('Failed to mount route:', route.name, error);
      root.textContent = 'Something went wrong loading this page.';
   }
}

export function mountNotFound() {
   return mountRoute({ name: 'not-found', layout: 'public', load: () => import('../pages/not-found/not-found.page.js') },
      null,
   );
}