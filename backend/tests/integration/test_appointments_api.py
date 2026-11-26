import pytest

TUESDAY = "2026-12-08"


@pytest.fixture
def service_id(client):
    response = client.post(
        "/services", json={"name": "Corte", "duration_minutes": 60, "price": "50.00"}
    )
    return response.json()["id"]


def book(client, service_id, starts_at=f"{TUESDAY}T10:00", **extra):
    payload = {
        "client_name": "Ana Souza",
        "client_phone": "(35) 99999-0000",
        "service_id": service_id,
        "starts_at": starts_at,
    }
    payload.update(extra)
    return client.post("/appointments", json=payload)


def test_create_and_get_appointment(client, service_id):
    response = book(client, service_id, notes="Primeira vez")

    assert response.status_code == 201
    data = response.json()
    assert data["ends_at"] == f"{TUESDAY}T11:00:00"
    assert data["status"] == "agendado"
    assert data["service"]["name"] == "Corte"
    assert data["price"] == "50.00"

    fetched = client.get(f"/appointments/{data['id']}")
    assert fetched.json()["notes"] == "Primeira vez"


def test_conflicting_appointment_returns_409(client, service_id):
    book(client, service_id)
    response = book(client, service_id, starts_at=f"{TUESDAY}T10:30")
    assert response.status_code == 409
    assert "indisponível" in response.json()["detail"]


@pytest.mark.parametrize(
    "starts_at,message",
    [
        ("2026-12-01T10:00", "futuras"),
        ("2026-12-13T10:00", "domingos"),
        (f"{TUESDAY}T17:30", "entre 08:00 e 18:00"),
    ],
)
def test_business_rules_return_422(client, service_id, starts_at, message):
    response = book(client, service_id, starts_at=starts_at)
    assert response.status_code == 422
    assert message in response.json()["detail"]


@pytest.mark.parametrize(
    "field,value",
    [("client_name", "A"), ("client_phone", "abc"), ("starts_at", "2026-12-08T10:07")],
)
def test_invalid_payload_returns_422(client, service_id, field, value):
    assert book(client, service_id, **{field: value}).status_code == 422


def test_unknown_service_returns_404(client):
    assert book(client, 999).status_code == 404


def test_reschedule_with_put(client, service_id):
    appointment = book(client, service_id).json()
    response = client.put(
        f"/appointments/{appointment['id']}",
        json={
            "client_name": "Ana Souza",
            "client_phone": "(35) 99999-0000",
            "service_id": service_id,
            "starts_at": f"{TUESDAY}T15:00",
        },
    )
    assert response.status_code == 200
    assert response.json()["starts_at"] == f"{TUESDAY}T15:00:00"


def test_cancel_then_cannot_change_again(client, service_id):
    appointment = book(client, service_id).json()
    url = f"/appointments/{appointment['id']}/status"

    canceled = client.patch(url, json={"status": "cancelado"})
    assert canceled.status_code == 200
    assert canceled.json()["status"] == "cancelado"

    assert client.patch(url, json={"status": "concluido"}).status_code == 409


def test_invalid_status_returns_422(client, service_id):
    appointment = book(client, service_id).json()
    response = client.patch(
        f"/appointments/{appointment['id']}/status", json={"status": "agendado"}
    )
    assert response.status_code == 422


def test_list_with_filters(client, service_id):
    book(client, service_id, client_name="Ana Souza")
    book(client, service_id, starts_at="2026-12-09T10:00", client_name="Bruno Lima")
    other = book(client, service_id, starts_at=f"{TUESDAY}T14:00", client_name="Caio")
    client.patch(
        f"/appointments/{other.json()['id']}/status", json={"status": "cancelado"}
    )

    by_day = client.get(f"/appointments?date={TUESDAY}").json()
    assert [a["client_name"] for a in by_day] == ["Ana Souza", "Caio"]

    by_status = client.get("/appointments?status=cancelado").json()
    assert [a["client_name"] for a in by_status] == ["Caio"]

    by_client = client.get("/appointments?client=bru").json()
    assert [a["client_name"] for a in by_client] == ["Bruno Lima"]


def test_available_slots_endpoint(client, service_id):
    book(client, service_id)
    response = client.get(
        f"/appointments/available-slots?service_id={service_id}&date={TUESDAY}"
    )
    assert response.status_code == 200
    slots = response.json()["slots"]
    assert "10:00" not in slots
    assert "11:00" in slots


def test_summary_endpoint(client, service_id):
    book(client, service_id)
    response = client.get("/appointments/summary")
    assert response.json() == {
        "total": 1,
        "scheduled": 1,
        "completed": 0,
        "canceled": 0,
        "revenue": "0.00",
    }


def test_delete_appointment(client, service_id):
    appointment = book(client, service_id).json()
    assert client.delete(f"/appointments/{appointment['id']}").status_code == 204
    assert client.get(f"/appointments/{appointment['id']}").status_code == 404


def test_service_with_appointments_cannot_be_deleted(client, service_id):
    book(client, service_id)
    assert client.delete(f"/services/{service_id}").status_code == 409


def test_starts_at_with_timezone_is_converted_to_local_time(client, service_id):
    # 13:00 UTC = 10:00 em America/Sao_Paulo (UTC-3).
    response = book(client, service_id, starts_at=f"{TUESDAY}T13:00:00Z")

    assert response.status_code == 201
    assert response.json()["starts_at"] == f"{TUESDAY}T10:00:00"


def test_client_filter_treats_wildcards_as_text(client, service_id):
    book(client, service_id, client_name="Ana Souza")

    response = client.get("/appointments", params={"client": "%"})

    assert response.status_code == 200
    assert response.json() == []
