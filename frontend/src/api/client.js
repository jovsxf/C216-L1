export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function describeDetail(detail) {
  if (typeof detail === "string") return detail;
  // Erros 422 do FastAPI vêm como lista: [{ loc, msg }, ...].
  if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
    return `Dados inválidos: ${detail.map((item) => item.msg).join("; ")}`;
  }
  return null;
}

async function readDetail(response) {
  try {
    const data = await response.json();
    return describeDetail(data?.detail);
  } catch {
    return null;
  }
}

/**
 * Faz uma requisição à API e devolve o JSON (ou null em 204).
 * Lança ApiError com a mensagem enviada pelo backend quando possível.
 */
export async function request(path, { method = "GET", body } = {}, fallback) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new ApiError("Não foi possível conectar à API.", 0);
  }

  if (!response.ok) {
    const detail = await readDetail(response);
    throw new ApiError(
      detail ?? fallback ?? "Erro inesperado.",
      response.status,
    );
  }

  return response.status === 204 ? null : response.json();
}

export function toQuery(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, value);
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}
