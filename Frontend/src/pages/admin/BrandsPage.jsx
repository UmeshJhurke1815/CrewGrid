import MasterDataPage from './MasterDataPage.jsx'
import { createBrand as create, deactivateBrand as deactivate, getBrand as get, listBrands as list, updateBrand as update } from '../../services/brandService.js'

const resource = { list, get, create, update, deactivate }

const fields = [
  { name: 'brandName', label: 'Brand name', required: true },
  { name: 'brandCode', label: 'Brand code', required: true },
  { name: 'country', label: 'Country code', required: true, maxLength: 2, pattern: /^[A-Za-z]{2}$/, validationMessage: 'Use a two-letter ISO country code.' },
  { name: 'region', label: 'Region', hint: 'Optional; use a non-empty value when provided.' },
  { name: 'timezone', label: 'Timezone', defaultValue: 'Asia/Kolkata', hint: 'Use an IANA timezone, for example Asia/Kolkata.' },
  { name: 'description', label: 'Description' },
]

const payload = (values) => {
  const data = { brandName: values.brandName.trim(), brandCode: values.brandCode.trim(), country: values.country.trim() }
  if (values.description !== '') data.description = values.description
  if (values.region.trim()) data.region = values.region.trim(); else data.region = null
  if (values.timezone.trim()) data.timezone = values.timezone.trim()
  return data
}

export default function BrandsPage() {
  return <MasterDataPage title="Brands" description="Maintain the brands available for roster assignments." fields={fields} columns={[{ label: 'Name', value: (item) => item.brandName }, { label: 'Code', value: (item) => item.brandCode }, { label: 'Country', value: (item) => item.country }, { label: 'Timezone', value: (item) => item.timezone || 'Not set' }]} resource={resource} toPayload={payload} />
}
