import { Alert } from 'react-native'
import { formatError } from './format-error'

// A dialog (not a toast) so the full wallet / network error can be read and screenshotted.
export function showError(title: string, error: unknown) {
  const text = formatError(error)
  Alert.alert(title, text)
  console.log(`${title}: ${text}`, error)
}
