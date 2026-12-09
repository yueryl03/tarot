# Tarot reading frontend

A small React app for the reading API in `../backend`.

The page asks for a question and a spread, then shows one face-down deck. Drag the deck sideways, or press shuffle once, as many times as you like. Laying the cards out creates the reading: the server shuffles all 78 cards once at that moment. The cards then stay face down, showing the public-domain roses-and-lilies back. Clicking one card calls `mode: "select"` for that slot and turns it face up in place. The face shows the public-domain Rider–Waite–Smith picture, with the card name underneath. A card turned during this visit plays a short flip. The browser never receives an unrevealed card. When the spread is full, it can ask the API for an interpretation.

**模型設定 / Model settings** is on the same page. The base URL, model id, and API key are saved in `localStorage` as `tarot.interpreter`. A complete form is sent with `POST /interpret` and is not stored by the API. An empty form uses the server interpreter. See the repository README for the OpenRouter example. Do not commit a real key.

The reading id and bearer token are stored in `localStorage` so a refresh reloads the same deck. The API only returns the token once. Starting over clears the reading token and leaves the model settings in place.

## Run

Start the API on port 8000, then:

```bash
npm install
npm run dev
```

Open http://localhost:3000. Vite proxies `/api` to `http://127.0.0.1:8000`.

Set `VITE_API_BASE` if the API is on another origin, and include that origin in the API `CORS_ORIGINS`.
