import { useEffect, useState } from "react";
import { getAvailableSlots } from "../api/appointments";
import { formatDuration, formatPrice, todayISO } from "../utils/format";
import { validateAppointment } from "../utils/validation";
import { Alert } from "./Alert";
import { Field, fieldProps } from "./Field";

function initialState(appointment) {
  const [date = "", time = ""] = appointment?.starts_at.split("T") ?? [];
  return {
    clientName: appointment?.client_name ?? "",
    clientPhone: appointment?.client_phone ?? "",
    serviceId: appointment ? String(appointment.service_id) : "",
    date,
    time: time.slice(0, 5),
    notes: appointment?.notes ?? "",
  };
}

/** Busca os horários livres sempre que o serviço ou a data mudam. */
function useAvailableSlots(serviceId, date, appointment) {
  const [state, setState] = useState({ slots: [], loading: false, error: "" });

  useEffect(() => {
    if (!serviceId || !date) {
      setState({ slots: [], loading: false, error: "" });
      return;
    }
    let ignore = false;
    setState((current) => ({ ...current, loading: true, error: "" }));
    getAvailableSlots(serviceId, date)
      .then(({ slots }) => {
        if (ignore) return;
        // Na edição, o horário atual do próprio agendamento continua válido.
        const [ownDate, ownTime = ""] = appointment?.starts_at.split("T") ?? [];
        const own = ownTime.slice(0, 5);
        const all =
          ownDate === date && own && !slots.includes(own)
            ? [...slots, own].sort()
            : slots;
        setState({ slots: all, loading: false, error: "" });
      })
      .catch((error) => {
        if (!ignore)
          setState({ slots: [], loading: false, error: error.message });
      });
    return () => {
      ignore = true;
    };
  }, [serviceId, date, appointment]);

  return state;
}

export function AppointmentForm({ services, appointment, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => initialState(appointment));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = Boolean(appointment);
  const {
    slots,
    loading: loadingSlots,
    error: slotsError,
  } = useAvailableSlots(form.serviceId, form.date, appointment);

  // Serviços ativos + o serviço atual do agendamento (mesmo se desativado).
  const options = services.filter(
    (service) => service.active || String(service.id) === form.serviceId,
  );
  const selected = services.find(
    (service) => String(service.id) === form.serviceId,
  );

  function update(field) {
    return (event) => {
      const value = event.target.value;
      setForm((current) => ({
        ...current,
        [field]: value,
        // Trocar serviço ou data invalida o horário escolhido.
        ...(field === "serviceId" || field === "date" ? { time: "" } : {}),
      }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const result = validateAppointment(form);
    setErrors(result.errors);
    setSubmitError("");
    if (Object.keys(result.errors).length > 0) return;

    setSaving(true);
    try {
      await onSubmit(result.values);
      if (!editing) setForm(initialState(null));
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function renderSlotHint() {
    if (!form.serviceId || !form.date)
      return "Escolha serviço e data para ver os horários.";
    if (loadingSlots) return "Carregando horários...";
    if (slotsError) return slotsError;
    if (slots.length === 0) return "Nenhum horário disponível nesta data.";
    return `${slots.length} horário(s) disponível(is).`;
  }

  return (
    <form
      className="card form"
      onSubmit={handleSubmit}
      noValidate
      aria-label="Formulário de agendamento"
    >
      <h3>
        {editing
          ? `Editando agendamento de ${appointment.client_name}`
          : "Novo agendamento"}
      </h3>
      <div className="form__row">
        <Field id="client-name" label="Cliente" error={errors.clientName}>
          <input
            {...fieldProps("client-name", errors.clientName)}
            value={form.clientName}
            onChange={update("clientName")}
          />
        </Field>
        <Field id="client-phone" label="Telefone" error={errors.clientPhone}>
          <input
            {...fieldProps("client-phone", errors.clientPhone)}
            type="tel"
            placeholder="(35) 99999-0000"
            value={form.clientPhone}
            onChange={update("clientPhone")}
          />
        </Field>
      </div>
      <Field id="appointment-service" label="Serviço" error={errors.serviceId}>
        <select
          {...fieldProps("appointment-service", errors.serviceId)}
          value={form.serviceId}
          onChange={update("serviceId")}
        >
          <option value="">Selecione...</option>
          {options.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name} — {formatDuration(service.duration_minutes)} ·{" "}
              {formatPrice(service.price)}
            </option>
          ))}
        </select>
      </Field>
      {services.length > 0 && options.length === 0 && (
        <p className="field__hint">
          Não há serviços ativos. Ative um serviço na aba Serviços.
        </p>
      )}
      <div className="form__row">
        <Field id="appointment-date" label="Data" error={errors.date}>
          <input
            {...fieldProps("appointment-date", errors.date)}
            type="date"
            min={todayISO()}
            value={form.date}
            onChange={update("date")}
          />
        </Field>
        <Field id="appointment-time" label="Horário" error={errors.time}>
          <select
            {...fieldProps("appointment-time", errors.time)}
            value={form.time}
            onChange={update("time")}
            disabled={loadingSlots || slots.length === 0}
          >
            <option value="">--:--</option>
            {slots.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="field__hint" aria-live="polite">
        {renderSlotHint()}
        {selected && ` Duração: ${formatDuration(selected.duration_minutes)}.`}
      </p>
      <Field id="appointment-notes" label="Observações" hint="(opcional)">
        <textarea
          id="appointment-notes"
          rows={2}
          value={form.notes}
          onChange={update("notes")}
        />
      </Field>
      <Alert>{submitError}</Alert>
      <div className="form__actions">
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving ? "Salvando..." : editing ? "Salvar alterações" : "Agendar"}
        </button>
        {editing && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancelar edição
          </button>
        )}
      </div>
    </form>
  );
}
