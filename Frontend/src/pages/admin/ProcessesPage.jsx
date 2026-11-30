import MasterDataPage from './MasterDataPage.jsx'
import { createProcess as create, deactivateProcess as deactivate, getProcess as get, listProcesses as list, updateProcess as update } from '../../services/processService.js'

const resource = { list, get, create, update, deactivate }

const fields = [
  { name: 'processName', label: 'Process name', required: true },
  { name: 'processCode', label: 'Process code', required: true },
  { name: 'description', label: 'Description' },
]

const payload = (values) => ({ processName: values.processName.trim(), processCode: values.processCode.trim(), description: values.description })

export default function ProcessesPage() {
  return <MasterDataPage title="Processes" description="Maintain process definitions that can be assigned to employees." fields={fields} columns={[{ label: 'Name', value: (item) => item.processName }, { label: 'Code', value: (item) => item.processCode }, { label: 'Description', value: (item) => item.description || '—' }]} resource={resource} toPayload={payload} />
}
