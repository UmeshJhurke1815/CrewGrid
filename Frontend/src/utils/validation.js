export const objectIdPattern = /^[a-f\d]{24}$/i

export const isObjectId = (value) => objectIdPattern.test(String(value || '').trim())

export const formatDate = (value) => {
  if (!value) return 'Not set'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString(undefined, { timeZone: 'UTC' })
}
