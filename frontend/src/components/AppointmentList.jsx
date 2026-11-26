import { formatPrice, STATUS_LABELS, splitDateTime } from "../utils/format";

export function AppointmentList({
  appointments,
  busyId = null,
  onEdit,
  onStatus,
  onDelete,
}) {
  if (appointments.length === 0) {
    return <p className="empty">Nenhum agendamento encontrado.</p>;
  }

  return (
    <ul className="list" aria-label="Agendamentos">
      {appointments.map((appointment) => {
        const start = splitDateTime(appointment.starts_at);
        const end = splitDateTime(appointment.ends_at);
        const active = appointment.status === "agendado";
        const busy = appointment.id === busyId;
        return (
          <li
            key={appointment.id}
            className={`card item ${active ? "" : "item--muted"}`}
          >
            <div className="item__when">
              <strong>{start.time}</strong>
              <span>{start.date}</span>
            </div>
            <div className="item__main">
              <p className="item__title">
                {appointment.client_name}
                <span className={`badge badge--${appointment.status}`}>
                  {STATUS_LABELS[appointment.status]}
                </span>
              </p>
              <p className="item__meta">
                {appointment.service.name} · {start.time}–{end.time} ·{" "}
                {formatPrice(appointment.price)}
              </p>
              <p className="item__meta">{appointment.client_phone}</p>
              {appointment.notes && (
                <p className="item__text">{appointment.notes}</p>
              )}
            </div>
            <div className="item__actions">
              {active && (
                <>
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => onEdit(appointment)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn--small btn--success"
                    disabled={busy}
                    onClick={() => onStatus(appointment, "concluido")}
                  >
                    Concluir
                  </button>
                  <button
                    type="button"
                    className="btn btn--small"
                    disabled={busy}
                    onClick={() => onStatus(appointment, "cancelado")}
                  >
                    Cancelar
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn btn--small btn--danger"
                disabled={busy}
                onClick={() => onDelete(appointment)}
              >
                Excluir
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
