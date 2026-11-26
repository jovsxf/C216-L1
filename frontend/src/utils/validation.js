// Mesmas regras dos schemas do backend, para dar retorno imediato ao usuário.

const PHONE_PATTERN = /^[0-9()+\-\s]{8,20}$/;

export function validateService({ name, description, durationMinutes, price }) {
  const errors = {};
  const cleanName = name.trim();
  const duration = Number(durationMinutes);
  const cleanPrice = String(price).replace(",", ".");

  if (cleanName.length < 2)
    errors.name = "Informe um nome com ao menos 2 caracteres.";
  else if (cleanName.length > 100)
    errors.name = "O nome deve ter no máximo 100 caracteres.";

  if (!Number.isInteger(duration) || duration < 5 || duration > 480) {
    errors.durationMinutes = "A duração deve ser entre 5 e 480 minutos.";
  } else if (duration % 5 !== 0) {
    errors.durationMinutes = "A duração deve ser múltipla de 5 minutos.";
  }

  if (
    cleanPrice === "" ||
    Number.isNaN(Number(cleanPrice)) ||
    Number(cleanPrice) < 0
  ) {
    errors.price = "Informe um preço válido (ex.: 49,90).";
  }

  return {
    errors,
    values: {
      name: cleanName,
      description: description.trim() || null,
      duration_minutes: duration,
      price: Number(cleanPrice).toFixed(2),
    },
  };
}

export function validateAppointment({
  clientName,
  clientPhone,
  serviceId,
  date,
  time,
  notes,
}) {
  const errors = {};
  const cleanName = clientName.trim();
  const cleanPhone = clientPhone.trim();

  if (cleanName.length < 2) errors.clientName = "Informe o nome do cliente.";
  if (!PHONE_PATTERN.test(cleanPhone))
    errors.clientPhone = "Informe um telefone válido.";
  if (!serviceId) errors.serviceId = "Escolha um serviço.";
  if (!date) errors.date = "Escolha a data.";
  if (!time) errors.time = "Escolha um horário disponível.";

  return {
    errors,
    values: {
      client_name: cleanName,
      client_phone: cleanPhone,
      service_id: Number(serviceId),
      starts_at: `${date}T${time}`,
      notes: notes.trim() || null,
    },
  };
}
