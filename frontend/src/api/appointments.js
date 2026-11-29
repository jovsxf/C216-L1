import { request, toQuery } from "./client";

export function listAppointments(filters = {}) {
  return request(
    `/appointments${toQuery(filters)}`,
    undefined,
    "Erro ao carregar os agendamentos.",
  );
}

export function getSummary() {
  return request(
    "/appointments/summary",
    undefined,
    "Erro ao carregar o resumo.",
  );
}

export function getAvailableSlots(serviceId, date) {
  return request(
    `/appointments/available-slots${toQuery({ service_id: serviceId, date })}`,
    undefined,
    "Erro ao carregar os horários disponíveis.",
  );
}

export function createAppointment(data) {
  return request(
    "/appointments",
    { method: "POST", body: data },
    "Erro ao criar o agendamento.",
  );
}

export function updateAppointment(id, data) {
  return request(
    `/appointments/${id}`,
    { method: "PUT", body: data },
    "Erro ao atualizar o agendamento.",
  );
}

export function changeAppointmentStatus(id, status) {
  return request(
    `/appointments/${id}/status`,
    { method: "PATCH", body: { status } },
    "Erro ao alterar o status.",
  );
}

export function deleteAppointment(id) {
  return request(
    `/appointments/${id}`,
    { method: "DELETE" },
    "Erro ao excluir o agendamento.",
  );
}
