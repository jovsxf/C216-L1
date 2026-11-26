import { expect, test } from "@playwright/test";

// Testes ponta a ponta: navegador -> React -> FastAPI -> PostgreSQL.
const API_URL = process.env.E2E_API_URL ?? "http://localhost:8000";

function unique(prefix) {
  return `${prefix} ${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

/** Data (YYYY-MM-DD) daqui a alguns dias, pulando domingo. */
function futureWeekday(daysAhead = 3) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

async function createServiceViaUI(page, name, price = "45,00") {
  await page.getByRole("button", { name: "Serviços" }).click();
  await page.getByLabel("Nome do serviço").fill(name);
  await page.getByLabel("Duração (min)").fill("30");
  await page.getByLabel("Preço (R$)").fill(price);
  await page.getByRole("button", { name: "Cadastrar serviço" }).click();
  await expect(page.getByText(`Serviço "${name}" cadastrado.`)).toBeVisible();
}

test("carrega a aplicação conectada à API", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Agenda Fácil" }),
  ).toBeVisible();
  await expect(page.getByLabel("Resumo dos agendamentos")).toBeVisible();
  await expect(page.getByText("Carregando agendamentos...")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("fluxo completo: serviço, agendamento, persistência, cancelamento e exclusão", async ({
  page,
  request,
}) => {
  const serviceName = unique("Corte E2E");
  const client = unique("Cliente E2E");
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/");
  await createServiceViaUI(page, serviceName);

  // Agenda um horário escolhendo um dos horários livres devolvidos pela API.
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  // Escopo no formulário: os filtros da lista também têm "Data" e "Cliente".
  const form = page.getByRole("form", { name: "Formulário de agendamento" });
  await form.getByLabel("Cliente", { exact: true }).fill(client);
  await form.getByLabel("Telefone").fill("(35) 99999-0000");
  const serviceValue = await form
    .locator("#appointment-service option", { hasText: serviceName })
    .getAttribute("value");
  await form.getByLabel("Serviço", { exact: true }).selectOption(serviceValue);
  await form.getByLabel("Data", { exact: true }).fill(futureWeekday());
  const firstSlot = form.locator("#appointment-time option").nth(1);
  await expect(firstSlot).toBeAttached();
  const slot = await firstSlot.getAttribute("value");
  await form.getByLabel("Horário").selectOption(slot);
  await form.getByRole("button", { name: "Agendar" }).click();

  await expect(
    page.getByText(`Agendamento de ${client} criado.`),
  ).toBeVisible();
  const item = page.getByRole("listitem").filter({ hasText: client });
  await expect(item).toContainText(serviceName);
  await expect(item).toContainText("Agendado");

  // Persistência: recarrega a página e confere também direto na API.
  await page.reload();
  await expect(item).toBeVisible();
  const saved = await request.get(
    `${API_URL}/appointments?client=${encodeURIComponent(client)}`,
  );
  const [appointment] = await saved.json();
  expect(appointment.status).toBe("agendado");
  expect(appointment.starts_at).toContain(`T${slot}`);

  // Cancelamento persiste e libera apenas a exclusão.
  await item.getByRole("button", { name: "Cancelar" }).click();
  await expect(item).toContainText("Cancelado");
  await page.reload();
  await expect(item).toContainText("Cancelado");
  await expect(item.getByRole("button", { name: "Editar" })).toHaveCount(0);

  // Exclusão remove do banco.
  await item.getByRole("button", { name: "Excluir" }).click();
  await expect(item).toHaveCount(0);
  const after = await request.get(
    `${API_URL}/appointments?client=${encodeURIComponent(client)}`,
  );
  expect(await after.json()).toEqual([]);
});

test("edita um serviço e a alteração persiste", async ({ page }) => {
  const name = unique("Escova E2E");
  await page.goto("/");
  await createServiceViaUI(page, name, "30,00");

  const item = page.getByRole("listitem").filter({ hasText: name });
  await item.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Preço (R$)").fill("55,50");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText(`Serviço "${name}" atualizado.`)).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Serviços" }).click();
  await expect(item).toContainText("55,50");
});

test("impede excluir serviço que possui agendamentos", async ({
  page,
  request,
}) => {
  const name = unique("Barba E2E");
  const service = await (
    await request.post(`${API_URL}/services`, {
      data: { name, duration_minutes: 30, price: "25.00" },
    })
  ).json();
  // Usa um horário livre informado pela própria API.
  const day = futureWeekday(4);
  const { slots } = await (
    await request.get(
      `${API_URL}/appointments/available-slots?service_id=${service.id}&date=${day}`,
    )
  ).json();
  const created = await request.post(`${API_URL}/appointments`, {
    data: {
      client_name: unique("Cliente"),
      client_phone: "35999990000",
      service_id: service.id,
      starts_at: `${day}T${slots.at(-1)}`,
    },
  });
  expect(created.status()).toBe(201);

  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/");
  await page.getByRole("button", { name: "Serviços" }).click();
  const item = page.getByRole("listitem").filter({ hasText: name });
  await item.getByRole("button", { name: "Excluir" }).click();

  await expect(page.getByRole("alert")).toContainText("possui agendamentos");
  await page.reload();
  await page.getByRole("button", { name: "Serviços" }).click();
  await expect(item).toBeVisible();
});
