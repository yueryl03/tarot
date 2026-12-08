"""A completed reading can be interpreted without touching the deck."""

import json
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.ai.base import GeneratedInterpretation
from app.ai.openai_compatible import OpenAICompatibleProvider
from app.core.security import interpret_request_hash
from app.domain.interpretation import (
    SYMBOLIC_DISCLAIMER,
    CardInterpretation,
    StructuredInterpretation,
    render_interpretation_text,
)
from app.models.idempotency import IdempotencyKey
from app.models.interpretation import Interpretation
from app.repositories.reading_repository import ReadingRepository

pytestmark = pytest.mark.integration


async def _snapshot(session: AsyncSession, reading_id: uuid.UUID) -> tuple:
    repository = ReadingRepository(session)
    slots = await repository.list_slots(reading_id)
    draws = await repository.list_draws(reading_id)
    return (
        tuple((slot.slot_index, slot.card_id, slot.orientation) for slot in slots),
        tuple((draw.deck_slot_id, draw.spread_position_index) for draw in draws),
    )


@pytest.mark.asyncio
async def test_interpretation_does_not_change_the_deck(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    created = await client.post(
        "/api/v1/readings",
        json={
            "question": "What should I know about my relationship?",
            "spread_slug": "past-present-future",
            "reversals_enabled": True,
        },
    )
    assert created.status_code == 201
    body = created.json()
    headers = {"Authorization": f"Bearer {body['access_token']}"}
    reading_id = uuid.UUID(body["reading_id"])
    early = await client.post(f"/api/v1/readings/{reading_id}/interpret", headers=headers)
    assert early.status_code == 409
    assert early.json()["error"]["code"] == "reading_not_complete"
    drawn = await client.post(
        f"/api/v1/readings/{reading_id}/draw",
        headers=headers,
        json={"mode": "select", "slot_indices": [12, 40, 7]},
    )
    assert drawn.status_code == 200
    assert drawn.json()["status"] == "completed"
    async with session_factory() as session:
        before = await _snapshot(session, reading_id)
    interpreted = await client.post(
        f"/api/v1/readings/{reading_id}/interpret",
        headers={**headers, "Idempotency-Key": "interpret-once"},
    )
    assert interpreted.status_code == 200, interpreted.text
    payload = interpreted.json()
    assert payload["provider"] == "mock"
    assert payload["model_name"] == "mock-deterministic-v1"
    assert "DEMONSTRATION ONLY" in payload["interpretation_text"]
    assert "not an intelligent tarot reading" in payload["interpretation_text"]
    assert body["question"] in payload["interpretation_text"]
    for card in drawn.json()["draws"]:
        assert card["card_name"] in payload["interpretation_text"]
        assert card["orientation"] in payload["interpretation_text"]
    assert "symbolic and reflective" in payload["structured_result"]["disclaimer"]
    repeated = await client.post(
        f"/api/v1/readings/{reading_id}/interpret",
        headers={**headers, "Idempotency-Key": "interpret-once"},
    )
    assert repeated.status_code == 200
    assert repeated.json()["id"] == payload["id"]
    fetched = await client.get(
        f"/api/v1/readings/{reading_id}/interpretation",
        headers=headers,
    )
    assert fetched.status_code == 200
    assert fetched.json()["id"] == payload["id"]
    async with session_factory() as session:
        after = await _snapshot(session, reading_id)
        stored = await session.scalar(
            select(func.count())
            .select_from(Interpretation)
            .where(Interpretation.reading_id == reading_id)
        )
    assert before == after
    assert stored == 1


@pytest.mark.asyncio
async def test_missing_interpretation_is_a_not_found(client: AsyncClient) -> None:
    created = await client.post(
        "/api/v1/readings",
        json={
            "question": "Is there an interpretation yet?",
            "spread_slug": "single-card",
            "reversals_enabled": False,
        },
    )
    headers = {"Authorization": f"Bearer {created.json()['access_token']}"}
    response = await client.get(
        f"/api/v1/readings/{created.json()['reading_id']}/interpretation",
        headers=headers,
    )
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "interpretation_not_found"


@pytest.mark.asyncio
async def test_request_interpreter_settings_are_not_stored(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret = "secret-key-value"
    captured: dict[str, str] = {}

    async def fake_generate(self: OpenAICompatibleProvider, request):
        captured["base_url"] = self.base_url
        captured["model"] = self.model_name
        captured["api_key"] = self._api_key
        card = request.cards[0]
        structured = StructuredInterpretation(
            card_interpretations=[
                CardInterpretation(
                    position_index=card.position_index,
                    position_name=card.position_name,
                    card_name=card.card_name,
                    orientation=card.orientation,
                    interpretation="A symbolic note.",
                )
            ],
            relationships="One card.",
            overall="Overall note.",
            guidance="Sit with it.",
            disclaimer=SYMBOLIC_DISCLAIMER,
        )
        return GeneratedInterpretation(
            provider=self.provider_name,
            model_name=self.model_name,
            interpretation_text=render_interpretation_text(structured),
            structured_result=structured,
        )

    monkeypatch.setattr(OpenAICompatibleProvider, "generate_reading", fake_generate)
    created = await client.post(
        "/api/v1/readings",
        json={
            "question": "What does this card reflect?",
            "spread_slug": "single-card",
            "reversals_enabled": False,
        },
    )
    assert created.status_code == 201
    body = created.json()
    headers = {"Authorization": f"Bearer {body['access_token']}"}
    reading_id = body["reading_id"]
    incomplete = await client.post(
        f"/api/v1/readings/{reading_id}/interpret",
        headers=headers,
        json={"base_url": "https://models.example/v1", "api_key": secret},
    )
    assert incomplete.status_code == 422
    assert secret not in incomplete.text
    drawn = await client.post(
        f"/api/v1/readings/{reading_id}/draw",
        headers=headers,
        json={"mode": "top", "count": 1},
    )
    assert drawn.status_code == 200
    interpreted = await client.post(
        f"/api/v1/readings/{reading_id}/interpret",
        headers={**headers, "Idempotency-Key": "caller-model"},
        json={
            "base_url": "https://models.example/v1/",
            "model": "example-model",
            "api_key": secret,
        },
    )
    assert interpreted.status_code == 200, interpreted.text
    payload = interpreted.json()
    assert payload["provider"] == "openai_compatible"
    assert payload["model_name"] == "example-model"
    assert secret not in interpreted.text
    assert captured == {
        "base_url": "https://models.example/v1",
        "model": "example-model",
        "api_key": secret,
    }
    async with session_factory() as session:
        stored = await session.scalar(
            select(Interpretation).where(Interpretation.reading_id == uuid.UUID(reading_id))
        )
        replay = await session.scalar(
            select(IdempotencyKey).where(
                IdempotencyKey.reading_id == uuid.UUID(reading_id),
                IdempotencyKey.idempotency_key == "caller-model",
            )
        )
    assert stored is not None
    assert secret not in stored.interpretation_text
    assert secret not in json.dumps(stored.structured_result)
    assert replay is not None
    assert secret not in replay.request_hash
    assert secret not in json.dumps(replay.response_body)
    assert replay.request_hash == interpret_request_hash(
        base_url="https://models.example/v1",
        model="example-model",
        api_key=secret,
    )
