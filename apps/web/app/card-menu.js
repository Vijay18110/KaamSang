'use client';
import { useLanguage } from './language';
import { useEffect, useId, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export default function CardMenu({ items = [], label = "More actions" }) {
  const { tr } = useLanguage();
  const menuId = useId();
  const triggerId = `${menuId}-trigger`;
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  const supportsPopover =
    typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');
  const supportsFocusGroup =
    typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype;

  function positionFallback() {
    const pop = popoverRef.current;
    const trigger = triggerRef.current;
    if (!pop || !trigger) return;
    if (typeof CSS !== 'undefined' && CSS.supports?.('position-area: block-end')) {
      pop.style.left = '';
      pop.style.top = '';
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const popWidth = Math.max(pop.offsetWidth || 196, 196);
    const popHeight = pop.offsetHeight || 160;
    const margin = 10;
    const left = Math.max(margin, Math.min(rect.right - popWidth, window.innerWidth - popWidth - margin));
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const top =
      spaceBelow >= popHeight + 8 || rect.top < popHeight + 12
        ? Math.min(rect.bottom + 8, window.innerHeight - popHeight - margin)
        : Math.max(margin, rect.top - popHeight - 8);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function closeMenu() {
    const pop = popoverRef.current;
    if (!pop) return;
    if (supportsPopover && pop.matches(':popover-open')) {
      try {
        pop.hidePopover();
      } catch {
        setIsOpen(false);
      }
    } else {
      setIsOpen(false);
    }
  }

  useEffect(() => {
    const pop = popoverRef.current;
    if (!pop || !supportsPopover) return;
    const onToggle = (e) => {
      const nextOpen = e.newState === 'open';
      setIsOpen(nextOpen);
      if (nextOpen) {
        requestAnimationFrame(positionFallback);
      }
    };
    pop.addEventListener('toggle', onToggle);
    return () => pop.removeEventListener('toggle', onToggle);
  }, [supportsPopover]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e) => {
      if (!popoverRef.current?.contains(e.target) && !triggerRef.current?.contains(e.target)) {
        closeMenu();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeMenu();
        triggerRef.current?.focus();
      }
    };
    const onViewportChange = () => closeMenu();
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onViewportChange);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [isOpen]);

  function handleTriggerClick() {
    const pop = popoverRef.current;
    if (!pop) return;
    if (supportsPopover) {
      try {
        pop.togglePopover({ source: triggerRef.current });
        return;
      } catch {
        // fallback below
      }
    }
    setIsOpen((prev) => {
      const next = !prev;
      if (next) requestAnimationFrame(positionFallback);
      return next;
    });
  }

  return (
    <div className="card-more">
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className={`card-more-trigger ${isOpen ? 'is-open' : ''}`}
        aria-label={tr(label)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        data-tip={isOpen ? undefined : tr(label)}
        data-tip-pos="left"
        onClick={handleTriggerClick}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>

      <div
        ref={popoverRef}
        id={menuId}
        popover={supportsPopover ? 'auto' : undefined}
        className={`card-more-popover ${!supportsPopover && isOpen ? 'is-fallback-open' : ''}`.trim()}
      >
        <div
          focusgroup="menu nomemory"
          role={supportsFocusGroup ? undefined : 'menu'}
          aria-labelledby={triggerId}
          className="card-more-list"
        >
          {items.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.label}
                type="button"
                role={supportsFocusGroup ? undefined : 'menuitem'}
                disabled={Boolean(item.disabled)}
                title={item.disabled && item.disabledReason ? item.disabledReason : undefined}
                className={`card-more-item ${item.tone === 'danger' ? 'is-danger' : ''}`}
                onClick={() => {
                  if (item.disabled) return;
                  closeMenu();
                  item.onClick?.();
                }}
              >
                {Icon && <Icon size={15} aria-hidden="true" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
