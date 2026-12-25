'use client';
import { useLanguage } from './language';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

const pad = (n) => String(n).padStart(2, '0');
const asDateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromDateKey = (key) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
};
const monthLabel = (d) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(d);
const displayDate = (d) =>
  new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);

export default function DateTimeField({
  label,
  value = '',
  onChange,
  required = false,
  defaultTime = '09:00',
}) {
  const { tr } = useLanguage();
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const [datePart = '', timePart = ''] = value.split('T');
  const selected = fromDateKey(datePart);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const [invalid, setInvalid] = useState(false);
  const [focusDay, setFocusDay] = useState(() => asDateKey(new Date()));

  const focusDate = fromDateKey(focusDay) || new Date();
  const year = focusDate.getFullYear();
  const month = focusDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 }, (_, i) => {
    const day = i - firstWeekday + 1;
    return day > 0 && day <= daysInMonth ? new Date(year, month, day) : null;
  });

  function show() {
    setFocusDay(asDateKey(selected || new Date()));
    setOpen(true);
  }

  function choose(date) {
    const nextTime = /^\d{2}:\d{2}$/.test(timePart) ? timePart : defaultTime;
    onChange(`${asDateKey(date)}T${nextTime}`);
    setInvalid(false);
    setOpen(false);
    trigger.current?.focus();
  }

  function setTime(raw) {
    const cleaned = raw.replace(/[^\d:]/g, '').slice(0, 5);
    const formatted = /^\d{3,4}$/.test(cleaned) ? `${cleaned.slice(0, 2)}:${cleaned.slice(2)}` : cleaned;
    onChange(`${datePart}T${formatted}`);
  }

  function moveMonth(amount) {
    const target = new Date(year, month + amount, 1);
    const day = Math.min(
      focusDate.getDate(),
      new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
    );
    setFocusDay(asDateKey(new Date(target.getFullYear(), target.getMonth(), day)));
  }

  useLayoutEffect(() => {
    if (!open) return;
    function update() {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const margin = 8;
      const gap = 10;
      const width = Math.min(312, window.innerWidth - 2 * margin);
      const desired = 360;
      const below = window.innerHeight - rect.bottom - gap - margin;
      const above = rect.top - gap - margin;
      let top = rect.bottom + gap;
      if (below < desired) {
        top =
          above >= desired
            ? rect.top - gap - desired
            : Math.max(margin, (window.innerHeight - Math.min(desired, window.innerHeight - 2 * margin)) / 2);
      }
      setPosition({
        left: Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin)),
        top,
        width,
        maxHeight: window.innerHeight - 2 * margin,
      });
    }
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  // Promote calendar popover to the browser top layer so it renders above native <dialog>.showModal()
  useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !position || !el) return;
    if (typeof el.showPopover === 'function') {
      try {
        if (!el.matches(':popover-open')) el.showPopover();
      } catch {}
    }
    return () => {
      if (typeof el.hidePopover === 'function') {
        try {
          if (el.matches(':popover-open')) el.hidePopover();
        } catch {}
      }
    };
  }, [open, position]);

  useEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!root.current?.contains(e.target) && !panel.current?.contains(e.target)) {
        setOpen(false);
      }
    }
    function escape(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', escape, true);
    };
  }, [open]);

  useEffect(() => {
    if (open && position) {
      panel.current?.querySelector(`[data-day="${focusDay}"]`)?.focus({ preventScroll: true });
    }
  }, [open, focusDay, position]);

  function calendarKey(event, date) {
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key in offsets) {
      event.preventDefault();
      const next = new Date(date);
      next.setDate(next.getDate() + offsets[event.key]);
      setFocusDay(asDateKey(next));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = new Date(date);
      next.setDate(next.getDate() + (event.key === 'Home' ? -date.getDay() : 6 - date.getDay()));
      setFocusDay(asDateKey(next));
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      moveMonth(event.key === 'PageUp' ? -1 : 1);
    }
  }

  const portalTarget =
    typeof document !== 'undefined' ? trigger.current?.closest('dialog') || document.body : null;

  return (
    <div className="date-field" ref={root}>
      <span className="date-field__label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </span>
      <div className="date-field__controls">
        <input
          className="date-field__validation"
          aria-hidden="true"
          tabIndex={-1}
          value={selected ? datePart : ''}
          onChange={() => {}}
          required={required}
          onInvalid={(e) => {
            e.preventDefault();
            setInvalid(true);
            show();
          }}
        />
        <button
          ref={trigger}
          type="button"
          className={'date-field__date' + (open ? ' is-open' : '') + (invalid ? ' is-invalid' : '')}
          aria-label={`${label} date${selected ? `: ${displayDate(selected)}` : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => (open ? setOpen(false) : show())}
        >
          <CalendarDays size={17} aria-hidden="true" />
          <span>{selected ? displayDate(selected) : 'Select date'}</span>
        </button>
        <div className="date-field__time">
          <Clock size={15} aria-hidden="true" />
          <input
            aria-label={`${label} time, 24-hour format`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="HH:MM"
            title="Enter time in 24-hour format, for example 09:30"
            pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]"
            maxLength={5}
            required={required}
            value={timePart}
            onFocus={() => setOpen(false)}
            onChange={(e) => setTime(e.target.value)}
          />
          <span className="date-field__hint" aria-hidden="true">
            24h
          </span>
        </div>
      </div>

      {open &&
        position &&
        portalTarget &&
        createPortal(
          <div
            ref={panel}
            id={id}
            popover="manual"
            className="calendar-popover"
            role="dialog"
            aria-label={`Choose ${label.toLowerCase()} date`}
            style={position}
          >
            <div className="calendar-popover__label">{label} date</div>
            <div className="calendar-popover__header">
              <strong aria-live="polite">{monthLabel(focusDate)}</strong>
              <div>
                <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}>
                  <ChevronLeft size={17} />
                </button>
                <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
            <div className="calendar-popover__week" aria-hidden="true">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="calendar-popover__grid">
              {cells.map((date, index) =>
                date ? (
                  <button
                    type="button"
                    key={asDateKey(date)}
                    data-day={asDateKey(date)}
                    aria-label={displayDate(date)}
                    aria-pressed={datePart === asDateKey(date)}
                    tabIndex={focusDay === asDateKey(date) ? 0 : -1}
                    className={
                      (datePart === asDateKey(date) ? 'is-selected ' : '') +
                      (asDateKey(date) === asDateKey(new Date()) ? 'is-today' : '')
                    }
                    onFocus={() => setFocusDay(asDateKey(date))}
                    onKeyDown={(e) => calendarKey(e, date)}
                    onClick={() => choose(date)}
                  >
                    {date.getDate()}
                  </button>
                ) : (
                  <span key={`empty-${index}`} />
                )
              )}
            </div>
            <div className="calendar-popover__footer">
              <button
                type="button"
                onClick={() => {
                  const today = new Date();
                  setFocusDay(asDateKey(today));
                  choose(today);
                }}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  setFocusDay(asDateKey(tomorrow));
                  choose(tomorrow);
                }}
              >
                Tomorrow
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  trigger.current?.focus();
                }}
              >
                {tr("Done")}
              </button>
            </div>
          </div>,
          portalTarget
        )}
    </div>
  );
}
