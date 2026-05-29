// ═══════════════════════════════════════════════════════════════
//  API CLIENT
//  Central HTTP client for all backend API calls.
//  Handles JWT token management, error handling, and response parsing.
//
//  The token is stored in localStorage under "auth_token".
//  All authenticated requests automatically attach the Bearer header.
// ═══════════════════════════════════════════════════════════════

const TOKEN_KEY = "auth_token";

/** Get stored JWT token */
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

/** Save JWT token */
export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

/** Remove JWT token (on logout) */
export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

/** Whether a token exists */
export function hasToken(): boolean {
  return !!localStorage.getItem(TOKEN_KEY);
}

// ── Core fetch wrapper ────────────────────────────────────────────
interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: { type: string; message: string };
  message?: string;
  [key: string]: any;
}

async function request<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(url, { ...options, headers });
    const json = await res.json();
    return json;
  } catch (err) {
    console.error("[API]", url, err);
    return { success: false, message: "Network error" };
  }
}

// ── Convenience methods ───────────────────────────────────────────
export const api = {
  get: <T = any>(url: string) => request<T>(url),

  post: <T = any>(url: string, body: any) =>
    request<T>(url, { method: "POST", body: JSON.stringify(body) }),

  patch: <T = any>(url: string, body: any) =>
    request<T>(url, { method: "PATCH", body: JSON.stringify(body) }),

  put: <T = any>(url: string, body: any) =>
    request<T>(url, { method: "PUT", body: JSON.stringify(body) }),

  delete: <T = any>(url: string) =>
    request<T>(url, { method: "DELETE" }),
};
