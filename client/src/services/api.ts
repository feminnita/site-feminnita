const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}


async function send<T>(method: string, path: string, body?: unknown, timeoutMs = 35000): Promise<T | null> {

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: "include",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Sem timeout, um backend que não responde deixa a tela girando pra
      // sempre (ex.: "Finalizar Pedido"). 35s cobre o cold-start da Render e
      // ainda vem depois do timeout de 20s do Asaas no backend.
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new ApiError("O servidor demorou para responder. Tente novamente.", 408);
    }
    throw new ApiError("Falha de conexão. Verifique sua internet e tente novamente.", 0);
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      (data as { error?: string } | null)?.error ?? "Erro inesperado. Tente novamente",
      response.status,
    );
  }

  return data as T | null;
}

// revalidate (segundos): só no servidor — guarda a resposta no cache de dados
// do Next por esse tempo. No navegador o campo `next` é ignorado.
export async function apiGet<T>(path: string, revalidate?: number): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      credentials: "include",
      ...(revalidate !== undefined ? { next: { revalidate } } : {}),
    });

    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function apiPost<T>(path: string, body?: unknown, timeoutMs?: number): Promise<T | null> {
  return send<T>("POST", path, body, timeoutMs);
}

export function apiPut<T>(path: string, body?: unknown): Promise<T | null> {
  return send<T>("PUT", path, body);
}


export { API_URL };
