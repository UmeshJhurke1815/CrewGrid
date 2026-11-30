import { AlertTriangle } from 'lucide-react'
import { useEffect, useState } from 'react'
import Button from './Button.jsx'

export default function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', isSubmitting, progress, onCancel, onConfirm }) {
  const [estimatedPercent, setEstimatedPercent] = useState(1)
  useEffect(() => {
    if (!isSubmitting) { setEstimatedPercent(1); return undefined }
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      // A normal large roster is expected to take about 15 minutes.  Stop at
      // 95% until the server confirms completion, rather than falsely showing
      // 100% before the result has been saved.
      const elapsed = Date.now() - startedAt
      setEstimatedPercent(Math.min(95, Math.max(1, Math.floor((elapsed / 900000) * 95))))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isSubmitting])
  if (!open) return null
  const serverProgress = progress || window.__srmsGenerationProgress
  const percent = Math.max(estimatedPercent, serverProgress?.percent || 0)
  const stage = serverProgress?.stage || 'Generating roster entries'
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><div className="w-full max-w-md rounded-card bg-white p-6 shadow-2xl"><div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-700"><AlertTriangle size={20} /></span><div><h2 id="confirm-title" className="font-semibold text-ink">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{description}</p></div></div>{isSubmitting && <div className="mt-5" aria-live="polite"><div className="flex items-center justify-between gap-3 text-sm"><span className="font-medium text-ink">{stage}</span><span className="shrink-0 font-semibold text-brand-600">{percent}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Roster generation progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><div className="h-full rounded-full bg-brand-500 transition-all duration-500" style={{ width: `${percent}%` }} /></div><p className="mt-2 text-xs text-muted">This is an estimated percentage and can take about 15 minutes. It will reach 100% only after the server confirms completion.</p></div>}<div className="mt-6 flex justify-end gap-3"><Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</Button><Button onClick={onConfirm} disabled={isSubmitting}>{isSubmitting ? 'Working...' : confirmLabel}</Button></div></div></div>
}
