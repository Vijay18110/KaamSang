'use client';
import { useLanguage } from '../language';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Layers,
  MapPin,
  Palette,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  SunMoon,
  Type,
  Upload,
} from 'lucide-react';
import AppShell from '../app-shell';
import {
  DEFAULT_THEME,
  DESIGN_STYLES,
  FONT_OPTIONS,
  THEME_CHANGE_EVENT,
  THEME_PRESETS,
  applyThemeToDocument,
  buildThemeCssExport,
  getContrastRatio,
  loadSavedTheme,
  resetSavedTheme,
  sanitizeTheme,
  saveTheme,
} from '../theme-config';

const COLOR_GROUPS = [
  {
    title: 'Backgrounds & Surfaces',
    subtitle: 'Page canvas, cards, sticky header, sections & floating dock',
    fields: [
      { key: 'cream', label: 'Page Background', token: '--cream' },
      { key: 'surface', label: 'Card Surface', token: '--surface' },
      { key: 'surfaceTint', label: 'Tinted Surface', token: '--surface-tint' },
      { key: 'topbarBg', label: 'Header Bar Bg', token: '--topbar-bg' },
      { key: 'dockBg', label: 'Floating Dock Bg', token: '--dock-bg' },
      { key: 'howBg', label: 'How It Works Bg', token: '--how-bg' },
    ],
  },
  {
    title: 'Brand, Accents & Gradients',
    subtitle: 'Primary CTAs, highlights, badges and modal hero gradient',
    fields: [
      { key: 'brand', label: 'Primary Brand', token: '--brand' },
      { key: 'brandHover', label: 'Brand Hover', token: '--brand-hover' },
      { key: 'accent', label: 'Accent Color', token: '--accent' },
      { key: 'accentSoft', label: 'Accent Pill Tint', token: '--accent-soft' },
      { key: 'heroStart', label: 'Modal Hero Start', token: '--hero-gradient-start' },
      { key: 'heroEnd', label: 'Modal Hero End', token: '--hero-gradient-end' },
    ],
  },
  {
    title: 'Text & Borders',
    subtitle: 'Readable typography ink, muted labels and card borders',
    fields: [
      { key: 'ink', label: 'Primary Text Ink', token: '--ink' },
      { key: 'inkSoft', label: 'Secondary Text', token: '--ink-soft' },
      { key: 'muted', label: 'Muted Text', token: '--muted' },
      { key: 'mutedLight', label: 'Subtle Hint Text', token: '--muted-light' },
      { key: 'border', label: 'Card Border', token: '--border' },
      { key: 'borderStrong', label: 'Strong Border / Input', token: '--border-strong' },
    ],
  },
];

const TABS = [
  { id: 'colors', label: 'Colors & Backgrounds', Icon: Palette },
  { id: 'fonts', label: 'Fonts & Typography', Icon: Type },
  { id: 'appearance', label: 'Appearance & Shape', Icon: Layers },
  { id: 'export', label: 'Import & Export', Icon: Code2 },
];

