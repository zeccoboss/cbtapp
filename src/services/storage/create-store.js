import { appConfig } from "@src/config/app.config.js";

const buildKey = (key) => `${appConfig.APP_NAME}--${key}`;

/**
 * Builds a namespaced, JSON-safe store on top of a web storage area.
 * @param {string} label  Used in error logs
 * @param {() => Storage} getStorage  A getter, so touching the storage stays inside try/catch
 */
export function createStore(label, getStorage) {
   return {
      get(key) {
         try {
            const data = getStorage().getItem(buildKey(key));
            return data ? JSON.parse(data) : null;
         } catch (err) {
            console.error(`[${label}]:`, err);
            return null;
         }
      },
      
      set(key, value) {
         try {
            getStorage().setItem(buildKey(key), JSON.stringify(value));
         } catch (err) {
            console.error(`[${label}]:`, err);
         }
      },
      
      remove(key) {
         try {
            getStorage().removeItem(buildKey(key));
         } catch (err) {
            console.error(`[${label}]:`, err);
         }
      },
   };
}