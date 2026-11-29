from unittest.mock import patch

from sqlalchemy.exc import SQLAlchemyError


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_health_db_ok(client):
    response = client.get("/health/db")
    assert response.status_code == 200


def test_health_db_unavailable(client):
    with patch(
        "app.api.routes.health.engine.connect", side_effect=SQLAlchemyError("down")
    ):
        response = client.get("/health/db")
    assert response.status_code == 503


def test_cors_allows_frontend_origin_for_delete(client):
    response = client.options(
        "/services/1",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "DELETE",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_cors_rejects_unknown_origin(client):
    response = client.options(
        "/services",
        headers={
            "Origin": "http://malicioso.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert response.status_code == 400
