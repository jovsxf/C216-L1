import { formatDuration, formatPrice } from "../utils/format";

export function ServiceList({ services, onEdit, onToggleActive, onDelete }) {
  if (services.length === 0) {
    return <p className="empty">Nenhum serviço cadastrado ainda.</p>;
  }

  return (
    <ul className="list" aria-label="Serviços cadastrados">
      {services.map((service) => (
        <li
          key={service.id}
          className={`card item ${service.active ? "" : "item--muted"}`}
        >
          <div className="item__main">
            <p className="item__title">
              {service.name}
              {!service.active && (
                <span className="badge badge--cancelado">Inativo</span>
              )}
            </p>
            <p className="item__meta">
              {formatDuration(service.duration_minutes)} ·{" "}
              {formatPrice(service.price)}
            </p>
            {service.description && (
              <p className="item__text">{service.description}</p>
            )}
          </div>
          <div className="item__actions">
            <button
              type="button"
              className="btn btn--small"
              onClick={() => onEdit(service)}
            >
              Editar
            </button>
            <button
              type="button"
              className="btn btn--small"
              onClick={() => onToggleActive(service)}
            >
              {service.active ? "Desativar" : "Ativar"}
            </button>
            <button
              type="button"
              className="btn btn--small btn--danger"
              onClick={() => onDelete(service)}
            >
              Excluir
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
