import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import App from "../../src/App";
import {
  APPOINTMENT,
  callsTo,
  jsonResponse,
  mockApi,
  SERVICE,
  SUMMARY,
} from "../helpers";

function setup(overrides = {}) {
  let appointments = [APPOINTMENT];
  let summary = SUMMARY;
  return mockApi({
    "GET /appointments/summary": () => jsonResponse(summary),
    "GET /services": [SERVICE],
    "GET /appointments": () => jsonResponse(appointments),
    "PATCH /appointments/10/status": (body) => {
      appointments = [{ ...APPOINTMENT, status: body.status }];
      summary = { ...SUMMARY, scheduled: 0, canceled: 1 };
      return jsonResponse(appointments[0]);
    },
    "DELETE /appointments/10": () => {
      appointments = [];
      return { ok: true, status: 204, json: vi.fn() };
    },
    ...overrides,
  });
}

it("mostra o resumo e a agenda vindos da API", async () => {
  setup();
  render(<App />);

  expect(
    screen.getByRole("heading", { name: "Agenda Fácil" }),
  ).toBeInTheDocument();
  expect(await screen.findByText("Ana Souza")).toBeInTheDocument();
  const summary = screen.getByLabelText("Resumo dos agendamentos");
  expect(within(summary).getByText("Agendados").nextSibling).toHaveTextContent(
    "1",
  );
});

it("cancela um agendamento e atualiza resumo e lista", async () => {
  const user = userEvent.setup();
  setup();
  render(<App />);

  await user.click(await screen.findByRole("button", { name: "Cancelar" }));

  expect(
    await screen.findByText("Agendamento de Ana Souza cancelado."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Cancelado", { selector: ".badge" }),
  ).toBeInTheDocument();
  const summary = screen.getByLabelText("Resumo dos agendamentos");
  expect(within(summary).getByText("Cancelados").nextSibling).toHaveTextContent(
    "1",
  );
});

it("mostra o erro da regra de negócio ao concluir antes do horário", async () => {
  const user = userEvent.setup();
  setup({
    "PATCH /appointments/10/status": () =>
      jsonResponse(
        {
          detail:
            "Não é possível concluir um atendimento que ainda não começou",
        },
        { status: 422 },
      ),
  });
  render(<App />);

  await user.click(await screen.findByRole("button", { name: "Concluir" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "ainda não começou",
  );
});

it("exclui um agendamento após confirmação", async () => {
  const user = userEvent.setup();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const fetchMock = setup();
  render(<App />);

  await user.click(await screen.findByRole("button", { name: "Excluir" }));

  expect(
    await screen.findByText("Nenhum agendamento encontrado."),
  ).toBeInTheDocument();
  expect(callsTo(fetchMock, "DELETE", "/appointments/10")).toHaveLength(1);
});

it("aplica o filtro de status na consulta", async () => {
  const user = userEvent.setup();
  const fetchMock = setup();
  render(<App />);
  await screen.findByText("Ana Souza");

  await user.selectOptions(
    screen.getByLabelText("Filtrar por status"),
    "cancelado",
  );

  await vi.waitFor(() => {
    const urls = callsTo(fetchMock, "GET", "/appointments").map(([url]) => url);
    expect(urls.at(-1)).toContain("status=cancelado");
  });
});

it("alterna para a aba de serviços", async () => {
  const user = userEvent.setup();
  setup();
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Serviços" }));

  expect(await screen.findByText("Corte")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Cadastrar serviço" }),
  ).toBeInTheDocument();
});

it("busca por cliente só depois que o usuário para de digitar", async () => {
  const user = userEvent.setup();
  const fetchMock = setup();
  render(<App />);
  await screen.findByText("Ana Souza");
  const before = callsTo(fetchMock, "GET", "/appointments").length;

  await user.type(screen.getByLabelText("Filtrar por cliente"), "Ana");

  await vi.waitFor(() => {
    const calls = callsTo(fetchMock, "GET", "/appointments");
    expect(calls.at(-1)[0]).toContain("client=Ana");
  });
  // Uma única requisição para "Ana", em vez de uma por letra digitada.
  expect(callsTo(fetchMock, "GET", "/appointments").length).toBe(before + 1);
});

it("ignora respostas antigas que chegam fora de ordem", async () => {
  const user = userEvent.setup();
  const pending = [];
  setup({
    "GET /appointments": (_, url) =>
      url.includes("status=")
        ? new Promise((resolve) => pending.push({ url, resolve }))
        : jsonResponse([APPOINTMENT]),
  });
  render(<App />);
  await screen.findByText("Ana Souza");

  const status = screen.getByLabelText("Filtrar por status");
  await user.selectOptions(status, "concluido");
  await user.selectOptions(status, "cancelado");
  await vi.waitFor(() => expect(pending).toHaveLength(2));

  // A resposta mais recente (cancelado) chega primeiro; a antiga, depois.
  pending[1].resolve(jsonResponse([]));
  expect(
    await screen.findByText("Nenhum agendamento encontrado."),
  ).toBeInTheDocument();
  pending[0].resolve(jsonResponse([{ ...APPOINTMENT, client_name: "Antiga" }]));
  await new Promise((resolve) => setTimeout(resolve, 50));

  expect(screen.queryByText("Antiga")).not.toBeInTheDocument();
});
