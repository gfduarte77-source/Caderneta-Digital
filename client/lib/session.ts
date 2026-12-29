export type User = { name: string; email: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const unavailable = "Não foi possível falar com o servidor. Verifique a conexão e tente novamente.";

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    `/api/auth/${path}`,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-caderneta": "1" },
          body: JSON.stringify(body),
        },
  ).catch(() => null);
  const payload = await response?.json().catch(() => null);
  if (!response || !payload) throw new ApiError(unavailable, 503);
  if (!response.ok) throw new ApiError(payload.error || unavailable, response.status);
  return payload as T;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function readSession(): Promise<User | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call<User>("session");
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 503;
      if (status === 401) return null;
      if (status < 500 || attempt >= 5) throw error;
      await pause(3000);
    }
  }
}

export const signIn = (email: string, password: string) => call<User>("login", { email, password });
export const findInvite = (token: string) => call<User>("invite/lookup", { token });
export const activate = (token: string, password: string) => call<{ name: string }>("activate", { token, password });
export const createInvite = (memberId: string) =>
  call<{ token: string; expiresAt: string }>("invite", { memberId });

export async function signOut() {
  await call("logout", {});
  window.location.replace("/");
}
