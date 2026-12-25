import '@fontsource-variable/dm-sans';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/noto-sans-devanagari';
import { RequestProgress } from './loading-state';
import { LanguageProvider } from './language';
import './styles.css';
import ThemeBootstrap from './theme-bootstrap';

export const metadata = {
  title: 'KaamSang | Kaam Bhi, Kaamgar Bhi',
  description: 'Find skilled workers, local kaam, and trusted opportunities near you.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const FOUC_THEME_SCRIPT = `
try {
  var raw = localStorage.getItem('ks-theme-v1');
  if (raw) {
    var t = JSON.parse(raw);
    var r = document.documentElement;
    var hex = function(h){
      if (typeof h !== 'string') return '24 51 37';
      var c = h.replace('#','').trim();
      if (c.length === 3) c = c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
      if (!/^[0-9a-fA-F]{6}$/.test(c)) return '24 51 37';
      return parseInt(c.slice(0,2),16)+' '+parseInt(c.slice(2,4),16)+' '+parseInt(c.slice(4,6),16);
    };
    var map = {
      '--color-scheme': t.colorScheme || 'light',
      '--ink': t.ink,
      '--ink-soft': t.inkSoft,
      '--muted': t.muted,
      '--muted-light': t.mutedLight,
      '--cream': t.cream,
      '--surface': t.surface,
      '--surface-tint': t.surfaceTint,
      '--border': t.border,
      '--border-strong': t.borderStrong,
      '--brand': t.brand,
      '--brand-hover': t.brandHover,
      '--accent': t.accent,
      '--accent-soft': t.accentSoft,
      '--how-bg': t.howBg,
      '--hero-gradient-start': t.heroStart,
      '--hero-gradient-end': t.heroEnd
    };
    for (var k in map) { if (map[k]) r.style.setProperty(k, map[k]); }
    r.dataset.themeMode = t.colorScheme || 'light';
    r.dataset.designStyle = t.designStyle || 'modern';
    if (t.topbarBg) r.style.setProperty('--topbar-bg', 'rgb(' + hex(t.topbarBg) + ' / 0.9)');
    if (t.dockBg) r.style.setProperty('--dock-bg', 'rgb(' + hex(t.dockBg) + ' / 0.9)');
    if (t.bodyFont) r.style.setProperty('--font-body', "'" + t.bodyFont + "', system-ui, -apple-system, sans-serif");
    if (t.headingFont) r.style.setProperty('--font-heading', "'" + t.headingFont + "', system-ui, sans-serif");
    if (t.fontScale) r.style.setProperty('--font-scale', String(t.fontScale));
    if (t.radiusScale !== undefined) {
      var rs = Number(t.radiusScale);
      if (isFinite(rs)) {
        r.style.setProperty('--radius-sm', (0.625 * rs).toFixed(3) + 'rem');
        r.style.setProperty('--radius-md', (0.875 * rs).toFixed(3) + 'rem');
        r.style.setProperty('--radius-lg', (1.125 * rs).toFixed(3) + 'rem');
      }
    }
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta && t.colorScheme) meta.setAttribute('content', t.colorScheme);
  }
} catch (e) {}
`.trim();

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_THEME_SCRIPT }} />
      </head>
      <body>
        <ThemeBootstrap />
        <LanguageProvider><RequestProgress />{children}</LanguageProvider>
      </body>
    </html>
  );
}
