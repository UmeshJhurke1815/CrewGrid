import { AlertCircle, Inbox } from 'lucide-react'
import Card from './Card.jsx'
import LoadingState from './LoadingState.jsx'

export function LoadingPanel({ label = 'Loading data' }) { return <Card><LoadingState label={label} /></Card> }

export function ErrorPanel({ message, onRetry }) { return <Card className="border-red-200 bg-red-50"><div className="flex items-start gap-3 text-red-800"><AlertCircle className="mt-0.5 shrink-0" size={19} /><div><p className="font-semibold">Data could not be loaded</p><p className="mt-1 text-sm">{message}</p>{onRetry && <button className="mt-3 text-sm font-semibold underline" onClick={onRetry}>Try again</button>}</div></div></Card> }

export function EmptyPanel({ title = 'Nothing here yet', description }) { return <Card className="grid min-h-56 place-items-center text-center"><div><Inbox className="mx-auto text-muted" size={28} /><h3 className="mt-3 font-semibold text-ink">{title}</h3>{description && <p className="mt-2 max-w-md text-sm leading-6 text-muted">{description}</p>}</div></Card> }
