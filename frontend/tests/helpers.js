import { vi } from "vitest";
import { API_URL } from "../src/api/client";

export function jsonResponse(data, { status = 200 } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
  };
}

/**
 * Substitui o fetch global por um "roteador" de respostas falsas.
 * routes: { "GET /services": data | (body, url) => jsonResponse(...) }
 * A chave usa o caminho sem a query string.
 */
export function mockApi(routes) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method ?? "GET";
    const path = url.replace(API_URL, "").split("?")[0];
    const handler = routes[`${method} ${path}`];
    if (handler === undefined) {
      throw new Error(`Rota não mockada: ${method} ${path}`);
    }
    if (typeof handler === "function") {
      const body = options.body ? JSON.parse(options.body) : undefined;
      return handler(body, url);
    }
    return jsonResponse(handler);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function callsTo(fetchMock, method, path) {
  return fetchMock.mock.calls.filter(
    ([url, options = {}]) =>
      (options.method ?? "GET") === method &&
      url.replace(API_URL, "").split("?")[0] === path,
  );
}

export const SERVICE = {
  id: 1,
  name: "Corte",
  description: "Corte masculino",
  duration_minutes: 60,
  price: "50.00",
  active: true,
};

export const APPOINTMENT = {
  id: 10,
  client_name: "Ana Souza",
  client_phone: "(35) 99999-0000",
  service_id: 1,
  service: { id: 1, name: "Corte", duration_minutes: 60 },
  starts_at: "2030-12-10T10:00:00",
  ends_at: "2030-12-10T11:00:00",
  price: "50.00",
  status: "agendado",
  notes: null,
};

export const SUMMARY = {
  total: 1,
  scheduled: 1,
  completed: 0,
  canceled: 0,
  revenue: "0.00",
};
