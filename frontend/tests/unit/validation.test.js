import { describe, expect, it } from "vitest";
import {
  validateAppointment,
  validateService,
} from "../../src/utils/validation";

describe("validateService", () => {
  const valid = {
    name: "  Corte ",
    description: "  ",
    durationMinutes: "30",
    price: "49,90",
  };

  it("normaliza os valores enviados à API", () => {
    const { errors, values } = validateService(valid);
    expect(errors).toEqual({});
    expect(values).toEqual({
      name: "Corte",
      description: null,
      duration_minutes: 30,
      price: "49.90",
    });
  });

  it.each([
    ["name", "a", "ao menos 2"],
    ["durationMinutes", "7", "múltipla de 5"],
    ["durationMinutes", "500", "entre 5 e 480"],
    ["price", "abc", "preço válido"],
    ["price", "-1", "preço válido"],
  ])("rejeita %s = %s", (field, value, message) => {
    const { errors } = validateService({ ...valid, [field]: value });
    expect(errors[field]).toContain(message);
  });
});

describe("validateAppointment", () => {
  const valid = {
    clientName: " Ana ",
    clientPhone: "(35) 99999-0000",
    serviceId: "2",
    date: "2030-12-10",
    time: "10:30",
    notes: "",
  };

  it("monta o payload com starts_at local", () => {
    const { errors, values } = validateAppointment(valid);
    expect(errors).toEqual({});
    expect(values).toEqual({
      client_name: "Ana",
      client_phone: "(35) 99999-0000",
      service_id: 2,
      starts_at: "2030-12-10T10:30",
      notes: null,
    });
  });

  it("aponta todos os campos obrigatórios ausentes", () => {
    const { errors } = validateAppointment({
      clientName: "",
      clientPhone: "abc",
      serviceId: "",
      date: "",
      time: "",
      notes: "",
    });
    expect(Object.keys(errors).sort()).toEqual(
      ["clientName", "clientPhone", "date", "serviceId", "time"].sort(),
    );
  });
});
