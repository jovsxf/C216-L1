import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ServicesPage } from "../../src/pages/ServicesPage";
import { callsTo, jsonResponse, mockApi, SERVICE } from "../helpers";

it("mostra carregando e depois a lista de serviços", async () => {
  mockApi({ "GET /services": [SERVICE] });
  render(<ServicesPage />);

  expect(screen.getByText("Carregando serviços...")).toBeInTheDocument();
  expect(await screen.findByText("Corte")).toBeInTheDocument();
  expect(screen.getByText(/1h · R\$\s?50,00/)).toBeInTheDocument();
});

it("cadastra um serviço e recarrega a lista", async () => {
  const user = userEvent.setup();
  let services = [];
  const fetchMock = mockApi({
    "GET /services": () => jsonResponse(services),
    "POST /services": (body) => {
      services = [{ ...body, id: 2, active: true }];
      return jsonResponse(services[0], { status: 201 });
    },
  });
  render(<ServicesPage />);
  await screen.findByText("Nenhum serviço cadastrado ainda.");

  await user.type(screen.getByLabelText("Nome do serviço"), "Escova");
  await user.type(screen.getByLabelText("Preço (R$)"), "40");
  await user.click(screen.getByRole("button", { name: "Cadastrar serviço" }));

  expect(
    await screen.findByText('Serviço "Escova" cadastrado.'),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole("list")).getByText("Escova"),
  ).toBeInTheDocument();
  expect(callsTo(fetchMock, "POST", "/services")).toHaveLength(1);
});

it("edita um serviço com PATCH", async () => {
  const user = userEvent.setup();
  const fetchMock = mockApi({
    "GET /services": [SERVICE],
    "PATCH /services/1": (body) => jsonResponse({ ...SERVICE, ...body }),
  });
  render(<ServicesPage />);

  await user.click(await screen.findByRole("button", { name: "Editar" }));
  const price = screen.getByLabelText("Preço (R$)");
  await user.clear(price);
  await user.type(price, "65");
  await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

  expect(
    await screen.findByText('Serviço "Corte" atualizado.'),
  ).toBeInTheDocument();
  const [, options] = callsTo(fetchMock, "PATCH", "/services/1")[0];
  expect(JSON.parse(options.body).price).toBe("65.00");
});

it("mostra o erro 409 ao excluir serviço com agendamentos", async () => {
  const user = userEvent.setup();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  mockApi({
    "GET /services": [SERVICE],
    "DELETE /services/1": () =>
      jsonResponse(
        { detail: "O serviço possui agendamentos e não pode ser excluído" },
        { status: 409 },
      ),
  });
  render(<ServicesPage />);

  await user.click(await screen.findByRole("button", { name: "Excluir" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "possui agendamentos",
  );
  expect(window.confirm).toHaveBeenCalled();
});

it("não exclui quando o usuário cancela a confirmação", async () => {
  const user = userEvent.setup();
  vi.spyOn(window, "confirm").mockReturnValue(false);
  const fetchMock = mockApi({ "GET /services": [SERVICE] });
  render(<ServicesPage />);

  await user.click(await screen.findByRole("button", { name: "Excluir" }));

  expect(callsTo(fetchMock, "DELETE", "/services/1")).toHaveLength(0);
});

it("mostra erro quando a API está fora do ar", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
  render(<ServicesPage />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não foi possível conectar à API.",
  );
});
