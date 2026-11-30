import { Eye, Pencil, Plus, Power } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx'
import DataTable from '../../components/common/DataTable.jsx'
import Field from '../../components/common/Field.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import AdminLayout from './AdminLayout.jsx'

const inputClass = 'mt-2 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20'

const initialValues = (fields, record) => Object.fromEntries(fields.map((field) => [field.name, record ? (field.getValue?.(record) ?? record[field.name] ?? field.defaultValue ?? '') : (field.defaultValue ?? '')]))

function RecordForm({ fields, record, onCancel, onSave, isSaving, error }) {
  const [values, setValues] = useState(() => initialValues(fields, record))
  const [errors, setErrors] = useState({})
  const isEditing = Boolean(record)

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    fields.forEach((field) => {
      const value = String(values[field.name] ?? '').trim()
      if (field.required && !value) nextErrors[field.name] = `${field.label} is required.`
      if (value && field.pattern && !field.pattern.test(value)) nextErrors[field.name] = field.validationMessage
    })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    await onSave(values)
  }

  return <Card className="mb-6"><div className="mb-5 flex items-center justify-between"><h3 className="text-lg font-semibold">{isEditing ? `Edit ${record._id}` : 'Create record'}</h3><Button variant="secondary" onClick={onCancel}>Cancel</Button></div><form onSubmit={submit} className="grid gap-5 md:grid-cols-2">{fields.map((field) => <Field key={field.name} label={field.label} hint={field.hint} error={errors[field.name]}><input className={inputClass} type={field.type || 'text'} value={values[field.name]} maxLength={field.maxLength} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} disabled={isSaving} required={field.required} /></Field>)}{error && <p className="md:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">{error}</p>}<div className="flex gap-3 md:col-span-2"><Button type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Create'}</Button><Button variant="secondary" type="button" onClick={onCancel} disabled={isSaving}>Cancel</Button></div></form></Card>
}

export default function MasterDataPage({ title, description, fields, columns, resource, toPayload }) {
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [formRecord, setFormRecord] = useState(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formError, setFormError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [detail, setDetail] = useState(null)
  const [isDetailLoading, setIsDetailLoading] = useState(false)
  const [pendingDeactivation, setPendingDeactivation] = useState(null)
  const [isDeactivating, setIsDeactivating] = useState(false)

  const load = useCallback(async () => {
    try { setItems(await resource.list()); setLoadError('') } catch (error) { setLoadError(error.message) } finally { setIsLoading(false) }
  }, [resource])

  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])

  const openCreate = () => { setNotice(''); setFormError(''); setFormRecord(null); setIsCreating(true) }
  const openEdit = (record) => { setNotice(''); setFormError(''); setIsCreating(true); setFormRecord(record) }
  const closeForm = () => { if (!isSaving) { setIsCreating(false); setFormRecord(null); setFormError('') } }

  const save = async (values) => {
    setFormError(''); setIsSaving(true)
    try {
      const payload = toPayload(values, formRecord)
      const response = formRecord ? await resource.update(formRecord._id, payload) : await resource.create(payload)
      setNotice(response.message || `${title.slice(0, -1)} saved successfully.`)
      closeForm()
      await load()
    } catch (error) { setFormError(error.message) } finally { setIsSaving(false) }
  }

  const viewDetail = async (record) => {
    setDetail(null); setIsDetailLoading(true)
    try { setDetail(await resource.get(record._id)) } catch (error) { setLoadError(error.message) } finally { setIsDetailLoading(false) }
  }

  const deactivate = async () => {
    if (!pendingDeactivation) return
    setIsDeactivating(true)
    try { const response = await resource.deactivate(pendingDeactivation._id); setNotice(response.message || 'Record deactivated successfully.'); setPendingDeactivation(null); await load() } catch (error) { setLoadError(error.message); setPendingDeactivation(null) } finally { setIsDeactivating(false) }
  }

  return <AdminLayout title={title}><PageHeader title={title} description={description} action={<Button onClick={openCreate}><Plus size={17} />Create {title.slice(0, -1)}</Button>} />{notice && <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}{isCreating && <RecordForm fields={fields} record={formRecord} onCancel={closeForm} onSave={save} isSaving={isSaving} error={formError} />}{detail && <Card className="mb-6"><div className="flex items-start justify-between gap-4"><div><h3 className="font-semibold">Record details</h3><dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">{columns.map((column) => <div key={column.label}><dt className="text-muted">{column.label}</dt><dd className="mt-1 font-medium text-ink">{column.value(detail)}</dd></div>)}</dl></div><Button variant="secondary" onClick={() => setDetail(null)}>Close</Button></div></Card>}{isLoading ? <LoadingPanel label={`Loading ${title.toLowerCase()}`} /> : loadError ? <ErrorPanel message={loadError} onRetry={load} /> : items.length === 0 ? <EmptyPanel title={`No ${title.toLowerCase()} yet`} description={`Create the first ${title.slice(0, -1).toLowerCase()} to begin.`} /> : <DataTable columns={[...columns.map((column) => column.label), 'Status', 'Actions']} rows={items} renderRow={(record) => <tr key={record._id}><>{columns.map((column) => <td key={column.label} className="whitespace-nowrap px-5 py-4 text-slate-700">{column.value(record)}</td>)}</><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${record.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{record.isActive ? 'Active' : 'Inactive'}</span></td><td className="px-5 py-4"><div className="flex gap-2"><button className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="View details" onClick={() => viewDetail(record)}><Eye size={17} /></button><button className="rounded-md p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40" aria-label="Edit record" onClick={() => openEdit(record)} disabled={!record.isActive}><Pencil size={17} /></button><button className="rounded-md p-2 text-red-700 hover:bg-red-50 disabled:opacity-40" aria-label="Deactivate record" onClick={() => setPendingDeactivation(record)} disabled={!record.isActive}><Power size={17} /></button></div></td></tr>} />}{isDetailLoading && <p className="mt-4 text-sm text-muted">Loading record details...</p>}<ConfirmDialog open={Boolean(pendingDeactivation)} title="Deactivate this record?" description="This cannot be undone from the current API. The record will remain in the system but will be marked inactive." confirmLabel="Deactivate" isSubmitting={isDeactivating} onCancel={() => setPendingDeactivation(null)} onConfirm={deactivate} /></AdminLayout>
}
