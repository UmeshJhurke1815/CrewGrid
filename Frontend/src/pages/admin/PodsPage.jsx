import MasterDataPage from './MasterDataPage.jsx'
import { createPod as create, deactivatePod as deactivate, getPod as get, listPods as list, updatePod as update } from '../../services/podService.js'
import { objectIdPattern } from '../../utils/validation.js'

const resource = { list, get, create, update, deactivate }

const fields = [
  { name: 'podName', label: 'Pod name', required: true },
  { name: 'podCode', label: 'Pod code', required: true },
  { name: 'podLeadId', label: 'Pod lead employee ID', required: true, pattern: objectIdPattern, validationMessage: 'Enter a valid 24-character employee ID.', hint: 'The API has no employee-list endpoint; use the ID returned when an employee is created.', getValue: (record) => typeof record.podLeadId === 'object' ? record.podLeadId._id : record.podLeadId },
  { name: 'description', label: 'Description' },
]

const payload = (values) => ({ podName: values.podName.trim(), podCode: values.podCode.trim(), podLeadId: values.podLeadId.trim(), description: values.description })
const leadName = (lead) => typeof lead === 'object' ? `${lead.fullName} (${lead.employeeCode})` : lead || 'Not available'

export default function PodsPage() {
  return <MasterDataPage title="Pods" description="Create and maintain pods. A pod lead must be an active employee who is not already assigned to another pod." fields={fields} columns={[{ label: 'Name', value: (item) => item.podName }, { label: 'Code', value: (item) => item.podCode }, { label: 'Pod lead', value: (item) => leadName(item.podLeadId) }]} resource={resource} toPayload={payload} />
}
