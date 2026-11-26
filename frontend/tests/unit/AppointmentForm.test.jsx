import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AppointmentForm } from "../../src/components/AppointmentForm";
import { APPOINTMENT, jsonResponse, mockApi, SERVICE } from "../helpers";

const INACTIVE = { ...SERVICE, id: 2, name: "Barba", active: false };

function slots(list) {
  return () => jsonResponse({ service_id: 1, date: "2030-12-10", slots: list });
}

it("lista apenas serviços ativos", () => {
  render(<AppointmentForm services={[SERVICE, INACTIVE]} onSubmit={vi.fn()} />);

  const select = screen.getByLabelText("Serviço");
  expect(select).toHaveTextContent("Corte");
  expect(select).not.toHaveTextContent("Barba");
});

it("carrega os horários livres e envia o agendamento", async () => {
  const user = userEvent.setup();
  const fetchMock = mockApi({
    "GET /appointments/available-slots": slots(["08:00", "09:30"]),
  });
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<AppointmentForm services={[SERVICE]} onSubmit={onSubmit} />);

  await user.type(screen.getByLabelText("Cliente"), "Ana Souza");
  await user.type(screen.getByLabelText("Telefone"), "35999990000");
  await user.selectOptions(screen.getByLabelText("Serviço"), "1");
  await user.type(screen.getByLabelText("Data"), "2030-12-10");

  expect(
    await screen.findByRole("option", { name: "09:30" }),
  ).toBeInTheDocument();
  expect(fetchMock.mock.calls[0][0]).toContain("service_id=1&date=2030-12-10");

  await user.selectOptions(screen.getByLabelText("Horário"), "09:30");
  await user.click(screen.getByRole("button", { name: "Agendar" }));

  expect(onSubmit).toHaveBeenCalledWith({
    client_name: "Ana Souza",
    client_phone: "35999990000",
    service_id: 1,
    starts_at: "2030-12-10T09:30",
    notes: null,
  });
});

it("avisa quando não há horários na data", async () => {
  const user = userEvent.setup();
  mockApi({ "GET /appointments/available-slots": slots([]) });
  render(<AppointmentForm services={[SERVICE]} onSubmit={vi.fn()} />);

  await user.selectOptions(screen.getByLabelText("Serviço"), "1");
  await user.type(screen.getByLabelText("Data"), "2030-12-15");

  expect(
    await screen.findByText(/Nenhum horário disponível nesta data/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Horário")).toBeDisabled();
});

it("na edição mantém o horário atual entre as opções", async () => {
  mockApi({ "GET /appointments/available-slots": slots(["14:00"]) });
  render(
    <AppointmentForm
      services={[SERVICE]}
      appointment={APPOINTMENT}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
    />,
  );

  expect(
    await screen.findByRole("option", { name: "10:00" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Horário")).toHaveValue("10:00");
  expect(screen.getByLabelText("Cliente")).toHaveValue("Ana Souza");
});
