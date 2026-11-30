import { useEffect, useState } from 'react'
import Pagination, { PAGE_SIZE, pageSlice } from './Pagination.jsx'

export default function DataTable({ columns, rows, renderRow, pageSize = PAGE_SIZE }) {
  const [page, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  useEffect(() => { setPage((current) => Math.min(current, totalPages)) }, [totalPages])
  const visibleRows = pageSlice(rows, page, pageSize)
  return <><div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card"><table className="min-w-full divide-y divide-border text-left text-sm"><thead className="bg-slate-50"><tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-5 py-3.5 font-semibold text-ink">{column}</th>)}</tr></thead><tbody className="divide-y divide-border">{visibleRows.map(renderRow)}</tbody></table></div><Pagination page={page} totalItems={rows.length} pageSize={pageSize} onPageChange={setPage} /></>
}
