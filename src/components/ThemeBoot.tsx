import { bootScript } from '@/lib/theme/boot';
import type { ThemePrefs } from '@/lib/theme/types';

// Skrip ini jalan sebelum konten di bawahnya digambar, jadi tema dari database langsung berlaku tanpa kedipan.
export default function ThemeBoot({ prefs }: { prefs: ThemePrefs }) {
  return <script dangerouslySetInnerHTML={{ __html: bootScript(prefs) }} />;
}
