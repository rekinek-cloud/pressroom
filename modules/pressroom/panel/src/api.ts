// Calls to the server. Every error comes back as a sentence the screen can show.
export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/pressroom${url}`, {
      method,
      headers: { "x-pressroom": "1", ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Brak połączenia z serwerem. Sprawdź internet i spróbuj jeszcze raz.");
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && location.pathname !== "/logowanie") go("/logowanie");
  if (!res.ok) throw new Error(data?.error ?? "Coś poszło nie tak. Spróbuj jeszcze raz.");
  return data as T;
}

export function go(path: string) {
  history.pushState(null, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
  scrollTo(0, 0);
}
