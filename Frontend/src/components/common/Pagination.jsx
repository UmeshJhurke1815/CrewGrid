import { ChevronLeft, ChevronRight } from 'lucide-react'

export const PAGE_SIZE = 10

export function pageSlice(items, page, pageSize = PAGE_SIZE) {
  return items.slice((page - 1) * pageSize, page * pageSize)
}

export default function Pagination({ page, totalItems, onPageChange, pageSize = PAGE_SIZE }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const lastItem = Math.min(page * pageSize, totalItems)
  if (totalItems <= pageSize) return null
  return <nav className="mt-4 flex flex-wrap items-center justify-between gap-3" aria-label="Pagination"><p className="text-sm text-muted">Showing {firstItem}–{lastItem} of {totalItems}</p><div className="flex items-center gap-2"><button type="button" className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-white text-ink hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={17} /></button><span className="min-w-24 text-center text-sm font-medium text-ink">Page {page} of {totalPages}</span><button type="button" className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-white text-ink hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page"><ChevronRight size={17} /></button></div></nav>
}
