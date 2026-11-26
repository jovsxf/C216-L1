import { useState } from "react";
import { validateService } from "../utils/validation";
import { Alert } from "./Alert";
import { Field, fieldProps } from "./Field";

function initialState(service) {
  return {
    name: service?.name ?? "",
    description: service?.description ?? "",
    durationMinutes: service ? String(service.duration_minutes) : "30",
    price: service ? String(service.price).replace(".", ",") : "",
  };
}

export function ServiceForm({ service, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => initialState(service));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = Boolean(service);

  function update(field) {
    return (event) =>
      setForm((current) => ({ ...current, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const result = validateService(form);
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

  return (
    <form
      className="card form"
      onSubmit={handleSubmit}
      noValidate
      aria-label="Formulário de serviço"
    >
      <h3>{editing ? `Editando: ${service.name}` : "Novo serviço"}</h3>
      <Field id="service-name" label="Nome do serviço" error={errors.name}>
        <input
          {...fieldProps("service-name", errors.name)}
          value={form.name}
          onChange={update("name")}
        />
      </Field>
      <Field id="service-description" label="Descrição" hint="(opcional)">
        <textarea
          id="service-description"
          rows={2}
          value={form.description}
          onChange={update("description")}
        />
      </Field>
      <div className="form__row">
        <Field
          id="service-duration"
          label="Duração (min)"
          error={errors.durationMinutes}
        >
          <input
            {...fieldProps("service-duration", errors.durationMinutes)}
            type="number"
            min={5}
            max={480}
            step={5}
            value={form.durationMinutes}
            onChange={update("durationMinutes")}
          />
        </Field>
        <Field id="service-price" label="Preço (R$)" error={errors.price}>
          <input
            {...fieldProps("service-price", errors.price)}
            inputMode="decimal"
            placeholder="0,00"
            value={form.price}
            onChange={update("price")}
          />
        </Field>
      </div>
      <Alert>{submitError}</Alert>
      <div className="form__actions">
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving
            ? "Salvando..."
            : editing
              ? "Salvar alterações"
              : "Cadastrar serviço"}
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
