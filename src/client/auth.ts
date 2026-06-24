import { readonly, ref } from "vue";
import { apiRequest, setCsrfToken } from "./api";

export interface AuthUser {
  username: string;
  role: "admin";
}

interface SessionResponse {
  user: AuthUser | null;
}

interface LoginResponse {
  user: AuthUser;
  csrfToken: string;
}

const user = ref<AuthUser | null>(null);
const isReady = ref(false);
let initialized = false;

export async function loadSession(force = false): Promise<AuthUser | null> {
  if (initialized && !force) {
    return user.value;
  }

  try {
    const response = await apiRequest<SessionResponse>("/api/auth/session");
    user.value = response.user;
    initialized = true;
    return user.value;
  } finally {
    isReady.value = true;
  }
}

export async function login(username: string, password: string): Promise<void> {
  const response = await apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  user.value = response.user;
  initialized = true;
  isReady.value = true;
  setCsrfToken(response.csrfToken);
}

export async function logout(): Promise<void> {
  await apiRequest<{ ok: true }>("/api/auth/logout", { method: "POST" });
  user.value = null;
  initialized = true;
  isReady.value = true;
  setCsrfToken(null);
}

export function useAuth() {
  return { user: readonly(user), isReady: readonly(isReady) };
}
