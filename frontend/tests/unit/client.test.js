import { expect, it, vi } from "vitest";
import { listAppointments } from "../../src/api/appointments";
import { API_URL, request, toQuery } from "../../src/api/client";
import { createService, deleteService } from "../../src/api/services";
import { jsonResponse } from "../helpers";

it("envia JSON com método e cabeçalho corretos", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(jsonResponse({ id: 1 }, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);

  await createService({ name: "Corte" });

  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe(`${API_URL}/services`);
  expect(options.method).toBe("POST");
  expect(options.headers).toEqual({ "Content-Type": "application/json" });
  expect(JSON.parse(options.body)).toEqual({ name: "Corte" });
});

it("monta a query string apenas com filtros preenchidos", async () => {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
  vi.stubGlobal("fetch", fetchMock);

  await listAppointments({ date: "2030-12-10", status: "", client: "ana" });

  expect(fetchMock.mock.calls[0][0]).toBe(
    `${API_URL}/appointments?date=2030-12-10&client=ana`,
  );
  expect(toQuery({})).toBe("");
});

it("retorna null em respostas 204", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, status: 204, json: vi.fn() }),
  );
  await expect(deleteService(1)).resolves.toBeNull();
});

it("usa o detail da API como mensagem de erro", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ detail: "Horário indisponível" }, { status: 409 }),
      ),
  );
  await expect(request("/x")).rejects.toMatchObject({
    message: "Horário indisponível",
    status: 409,
  });
});

it("resume erros de validação 422 do FastAPI", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ detail: [{ msg: "campo inválido" }] }, { status: 422 }),
      ),
  );
  await expect(request("/x")).rejects.toThrow(
    "Dados inválidos: campo inválido",
  );
});

it("informa quando a API está inacessível", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
  await expect(request("/x")).rejects.toThrow(
    "Não foi possível conectar à API.",
  );
});
