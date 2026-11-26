import { useCallback, useEffect, useState } from "react";
import {
  changeAppointmentStatus,
  createAppointment,
  deleteAppointment,
  listAppointments,
  updateAppointment,
} from "../api/appointments";
import { listServices } from "../api/services";
import { Alert } from "../components/Alert";
import {
  AppointmentFilters,
  EMPTY_FILTERS,
} from "../components/AppointmentFilters";
import { AppointmentForm } from "../components/AppointmentForm";
import { AppointmentList } from "../components/AppointmentList";

const STATUS_MESSAGES = { concluido: "concluído", cancelado: "cancelado" };

export function AgendaPage({ onChanged = () => {} }) {
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    listServices()
      .then(setServices)
      .catch((err) => setError(err.message));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAppointments(await listAppointments(filters));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  async function afterChange(message) {
    setSuccess(message);
    setError("");
    onChanged();
    await load();
  }

  async function handleSubmit(values) {
    if (editing) {
      await updateAppointment(editing.id, values);
      setEditing(null);
      await afterChange(`Agendamento de ${values.client_name} atualizado.`);
    } else {
      await createAppointment(values);
      await afterChange(`Agendamento de ${values.client_name} criado.`);
    }
  }

  async function runAction(action, message) {
    setSuccess("");
    try {
      await action();
      await afterChange(message);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleStatus(appointment, status) {
    if (editing?.id === appointment.id) setEditing(null);
    runAction(
      () => changeAppointmentStatus(appointment.id, status),
      `Agendamento de ${appointment.client_name} ${STATUS_MESSAGES[status]}.`,
    );
  }

  function handleDelete(appointment) {
    if (!window.confirm(`Excluir o agendamento de ${appointment.client_name}?`))
      return;
    if (editing?.id === appointment.id) setEditing(null);
    runAction(
      () => deleteAppointment(appointment.id),
      `Agendamento de ${appointment.client_name} excluído.`,
    );
  }

  return (
    <div className="layout">
      <section aria-labelledby="appointment-form-heading">
        <h2 id="appointment-form-heading" className="section-title">
          Agendar
        </h2>
        <AppointmentForm
          key={editing?.id ?? "new"}
          services={services}
          appointment={editing}
          onSubmit={handleSubmit}
          onCancel={() => setEditing(null)}
        />
      </section>
      <section aria-labelledby="appointment-list-heading">
        <h2 id="appointment-list-heading" className="section-title">
          Agenda <span className="count">{appointments.length}</span>
        </h2>
        <AppointmentFilters filters={filters} onChange={setFilters} />
        <Alert type="success" onClose={() => setSuccess("")}>
          {success}
        </Alert>
        <Alert onClose={() => setError("")}>{error}</Alert>
        {loading ? (
          <p className="loading" role="status">
            Carregando agendamentos...
          </p>
        ) : (
          <AppointmentList
            appointments={appointments}
            onEdit={(appointment) => {
              setSuccess("");
              setEditing(appointment);
              window.scrollTo?.({ top: 0, behavior: "smooth" });
            }}
            onStatus={handleStatus}
            onDelete={handleDelete}
          />
        )}
      </section>
    </div>
  );
}
