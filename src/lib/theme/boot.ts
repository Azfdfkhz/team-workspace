import { htmlAttrs, themeCss } from './apply';
import type { ThemePrefs } from './types';
import { THEME_STORAGE_KEY } from './types';

/** Data yang diterapkan skrip awal sebelum halaman digambar. */
export type BootData = { theme: 'light' | 'dark' | null; density: string; css: string };
export function bootData(p: ThemePrefs): BootData {
  const a = htmlAttrs(p);
  return { theme: a['data-theme'] ?? null, density: a['data-density'], css: themeCss(p) };
}
/** Skrip inline server: pilihan dari database. Menang atas cache karena database adalah sumber utama. */
export function bootScript(p: ThemePrefs): string {
  const json = JSON.stringify(bootData(p)).replace(/</g, '\\u003c');
  return `(function(d){var r=document.documentElement;d.theme?r.setAttribute('data-theme',d.theme):r.removeAttribute('data-theme');r.setAttribute('data-density',d.density);var s=document.getElementById('tw-theme');if(!s){s=document.createElement('style');s.id='tw-theme';document.head.appendChild(s)}s.textContent=d.css})(${json});`;
}
/** Skrip di root layout (juga untuk halaman login): memakai cache localStorage; tema lama kunci "tema" tetap dihormati. */
export const cacheScript = `try{var r=document.documentElement,c=JSON.parse(localStorage.getItem('${THEME_STORAGE_KEY}')||'null');if(c&&c.p){var p=c.p;if(p.mode==='light'||p.mode==='dark')r.setAttribute('data-theme',p.mode);if(p.density==='compact')r.setAttribute('data-density','compact');if(c.css){var s=document.createElement('style');s.id='tw-theme';s.textContent=c.css;document.head.appendChild(s)}}else{var t=localStorage.getItem('tema');if(t==='light'||t==='dark')r.setAttribute('data-theme',t)}}catch(e){}`;
