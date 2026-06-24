interface ApiErrorBody {
  error?: string;
}

let csrfToken: string | null = null;

async function parseResponse<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & ApiErrorBody;

  if (!response.ok) {
    throw new Error(body.error ?? `请求失败：${response.status}`);
  }

  return body;
}

export async function getCsrfToken(): Promise<string> {
  if (csrfToken) {
    return csrfToken;
  }

  const response = await fetch("/api/auth/csrf", { credentials: "same-origin" });
  const body = await parseResponse<{ csrfToken: string }>(response);
  csrfToken = body.csrfToken;
  return csrfToken;
}

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

export async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const method = init.method?.toUpperCase() ?? "GET";
  const headers = new Headers(init.headers);

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers.set("x-csrf-token", await getCsrfToken());
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: "same-origin",
  });

  return parseResponse<T>(response);
}
