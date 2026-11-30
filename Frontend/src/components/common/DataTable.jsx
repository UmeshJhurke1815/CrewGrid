export default function DataTable({ columns, rows, renderRow }) {
  return <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card"><table className="min-w-full divide-y divide-border text-left text-sm"><thead className="bg-slate-50"><tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-5 py-3.5 font-semibold text-ink">{column}</th>)}</tr></thead><tbody className="divide-y divide-border">{rows.map(renderRow)}</tbody></table></div>
}
