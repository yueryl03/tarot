# Tarot

A Rider-Waite-Smith reading app. One reading is one physical deck of 78 cards. The deck is shuffled once, stored, and revealed without replacement. Upright and reversed are orientations of a card, not extra cards. The language model never chooses the cards.

## Documents

| Document | What it covers |
| --- | --- |
| [Tarot drawing engine](TAROT_ENGINE_THEORY_EN.md) | Why the shuffle, orientations, and spreads use this probability model. |
| [Backend](backend/README.md) | API, database, local setup, tests, and limitations. |
| [Frontend](frontend/README.md) | The reading page and how it calls the API. |

## Run locally

Start PostgreSQL, then from `backend/`:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

From `frontend/`:

```bash
npm install
npm run dev
```

Open http://localhost:3000. API docs are at http://localhost:8000/docs.

## Model settings

The page has a **模型設定 / Model settings** form. Fill in all three fields to send a completed spread to your own model. Leave them empty and the server uses its configured interpreter, which defaults to the labelled mock.

| Field | What to enter |
| --- | --- |
| API 位址 / Base URL | An OpenAI-compatible Chat Completions base URL, such as `https://openrouter.ai/api/v1`. |
| 模型 / Model | The model id from that provider. On OpenRouter a free route keeps the `:free` suffix, for example `nvidia/nemotron-3.5-super-vl:free`. |
| API key | The bearer token for that account. |

The browser saves these values in `localStorage` under `tarot.interpreter`. They stay on that browser after you start a new reading. When you ask for an interpretation, the page sends them with that request. The API uses the key to call the model and does not write the key into the database, the stored reading, or this repository. Do not commit a real key.

Server-side `INTERPRETATION_*` variables in `backend/.env` remain the fallback for requests that do not include the form. That file is gitignored.

Turned cards show the 1909 Rider–Waite–Smith pictures drawn by Pamela Colman Smith. Face-down cards, including the shuffle pile, use the matching public-domain roses-and-lilies back. Those scans come from Wikimedia Commons. The name stays under the picture. A newly turned card plays a short flip; cards already open when the page loads stay still. A reversed card turns the picture upside down and leaves the name readable.
