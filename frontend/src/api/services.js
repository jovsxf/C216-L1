import { request, toQuery } from "./client";

export function listServices({ active } = {}) {
  return request(
    `/services${toQuery({ active })}`,
    undefined,
    "Erro ao carregar os serviços.",
  );
}

export function createService(data) {
  return request(
    "/services",
    { method: "POST", body: data },
    "Erro ao cadastrar o serviço.",
  );
}

export function updateService(id, changes) {
  return request(
    `/services/${id}`,
    { method: "PATCH", body: changes },
    "Erro ao atualizar o serviço.",
  );
}

export function deleteService(id) {
  return request(
    `/services/${id}`,
    { method: "DELETE" },
    "Erro ao excluir o serviço.",
  );
}
