'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export default function Select({
  value,
  onChange,
  options,
  label,
  required = false,
  disabled = false,
  showLabel = false,
}) {
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const search = useRef({ text: '', time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState(null);
  const [invalid, setInvalid] = useState(false);

  const selected = options.findIndex((option) => String(option.value) === String(value));
  const selectedOption = options[selected];

  function show(index = selected >= 0 ? selected : 0) {
    if (disabled) return;
    setActive(Math.max(0, index));
    setOpen(true);
  }

  function choose(index) {
    const option = options[index];
    if (!option || option.disabled) return;
    onChange(String(option.value));
    setInvalid(false);
    setOpen(false);
    trigger.current?.focus();
  }

  useLayoutEffect(() => {
    if (!open) return;

    function update() {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const dialog = root.current?.closest('dialog[open]') || null;
      let offsetLeft = 0;
      let offsetTop = 0;
      if (dialog && typeof window !== 'undefined') {
        const cs = window.getComputedStyle(dialog);
        if (cs.transform && cs.transform !== 'none') {
          const dRect = dialog.getBoundingClientRect();
          offsetLeft = dRect.left + (dialog.clientLeft || 0);
          offsetTop = dRect.top + (dialog.clientTop || 0);
        }
      }

      const gap = 10;
      const margin = 8;
      const desired = Math.min(options.length * 40 + 48, 264);
      const below = window.innerHeight - rect.bottom - gap - margin;
      const above = rect.top - gap - margin;
      const useAbove = below < desired && above > below;
      const available = Math.max(40, useAbove ? above : below);
      const height = Math.min(desired, available);
      const viewportLeft = Math.max(margin, Math.min(rect.left, window.innerWidth - rect.width - margin));
      const viewportTop = useAbove ? rect.top - gap - height : rect.bottom + gap;

      setPosition({
        left: viewportLeft - offsetLeft,
        top: viewportTop - offsetTop,
        width: rect.width,
        height,
        above: useAbove,
      });
    }

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!root.current?.contains(e.target) && !panel.current?.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (open) {
      panel.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [active, open, position]);

  function keydown(e) {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (e.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      if (!open) {
        show(e.key === 'End' ? options.length - 1 : e.key === 'Home' ? 0 : selected >= 0 ? selected : 0);
        return;
      }
      setActive((i) =>
        e.key === 'Home'
          ? 0
          : e.key === 'End'
          ? options.length - 1
          : Math.max(0, Math.min(options.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))
      );
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      choose(active);
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && !open) {
      e.preventDefault();
      show();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      search.current.text = (now - search.current.time < 700 ? search.current.text : '') + e.key.toLowerCase();
      search.current.time = now;
      const match = options.findIndex((o) => o.label.toLowerCase().startsWith(search.current.text));
      if (match >= 0) {
        e.preventDefault();
        if (!open) show(match);
        else setActive(match);
      }
    }
  }

  // Portal inside open <dialog> when triggered inside a modal so the menu renders in the browser Top Layer
  const portalTarget =
    typeof document !== 'undefined' ? root.current?.closest('dialog[open]') || document.body : null;

  return (
    <span className="ks-select" ref={root}>
      {showLabel && (
        <span className="ks-select__field-label">
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </span>
      )}
      <select
        className="ks-select__native"
        aria-hidden="true"
        tabIndex={-1}
        value={String(value ?? '')}
        required={required}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onInvalid={(e) => {
          e.preventDefault();
          setInvalid(true);
          show();
          trigger.current?.focus();
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <button
        ref={trigger}
        type="button"
        className={
          'ks-select__trigger' +
          (open ? ' is-open' : '') +
          (invalid ? ' is-invalid' : '') +
          (!selectedOption || String(selectedOption.value) === '' ? ' is-placeholder' : '')
        }
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-option-${active}` : undefined}
        aria-haspopup="listbox"
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onKeyDown={keydown}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span>{selectedOption?.label || 'Choose an option'}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {open &&
        position &&
        portalTarget &&
        createPortal(
          <>
            <span
              aria-hidden="true"
              className={'ks-select__pointer ' + (position.above ? 'points-down' : 'points-up')}
              style={{
                left: position.left + position.width / 2 - 6,
                top: position.above ? position.top + position.height - 6 : position.top - 6,
              }}
            />
            <div
              ref={panel}
              id={`${id}-list`}
              role="listbox"
              aria-label={label}
              className="ks-select__menu"
              style={{
                left: position.left,
                top: position.top,
                width: position.width,
                height: position.height,
              }}
            >
              <div className="ks-select__menu-heading" role="presentation">
                {label}
              </div>
              {options.map((option, index) => (
                <div
                  key={String(option.value)}
                  id={`${id}-option-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={String(option.value) === String(value)}
                  aria-disabled={option.disabled || undefined}
                  className={
                    'ks-select__option' +
                    (active === index ? ' is-active' : '') +
                    (String(option.value) === String(value) ? ' is-selected' : '') +
                    (option.disabled ? ' is-disabled' : '')
                  }
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(index)}
                >
                  <span>{option.label}</span>
                  {String(option.value) === String(value) && <Check size={16} aria-hidden="true" />}
                </div>
              ))}
            </div>
          </>,
          portalTarget
        )}
    </span>
  );
}
