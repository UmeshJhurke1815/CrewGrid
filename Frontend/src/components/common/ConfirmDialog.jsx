import { AlertTriangle } from 'lucide-react'
import Button from './Button.jsx'

export default function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', isSubmitting, onCancel, onConfirm }) {
  if (!open) return null
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><div className="w-full max-w-md rounded-card bg-white p-6 shadow-2xl"><div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-700"><AlertTriangle size={20} /></span><div><h2 id="confirm-title" className="font-semibold text-ink">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{description}</p></div></div><div className="mt-6 flex justify-end gap-3"><Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</Button><Button onClick={onConfirm} disabled={isSubmitting}>{isSubmitting ? 'Working...' : confirmLabel}</Button></div></div></div>
}
