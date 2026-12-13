export async function parseApiJsonResponse<T>(
  response: Response,
  fallbackError: string
): Promise<T> {
  const rawText = await response.text();
  const trimmed = rawText.trim();
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<');

  if (looksLikeHtml) {
    if (response.status === 403) {
      throw new Error(
        'Gemini API authorization failed (403). Please verify your server API key and billing permissions in Settings > Secrets.'
      );
    }
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new Error(
        'The backend service is temporarily unavailable. Please wait a moment and try again.'
      );
    }
    throw new Error(fallbackError);
  }

  if (!trimmed) {
    if (!response.ok) {
      throw new Error(fallbackError);
    }
    return {} as T;
  }

  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(fallbackError);
  }

  if (!response.ok) {
    const message =
      parsed && typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error.trim()
        : fallbackError;
    throw new Error(message);
  }

  return parsed as T;
}
