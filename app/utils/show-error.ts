import { Platform, ToastAndroid, Alert } from 'react-native'
import { formatError } from './format-error'

// Uses React Native's built-in toast (react-native-snackbar from the template fails on the current Android Gradle plugin).
export function showError(title: string, error: unknown) {
  const text = `${title}: ${formatError(error)}`
  if (Platform.OS === 'android') ToastAndroid.show(text, ToastAndroid.LONG)
  else Alert.alert(title, formatError(error))
  console.log(text, error)
}
