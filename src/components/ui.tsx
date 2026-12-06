import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Check, ClipboardCopy, X } from 'lucide-react';

/* ---------- Toast ---------- */
type Toast = { id: number; message: string; kind: 'ok' | 'err' };
type ToastCtx = { push: (message: string, kind?: 'ok' | 'err') => void };
const ToastContext = createContext<ToastCtx>({ push: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((message: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.kind === 'ok' ? <Check size={15} color="#34d399" /> : <X size={15} color="#f87171" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ---------- Copy ---------- */
export function CopyButton({ value, label = 'نسخ', className = 'btn ghost sm' }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const { push } = useToast();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (err) {
      push('المتصفح منع النسخ — انسخ يدوي', 'err');
    }
  };

  return (
    <button type="button" className={className} onClick={copy} title="نسخ">
      {copied ? <Check size={13} /> : <ClipboardCopy size={13} />}
      {copied ? 'اتنسخ' : label}
    </button>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <h2 style={{ fontSize: 16 }}>{title}</h2>
            {subtitle && <p className="small dim">{subtitle}</p>}
          </div>
          <div className="spacer" />
          <button type="button" className="btn icon ghost" onClick={onClose} aria-label="غلق">
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Misc ---------- */
export function Empty({ icon, title, hint }: { icon?: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="empty">
      {icon}
      <strong style={{ color: 'var(--text)' }}>{title}</strong>
      {hint && <span className="small" style={{ maxWidth: 420 }}>{hint}</span>}
    </div>
  );
}

export function SelectorField({
  label,
  values,
  onChange,
  placeholder,
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const add = (value: string) => onChange([...values, value]);
  return (
    <div className="selector-group">
      <h4>
        {label} <span className="dim" style={{ fontWeight: 400 }}>({values.length})</span>
      </h4>
      {values.map((value, index) => (
        <div className="selector-row" key={`${label}-${index}`}>
          <input
            className="mono"
            value={value}
            onChange={(e) => {
              const next = [...values];
              next[index] = e.target.value;
              onChange(next);
            }}
            placeholder={placeholder}
          />
          <button type="button" className="btn ghost icon" onClick={() => onChange(values.filter((_, i) => i !== index))} title="حذف">
            <X size={13} />
          </button>
        </div>
      ))}
      <button type="button" className="btn ghost sm" onClick={() => add('')}>
        + إضافة selector
      </button>
    </div>
  );
}
