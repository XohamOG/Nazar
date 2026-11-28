export function formatError(error: unknown): string {
  let text = 'Unknown error occurred'
  if (error instanceof Error) {
    text = error.message
  } else if (error && typeof error === 'object' && 'message' in error) {
    text = String((error as { message: unknown }).message)
  } else if (typeof error === 'string' && error.trim().length > 0) {
    text = error
  }
  // Mobile Wallet Adapter protocol errors carry a numeric code (e.g. -1 declined, -3 not signed)
  const code = (error as { code?: unknown })?.code
  if (code !== undefined && code !== null) text += ` (code ${String(code)})`
  const cause = (error as { cause?: unknown })?.cause
  if (cause instanceof Error && cause.message && !text.includes(cause.message)) text += ` · ${cause.message}`
  return text
}
