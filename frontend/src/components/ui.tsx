import { useEffect, useRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { AlertCircle, LoaderCircle, X } from 'lucide-react'

export function IconButton({ label, className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>
}

export function Heading({ icon, tone = 'mint', title, subtitle, action }: {
  icon: ReactNode; tone?: string; title: string; subtitle?: string; action?: ReactNode
}) {
  return (
    <div className="card-heading">
      <span className={`feature-icon tone-${tone}`} aria-hidden="true">{icon}</span>
      <div className="heading-copy"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  )
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return <div className="skeletons" role="status" aria-label="Загрузка">{Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton" />)}</div>
}

export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="problem" role="alert">
      <AlertCircle size={17} />
      <span>{error instanceof Error ? error.message : 'Не удалось загрузить данные'}</span>
      {retry && <button className="text-button" type="button" onClick={retry}>Повторить</button>}
    </div>
  )
}

export function Button({ pending, children, className = 'button-primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean }) {
  return <button type="button" {...props} className={className} disabled={pending || props.disabled}>
    {pending && <LoaderCircle size={16} className="spinner" aria-hidden="true" />}{children}
  </button>
}

export function Modal({ title, description, children, onClose }: {
  title: string; description?: string; children: ReactNode; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    const previousFocus = document.activeElement
    element?.showModal()
    return () => {
      element?.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [])
  return (
    <dialog
      ref={dialog} className="modal" aria-labelledby="modal-title" aria-describedby={description ? 'modal-description' : undefined}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <div><h2 id="modal-title">{title}</h2>{description && <p id="modal-description">{description}</p>}</div>
          <IconButton label="Закрыть" onClick={onClose}><X size={20} /></IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}
