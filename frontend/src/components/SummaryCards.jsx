import { formatPrice } from "../utils/format";

export function SummaryCards({ summary, error }) {
  if (error) {
    return (
      <p className="summary summary--error">Resumo indisponível: {error}</p>
    );
  }
  if (!summary) return <p className="summary loading">Carregando resumo...</p>;

  const cards = [
    { label: "Agendados", value: summary.scheduled },
    { label: "Concluídos", value: summary.completed },
    { label: "Cancelados", value: summary.canceled },
    { label: "Faturamento", value: formatPrice(summary.revenue) },
  ];

  return (
    <dl className="summary" aria-label="Resumo dos agendamentos">
      {cards.map((card) => (
        <div key={card.label} className="summary__card">
          <dt>{card.label}</dt>
          <dd>{card.value}</dd>
        </div>
      ))}
    </dl>
  );
}
