import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AppointmentList } from "../../src/components/AppointmentList";
import { APPOINTMENT } from "../helpers";

function renderList(appointments, handlers = {}) {
  const props = {
    onEdit: vi.fn(),
    onStatus: vi.fn(),
    onDelete: vi.fn(),
    ...handlers,
  };
  render(<AppointmentList appointments={appointments} {...props} />);
  return props;
}

it("mostra mensagem quando não há agendamentos", () => {
  renderList([]);
  expect(
    screen.getByText("Nenhum agendamento encontrado."),
  ).toBeInTheDocument();
});

it("exibe dados do agendamento e dispara as ações", async () => {
  const user = userEvent.setup();
  const props = renderList([APPOINTMENT]);
  const item = screen.getByRole("listitem");

  expect(within(item).getByText("Ana Souza")).toBeInTheDocument();
  expect(within(item).getByText("Agendado")).toBeInTheDocument();
  expect(item).toHaveTextContent("10/12/2030");
  expect(item).toHaveTextContent("Corte · 10:00–11:00");

  await user.click(within(item).getByRole("button", { name: "Concluir" }));
  expect(props.onStatus).toHaveBeenCalledWith(APPOINTMENT, "concluido");

  await user.click(within(item).getByRole("button", { name: "Cancelar" }));
  expect(props.onStatus).toHaveBeenCalledWith(APPOINTMENT, "cancelado");

  await user.click(within(item).getByRole("button", { name: "Editar" }));
  expect(props.onEdit).toHaveBeenCalledWith(APPOINTMENT);
});

it("agendamento finalizado só pode ser excluído", () => {
  renderList([{ ...APPOINTMENT, status: "cancelado" }]);

  expect(screen.getByText("Cancelado")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Editar" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Concluir" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Excluir" })).toBeInTheDocument();
});

it("desabilita as ações do agendamento em andamento", () => {
  render(
    <AppointmentList
      appointments={[APPOINTMENT]}
      busyId={APPOINTMENT.id}
      onEdit={vi.fn()}
      onStatus={vi.fn()}
      onDelete={vi.fn()}
    />,
  );

  for (const name of ["Concluir", "Cancelar", "Excluir"]) {
    expect(screen.getByRole("button", { name })).toBeDisabled();
  }
});