export default function ThemeBuilderPage() {
  const { tr } = useLanguage();
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [activeTab, setActiveTab] = useState('colors');
  const [autoSave, setAutoSave] = useState(true);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [toast, setToast] = useState('');
  const [importDraft, setImportDraft] = useState('');
  const [exportMode, setExportMode] = useState('css');
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    const initial = loadSavedTheme();
    setTheme(initial);
    applyThemeToDocument(initial);
    const onExternalTheme = (ev) => {
      if (ev?.detail) setTheme(sanitizeTheme(ev.detail));
    };
    window.addEventListener(THEME_CHANGE_EVENT, onExternalTheme);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, onExternalTheme);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function notify(msg) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }

  function updateTheme(patch, { markCustom = true } = {}) {
    setTheme((prev) => {
      const next = sanitizeTheme({
        ...prev,
        ...patch,
        presetId: markCustom ? patch.presetId ?? 'custom' : patch.presetId ?? prev.presetId,
      });
      if (autoSave) {
        saveTheme(next);
        setHasUnsaved(false);
      } else {
        applyThemeToDocument(next);
        setHasUnsaved(true);
      }
      return next;
    });
  }

  function applyPreset(preset) {
    const next = sanitizeTheme({ ...preset.theme, presetId: preset.id });
    setTheme(next);
    if (autoSave) {
      saveTheme(next);
      setHasUnsaved(false);
    } else {
      applyThemeToDocument(next);
      setHasUnsaved(true);
    }
    notify(`Applied "${preset.name}" across KaamSang`);
  }

  function handleSaveNow() {
    const saved = saveTheme(theme);
    setTheme(saved);
    setHasUnsaved(false);
    notify('Theme saved! Changes are active on all KaamSang pages.');
  }

  function handleReset() {
    const def = resetSavedTheme();
    setTheme(def);
    setHasUnsaved(false);
    notify('Restored default Pulse Studio theme');
  }

  const exportText = useMemo(() => {
    if (exportMode === 'json') {
      return JSON.stringify(theme, null, 2);
    }
    return buildThemeCssExport(theme);
  }, [theme, exportMode]);

  async function handleCopyExport() {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      notify(`Copied ${exportMode.toUpperCase()} theme config`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Copy failed — select from the box below');
    }
  }

  function handleDownloadJson() {
    const blob = new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaamsang-theme-${theme.presetId || 'custom'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded theme JSON');
  }

  function handleImportJsonText() {
    if (!importDraft.trim()) return;
    try {
      const parsed = JSON.parse(importDraft);
      const next = sanitizeTheme({ ...parsed, presetId: parsed.presetId || 'imported' });
      setTheme(next);
      saveTheme(next);
      setHasUnsaved(false);
      setImportDraft('');
      notify('Imported & applied JSON theme');
    } catch {
      notify('Invalid JSON — check syntax and try again');
    }
  }

  function handleFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const next = sanitizeTheme({ ...parsed, presetId: parsed.presetId || 'imported' });
        setTheme(next);
        saveTheme(next);
        setHasUnsaved(false);
        notify(`Loaded "${file.name}" across KaamSang`);
      } catch {
        notify('Selected file is not valid KaamSang theme JSON');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }

  const inkVsCream = useMemo(() => getContrastRatio(theme.ink, theme.cream), [theme.ink, theme.cream]);
  const inkVsSurface = useMemo(() => getContrastRatio(theme.ink, theme.surface), [theme.ink, theme.surface]);
  const mutedVsSurface = useMemo(() => getContrastRatio(theme.muted, theme.surface), [theme.muted, theme.surface]);

  return (
    <AppShell
      activeNav="theme"
      title={tr("Theme Studio")}
      headerExtra={
        <button
          type="button"
          className="button dark small"
          onClick={handleSaveNow}
          data-tip="Persist theme across all pages"
          data-tip-pos="bottom-left"
        >
          <Save size={15} aria-hidden="true" />
          <span>{hasUnsaved ? 'Save Changes' : 'Saved Live'}</span>
        </button>
      }
    >
      <div className="tb-main">
        <section className="tb-hero-bar">
          <div className="tb-hero-copy">
            <span className="tb-kicker">
              <Sparkles size={13} aria-hidden="true" />
              MAKE IT YOURS · GLOBAL DESIGN STUDIO
            </span>
            <h1>Theme Builder</h1>
            <p>
              Shape your entire KaamSang workspace. Pick a Pulse surface style, colors, fonts &amp; spacing and watch every
              page update live.
            </p>
          </div>

          <div className="tb-hero-actions">
            <label className="tb-toggle-row" style={{ padding: '0.45rem 0.75rem' }}>
              <span>Auto-save live edits</span>
              <input
                type="checkbox"
                checked={autoSave}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAutoSave(checked);
                  if (checked) {
                    saveTheme(theme);
                    setHasUnsaved(false);
                    notify('Auto-save enabled');
                  }
                }}
              />
            </label>
            <button type="button" className="button outline small" onClick={handleReset}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset Default</span>
            </button>
          </div>
        </section>

        {/* Pulse Design Surface Styles */}
        <section aria-label="Surface design style">
          <div className="tb-section-title" style={{ marginBottom: '0.65rem' }}>
            <h2>Choose Your Design Style</h2>
            <span>Controls card depth, blur, shadows &amp; surface elevation across every screen</span>
          </div>
          <div className="tb-styles-grid">
            {DESIGN_STYLES.map((style) => {
              const selected = theme.designStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  aria-pressed={selected}
                  className={`tb-style-card ${selected ? 'is-selected' : ''}`}
                  onClick={() =>
                    updateTheme({
                      designStyle: style.id,
                      radiusScale: style.radiusScale,
                      shadowDepth: style.shadowDepth,
                    })
                  }
                >
                  <span className="tb-style-swatch" data-style={style.id} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <strong>{style.name}</strong>
                  <small>{style.description}</small>
                </button>
              );
            })}
          </div>
        </section>

        {/* Curated One-Click Presets */}
        <section aria-label="Curated theme presets">
          <div className="tb-section-title" style={{ marginBottom: '0.65rem' }}>
            <h2>Quick Theme Presets</h2>
            <span>One click transforms colors, backgrounds &amp; font pairing</span>
          </div>
          <div className="tb-presets-row">
            {THEME_PRESETS.map((preset) => {
              const selected = theme.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`tb-preset-card ${selected ? 'is-selected' : ''}`}
                  onClick={() => applyPreset(preset)}
                >
                  <div className="tb-preset-swatches">
                    <span className="tb-preset-dot" style={{ background: preset.theme.cream }} title="Page Bg" />
                    <span className="tb-preset-dot" style={{ background: preset.theme.surface }} title="Surface" />
                    <span className="tb-preset-dot" style={{ background: preset.theme.brand }} title="Brand" />
                    <span className="tb-preset-dot" style={{ background: preset.theme.accent }} title="Accent" />
                    <span className="tb-preset-mode-tag">{preset.theme.colorScheme}</span>
                  </div>
                  <strong>{preset.name}</strong>
                  <small>{preset.tagline}</small>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Editor + Live Preview Workspace */}
        <section className="tb-workspace">
          <div className="tb-controls-card">
            <div className="tb-tabs" role="tablist" aria-label="Theme customization categories">
              {TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  className={`tb-tab-btn ${activeTab === id ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {activeTab === 'colors' && (
              <div className="tb-section">
                {COLOR_GROUPS.map((group) => (
                  <div key={group.title} className="tb-section" style={{ gap: '0.6rem' }}>
                    <div className="tb-section-title">
                      <h2>{group.title}</h2>
                      <span>{group.subtitle}</span>
                    </div>
                    <div className="tb-color-grid">
                      {group.fields.map((field) => {
                        const value = theme[field.key] || '#ffffff';
                        return (
                          <div key={field.key} className="tb-color-field">
                            <div className="tb-color-label">
                              <strong>{field.label}</strong>
                              <code>{field.token}</code>
                            </div>
                            <div className="tb-color-inputs">
                              <input
                                type="color"
                                className="tb-color-picker"
                                aria-label={`${field.label} color picker`}
                                value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#1d3d31'}
                                onChange={(e) => updateTheme({ [field.key]: e.target.value })}
                              />
                              <input
                                type="text"
                                className="tb-hex-input"
                                aria-label={`${field.label} hex value`}
                                value={value}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setTheme((prev) => {
                                    const updated = { ...prev, [field.key]: nextVal, presetId: 'custom' };
                                    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(nextVal)) {
                                      if (autoSave) saveTheme(updated);
                                      else applyThemeToDocument(updated);
                                    }
                                    return updated;
                                  });
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* WCAG Contrast Telemetry */}
                <div className="tb-section" style={{ gap: '0.55rem' }}>
                  <div className="tb-section-title">
                    <h2>Live Readability Check (WCAG)</h2>
                    <span>Recommended minimum 4.5:1 for body text</span>
                  </div>
                  <div className="tb-contrast-strip">
                    <div className="tb-contrast-chip">
                      <strong>
                        <span>Ink vs Page Bg</span>
                        <span className={inkVsCream >= 4.5 ? 'tb-pass' : 'tb-warn'}>
                          {inkVsCream.toFixed(2)}:1
                        </span>
                      </strong>
                      <span>{inkVsCream >= 4.5 ? 'Passes WCAG AA' : 'Low contrast warning'}</span>
                    </div>
                    <div className="tb-contrast-chip">
                      <strong>
                        <span>Ink vs Card Surface</span>
                        <span className={inkVsSurface >= 4.5 ? 'tb-pass' : 'tb-warn'}>
                          {inkVsSurface.toFixed(2)}:1
                        </span>
                      </strong>
                      <span>{inkVsSurface >= 4.5 ? 'Passes WCAG AA' : 'Low contrast warning'}</span>
                    </div>
                    <div className="tb-contrast-chip">
                      <strong>
                        <span>Muted vs Card</span>
                        <span className={mutedVsSurface >= 3 ? 'tb-pass' : 'tb-warn'}>
                          {mutedVsSurface.toFixed(2)}:1
                        </span>
                      </strong>
                      <span>{mutedVsSurface >= 4.5 ? 'Strong AA readability' : mutedVsSurface >= 3 ? 'OK for large/labels' : 'Increase contrast'}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'fonts' && (
              <div className="tb-section">
                <div className="tb-section-title">
                  <h2>Typography &amp; Google Fonts</h2>
                  <span>Fonts load dynamically and update headings, cards &amp; navigation</span>
                </div>

                <div className="tb-control-grid">
                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <label htmlFor="tb-heading-font">Heading Font</label>
                      <output>{theme.headingFont}</output>
                    </div>
                    <select
                      id="tb-heading-font"
                      className="tb-select"
                      value={theme.headingFont}
                      onChange={(e) => updateTheme({ headingFont: e.target.value })}
                    >
                      {FONT_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label} — {font.category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <label htmlFor="tb-body-font">Body &amp; UI Font</label>
                      <output>{theme.bodyFont}</output>
                    </div>
                    <select
                      id="tb-body-font"
                      className="tb-select"
                      value={theme.bodyFont}
                      onChange={(e) => updateTheme({ bodyFont: e.target.value })}
                    >
                      {FONT_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label} — {font.category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <label htmlFor="tb-font-scale">Global Font Scale</label>
                      <output>{Math.round(theme.fontScale * 100)}%</output>
                    </div>
                    <input
                      id="tb-font-scale"
                      type="range"
                      className="tb-range"
                      min="0.88"
                      max="1.15"
                      step="0.01"
                      value={theme.fontScale}
                      onChange={(e) => updateTheme({ fontScale: Number(e.target.value) })}
                    />
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <label htmlFor="tb-heading-tracking">Heading Letter Spacing</label>
                      <output>{theme.headingTracking}em</output>
                    </div>
                    <input
                      id="tb-heading-tracking"
                      type="range"
                      className="tb-range"
                      min="-0.06"
                      max="0.03"
                      step="0.005"
                      value={theme.headingTracking}
                      onChange={(e) => updateTheme({ headingTracking: Number(e.target.value) })}
                    />
                  </div>

                  <div className="tb-field-box" style={{ gridColumn: '1 / -1' }}>
                    <div className="tb-field-head">
                      <span>Heading Weight</span>
                      <output>{theme.headingWeight}</output>
                    </div>
                    <div className="tb-segmented">
                      {[600, 700, 800].map((w) => (
                        <button
                          key={w}
                          type="button"
                          className={theme.headingWeight === w ? 'is-selected' : ''}
                          onClick={() => updateTheme({ headingWeight: w })}
                        >
                          {w === 600 ? 'SemiBold (600)' : w === 700 ? 'Bold (700)' : 'ExtraBold (800)'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="tb-section">
                <div className="tb-section-title">
                  <h2>Appearance, Geometry &amp; Surfaces</h2>
                  <span>Control color scheme, roundness, glass blur, shadows &amp; layout density</span>
                </div>

                <div className="tb-control-grid">
                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <span>
                        <SunMoon size={14} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 5 }} />
                        System Color Scheme
                      </span>
                      <output>{theme.colorScheme}</output>
                    </div>
                    <div className="tb-segmented">
                      {[
                        { id: 'light', label: tr("Light") },
                        { id: 'dark', label: tr("Dark") },
                        { id: 'light dark', label: 'Auto' },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          className={theme.colorScheme === mode.id ? 'is-selected' : ''}
                          onClick={() => updateTheme({ colorScheme: mode.id })}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <span>UI Density &amp; Padding</span>
                      <output>{theme.density}</output>
                    </div>
                    <div className="tb-segmented">
                      {['compact', 'comfortable', 'spacious'].map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={theme.density === d ? 'is-selected' : ''}
                          onClick={() => updateTheme({ density: d })}
                        >
                          {d.charAt(0).toUpperCase() + d.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <label htmlFor="tb-radius-scale">Corner Roundness</label>
                      <output>{theme.radiusScale.toFixed(2)}x</output>
                    </div>
                    <input
                      id="tb-radius-scale"
                      type="range"
                      className="tb-range"
                      min="0"
                      max="1.75"
                      step="0.05"
                      value={theme.radiusScale}
                      onChange={(e) => updateTheme({ radiusScale: Number(e.target.value) })}
                    />
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <label htmlFor="tb-glass-blur">Glassmorphism Blur</label>
                      <output>{theme.glassBlur}px</output>
                    </div>
                    <input
                      id="tb-glass-blur"
                      type="range"
                      className="tb-range"
                      min="0"
                      max="26"
                      step="1"
                      value={theme.glassBlur}
                      onChange={(e) => updateTheme({ glassBlur: Number(e.target.value) })}
                    />
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <span>Border Thickness</span>
                      <output>{theme.borderWidth}px</output>
                    </div>
                    <div className="tb-segmented">
                      {[1, 1.5, 2].map((bw) => (
                        <button
                          key={bw}
                          type="button"
                          className={theme.borderWidth === bw ? 'is-selected' : ''}
                          onClick={() => updateTheme({ borderWidth: bw })}
                        >
                          {bw}px
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="tb-field-box">
                    <div className="tb-field-head">
                      <span>Card Shadow Depth</span>
                      <output>{theme.shadowDepth}</output>
                    </div>
                    <div className="tb-segmented">
                      {['none', 'subtle', 'elevated', 'dramatic'].map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={theme.shadowDepth === s ? 'is-selected' : ''}
                          onClick={() => updateTheme({ shadowDepth: s })}
                        >
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="tb-toggle-row">
                  <span>Enable subtle tinted card background gradient</span>
                  <input
                    type="checkbox"
                    checked={theme.cardGradient}
                    onChange={(e) => updateTheme({ cardGradient: e.target.checked })}
                  />
                </label>
              </div>
            )}

            {activeTab === 'export' && (
              <div className="tb-section">
                <div className="tb-section-title">
                  <h2>Export CSS / JSON or Import Theme</h2>
                  <span>Share your design tokens or back up your configuration</span>
                </div>

                <div className="tb-hero-actions">
                  <div className="tb-segmented" style={{ maxWidth: '16rem' }}>
                    <button
                      type="button"
                      className={exportMode === 'css' ? 'is-selected' : ''}
                      onClick={() => setExportMode('css')}
                    >
                      CSS Variables
                    </button>
                    <button
                      type="button"
                      className={exportMode === 'json' ? 'is-selected' : ''}
                      onClick={() => setExportMode('json')}
                    >
                      JSON Config
                    </button>
                  </div>

                  <button type="button" className="button dark small" onClick={handleCopyExport}>
                    {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    <span>{copied ? tr("Copied") : 'Copy Output'}</span>
                  </button>

                  <button type="button" className="button outline small" onClick={handleDownloadJson}>
                    <Download size={14} aria-hidden="true" />
                    <span>Download JSON</span>
                  </button>

                  <button
                    type="button"
                    className="button outline small"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} aria-hidden="true" />
                    <span>Upload JSON</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="visually-hidden"
                    onChange={handleFileUpload}
                  />
                </div>

                <textarea className="tb-code-box" readOnly value={exportText} aria-label="Exported theme tokens" />

                <div className="tb-section" style={{ gap: '0.5rem' }}>
                  <label htmlFor="tb-import-json" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    Paste KaamSang Theme JSON to Apply
                  </label>
                  <textarea
                    id="tb-import-json"
                    className="tb-code-box"
                    style={{ minBlockSize: '6.5rem' }}
                    placeholder='Paste JSON exported from KaamSang Theme Builder...'
                    value={importDraft}
                    onChange={(e) => setImportDraft(e.target.value)}
                  />
                  <div>
                    <button type="button" className="button dark small" onClick={handleImportJsonText}>
                      Apply Pasted JSON
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Live UI Preview */}
          <aside className="tb-preview-card" aria-label="Live theme preview">
            <div className="tb-preview-head">
              <h2>
                <Eye size={16} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Live App Preview
              </h2>
              <span className="tb-preview-pill">
                {theme.headingFont} / {theme.bodyFont}
              </span>
            </div>

            <div className="tb-preview-hero">
              <small>Modal &amp; Featured Hero</small>
              <h3>Kaam Bhi, Kaamgar Bhi</h3>
              <p>Connect directly with local skilled workers and verified kaam opportunities.</p>
            </div>

            <div className="tb-preview-search">
              <Search size={15} aria-hidden="true" />
              <span>Search kaam, electrician, carpenter or KS code...</span>
            </div>

            <article className="tb-preview-job">
              <div className="tb-preview-job-top">
                <div className="tb-preview-avatar">RV</div>
                <div>
                  <strong style={{ display: 'block', fontSize: '0.98rem' }}>
                    Residential Solar &amp; Wiring Kaam
                  </strong>
                  <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
                    <MapPin size={12} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 3 }} />
                    Gomti Nagar, Lucknow • ₹950/day
                  </span>
                </div>
              </div>

              <div className="tb-preview-badges">
                <span className="tb-preview-badge">KS-1042</span>
                <span className="tb-preview-badge">2.4 km away</span>
                <span className="tb-preview-badge">Verified Kaam</span>
              </div>

              <p style={{ color: 'var(--ink-soft)', fontSize: '0.84rem' }}>
                This live card reflects your exact card background gradient, typography scale, border width, radius
                and shadow settings.
              </p>

              <div className="tb-preview-actions">
                <button type="button" className="button dark small" onClick={handleSaveNow}>
                  {tr("Apply for kaam")}
                </button>
                <button type="button" className="button outline small" onClick={() => setActiveTab('fonts')}>
                  Switch Fonts
                </button>
              </div>
            </article>

            <div className="tb-preview-dock" aria-hidden="true">
              <span className="is-on">{tr("Explore")}</span>
              <span>{tr("Activity")}</span>
              <span>{tr("My Posts")}</span>
              <span>{tr("Profile")}</span>
            </div>
          </aside>
        </section>
      </div>

      {toast && (
        <div className="tb-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </AppShell>
  );
}
