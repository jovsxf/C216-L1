const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatPrice(value) {
  return currency.format(Number(value ?? 0));
}

export function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h${String(rest).padStart(2, "0")}` : `${hours}h`;
}

/** "2026-12-08T10:00:00" -> { date: "08/12/2026", time: "10:00" } */
export function splitDateTime(isoLocal) {
  const [datePart, timePart = ""] = isoLocal.split("T");
  const [year, month, day] = datePart.split("-");
  return { date: `${day}/${month}/${year}`, time: timePart.slice(0, 5) };
}

export const STATUS_LABELS = {
  agendado: "Agendado",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export function todayISO(now = new Date()) {
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
