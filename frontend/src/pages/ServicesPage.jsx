import { useCallback, useEffect, useState } from "react";
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from "../api/services";
import { Alert } from "../components/Alert";
import { ServiceForm } from "../components/ServiceForm";
import { ServiceList } from "../components/ServiceList";

export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editing, setEditing] = useState(null);
  // Id do serviço com ação em andamento (evita clique duplo).
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setServices(await listServices());
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(values) {
    if (editing) {
      await updateService(editing.id, values);
      setSuccess(`Serviço "${values.name}" atualizado.`);
      setEditing(null);
    } else {
      await createService(values);
      setSuccess(`Serviço "${values.name}" cadastrado.`);
    }
    await load();
  }

  async function runAction(id, action, message) {
    setSuccess("");
    setBusyId(id);
    try {
      await action();
      setSuccess(message);
      setError("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function handleToggle(service) {
    runAction(
      service.id,
      () => updateService(service.id, { active: !service.active }),
      `Serviço "${service.name}" ${service.active ? "desativado" : "ativado"}.`,
    );
  }

  function handleDelete(service) {
    if (!window.confirm(`Excluir o serviço "${service.name}"?`)) return;
    if (editing?.id === service.id) setEditing(null);
    runAction(
      service.id,
      () => deleteService(service.id),
      `Serviço "${service.name}" excluído.`,
    );
  }

  return (
    <div className="layout">
      <section aria-labelledby="service-form-heading">
        <h2 id="service-form-heading" className="section-title">
          Cadastro
        </h2>
        <ServiceForm
          key={editing?.id ?? "new"}
          service={editing}
          onSubmit={handleSubmit}
          onCancel={() => setEditing(null)}
        />
      </section>
      <section aria-labelledby="service-list-heading">
        <h2 id="service-list-heading" className="section-title">
          Serviços <span className="count">{services.length}</span>
        </h2>
        <Alert type="success" onClose={() => setSuccess("")}>
          {success}
        </Alert>
        <Alert onClose={() => setError("")}>{error}</Alert>
        {loading ? (
          <p className="loading" role="status">
            Carregando serviços...
          </p>
        ) : (
          <ServiceList
            services={services}
            busyId={busyId}
            onEdit={(service) => {
              setSuccess("");
              setEditing(service);
            }}
            onToggleActive={handleToggle}
            onDelete={handleDelete}
          />
        )}
      </section>
    </div>
  );
}
