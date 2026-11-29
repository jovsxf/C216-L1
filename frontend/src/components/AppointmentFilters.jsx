import { STATUS_LABELS } from "../utils/format";

export const EMPTY_FILTERS = { date: "", status: "", client: "" };

export function AppointmentFilters({ filters, onChange }) {
  function update(field) {
    return (event) => onChange({ ...filters, [field]: event.target.value });
  }

  return (
    <fieldset className="filters">
      <legend className="sr-only">Filtros</legend>
      <label>
        Data
        <input
          type="date"
          value={filters.date}
          onChange={update("date")}
          aria-label="Filtrar por data"
        />
      </label>
      <label>
        Status
        <select
          value={filters.status}
          onChange={update("status")}
          aria-label="Filtrar por status"
        >
          <option value="">Todos</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Cliente
        <input
          type="search"
          placeholder="Buscar por nome"
          value={filters.client}
          onChange={update("client")}
          aria-label="Filtrar por cliente"
        />
      </label>
      <button
        type="button"
        className="btn btn--small"
        onClick={() => onChange(EMPTY_FILTERS)}
      >
        Limpar
      </button>
    </fieldset>
  );
}
