import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ServiceForm } from "../../src/components/ServiceForm";
import { SERVICE } from "../helpers";

it("valida campos antes de chamar onSubmit", async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<ServiceForm onSubmit={onSubmit} />);

  await user.click(screen.getByRole("button", { name: "Cadastrar serviço" }));

  expect(screen.getByText(/ao menos 2 caracteres/)).toBeInTheDocument();
  expect(screen.getByText(/preço válido/)).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

it("envia os valores normalizados e limpa o formulário", async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<ServiceForm onSubmit={onSubmit} />);

  await user.type(screen.getByLabelText("Nome do serviço"), "Barba");
  await user.clear(screen.getByLabelText("Duração (min)"));
  await user.type(screen.getByLabelText("Duração (min)"), "45");
  await user.type(screen.getByLabelText("Preço (R$)"), "35,5");
  await user.click(screen.getByRole("button", { name: "Cadastrar serviço" }));

  expect(onSubmit).toHaveBeenCalledWith({
    name: "Barba",
    description: null,
    duration_minutes: 45,
    price: "35.50",
  });
  expect(screen.getByLabelText("Nome do serviço")).toHaveValue("");
});

it("preenche os dados no modo edição e permite cancelar", async () => {
  const user = userEvent.setup();
  const onCancel = vi.fn();
  render(
    <ServiceForm service={SERVICE} onSubmit={vi.fn()} onCancel={onCancel} />,
  );

  expect(screen.getByLabelText("Nome do serviço")).toHaveValue("Corte");
  expect(screen.getByLabelText("Preço (R$)")).toHaveValue("50,00");

  await user.click(screen.getByRole("button", { name: "Cancelar edição" }));
  expect(onCancel).toHaveBeenCalled();
});

it("mostra o erro da API e mantém os dados digitados", async () => {
  const user = userEvent.setup();
  const onSubmit = vi
    .fn()
    .mockRejectedValue(new Error("Já existe um serviço com esse nome"));
  render(<ServiceForm onSubmit={onSubmit} />);

  await user.type(screen.getByLabelText("Nome do serviço"), "Corte");
  await user.type(screen.getByLabelText("Preço (R$)"), "10");
  await user.click(screen.getByRole("button", { name: "Cadastrar serviço" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Já existe um serviço com esse nome",
  );
  expect(screen.getByLabelText("Nome do serviço")).toHaveValue("Corte");
});
