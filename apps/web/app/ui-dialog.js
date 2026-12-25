'use client';
import { useLanguage } from './language';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (typeof window === 'undefined' || !window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return typeof window !== 'undefined' && Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

export async function closeDialogWithAnimation(dialog) {
  if (!dialog || !dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) dialog.close();
}

export default function ModalDialog({
  open,
  onClose,
  title,
  eyebrow,
  children,
  className = '',
  idPrefix = 'modal',
  ariaLabel,
}) {
  const { tr } = useLanguage();
  const dialogRef = useRef(null);
  const titleId = `${idPrefix}-title`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.removeAttribute('data-closing');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      closeDialogWithAnimation(dialog);
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event) => {
      if (dialog.querySelector('.calendar-popover')) {
        event.preventDefault();
        return;
      }
      if (event.cancelable) {
        event.preventDefault();
        closeDialogWithAnimation(dialog);
      }
    };

    const handleClose = () => {
      dialog.returnValue = '';
      onClose?.();
    };

    // Fallback for browsers without native closedby="any" support
    let pressedOutside = false;
    const isOutside = (e) => {
      if (e.target instanceof Node && dialog.contains(e.target) && e.target !== dialog) {
        return false;
      }
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handlePointerDown = (e) => {
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        pressedOutside = isOutside(e);
      }
    };
    const handlePointerUp = (e) => {
      if (!('closedBy' in HTMLDialogElement.prototype) && pressedOutside && isOutside(e)) {
        pressedOutside = false;
        closeDialogWithAnimation(dialog);
      }
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onClose]);

  const requestClose = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      closeDialogWithAnimation(dialog);
    } else {
      onClose?.();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={title ? titleId : undefined}
      aria-label={!title ? ariaLabel : undefined}
      className={`ks-modal ${className}`.trim()}
    >
      <div className="ks-modal-inner">
        <div className="ks-modal-hero">
          <div className="ks-modal-hero-copy">
            {eyebrow && <div className="ks-modal-eyebrow">{eyebrow}</div>}
            {title && (
              <h1 id={titleId} className="ks-modal-title">
                {title}
              </h1>
            )}
          </div>
          <button
            type="button"
            className="ks-modal-close"
            aria-label={tr("Close dialog")}
            data-tip={tr("Close (Esc)")}
            data-tip-pos="left"
            onClick={requestClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="ks-modal-body">{open ? children : null}</div>
      </div>
    </dialog>
  );
}
