def create(client, **extra):
    payload = {"name": "Corte", "duration_minutes": 60, "price": "50.00"}
    payload.update(extra)
    return client.post("/services", json=payload)


def test_service_crud_flow(client):
    created = create(client, description="Corte masculino")
    assert created.status_code == 201
    service = created.json()
    assert service["active"] is True
    assert service["price"] == "50.00"

    assert client.get("/services").json()[0]["name"] == "Corte"
    assert client.get(f"/services/{service['id']}").status_code == 200

    patched = client.patch(
        f"/services/{service['id']}", json={"price": "60.00", "active": False}
    )
    assert patched.status_code == 200
    assert patched.json()["price"] == "60.00"
    assert patched.json()["active"] is False

    assert client.delete(f"/services/{service['id']}").status_code == 204
    assert client.get(f"/services/{service['id']}").status_code == 404


def test_filter_services_by_active(client):
    create(client, name="Ativo")
    inactive = create(client, name="Inativo").json()
    client.patch(f"/services/{inactive['id']}", json={"active": False})

    names = [s["name"] for s in client.get("/services?active=true").json()]
    assert names == ["Ativo"]


def test_duplicate_service_returns_409(client):
    create(client)
    response = create(client, name="corte")
    assert response.status_code == 409
    assert response.json() == {"detail": "Já existe um serviço com esse nome"}


def test_invalid_service_returns_422(client):
    assert create(client, duration_minutes=3).status_code == 422
    assert create(client, price="-5").status_code == 422


def test_unknown_service_returns_404(client):
    assert client.get("/services/999").status_code == 404
    assert client.patch("/services/999", json={"price": 1}).status_code == 404
    assert client.delete("/services/999").status_code == 404


def test_database_integrity_error_returns_409(client, monkeypatch):
    """Simula a corrida: a checagem do service passa, mas o banco barra."""
    from app.services import catalog_service

    client.post(
        "/services", json={"name": "Corte", "duration_minutes": 30, "price": "40.00"}
    )
    monkeypatch.setattr(catalog_service, "_ensure_unique_name", lambda *a, **k: None)

    response = client.post(
        "/services", json={"name": "Corte", "duration_minutes": 30, "price": "40.00"}
    )

    assert response.status_code == 409
    assert "Conflito" in response.json()["detail"]
