import { useCallback, useEffect, useState } from "react";
import { getSummary } from "./api/appointments";
import { SummaryCards } from "./components/SummaryCards";
import { AgendaPage } from "./pages/AgendaPage";
import { ServicesPage } from "./pages/ServicesPage";

const TABS = [
  { id: "agenda", label: "Agenda" },
  { id: "services", label: "Serviços" },
];

export default function App() {
  const [tab, setTab] = useState("agenda");
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");

  // Recarregado na abertura e sempre que a agenda muda.
  const refreshSummary = useCallback(async () => {
    try {
      setSummary(await getSummary());
      setSummaryError("");
    } catch (error) {
      setSummaryError(error.message);
    }
  }, []);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  return (
    <div className="app">
      <header className="header">
        <div>
          <p className="header__eyebrow">C216 · Projeto Final</p>
          <h1>Agenda Fácil</h1>
          <p className="header__subtitle">
            Agendamento de serviços com controle de horários.
          </p>
        </div>
        <SummaryCards summary={summary} error={summaryError} />
      </header>

      <nav className="tabs" aria-label="Seções">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tabs__item ${tab === item.id ? "tabs__item--active" : ""}`}
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main>
        {tab === "agenda" ? (
          <AgendaPage onChanged={refreshSummary} />
        ) : (
          <ServicesPage />
        )}
      </main>

      <footer className="footer">
        React + FastAPI + PostgreSQL · dados persistidos via API REST
      </footer>
    </div>
  );
}
