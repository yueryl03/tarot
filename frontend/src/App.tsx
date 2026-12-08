import { useEffect, useRef, useState } from "react";

import {
  ApiError,
  createReading,
  drawCards,
  errorMessage,
  getInterpretation,
  getReading,
  interpretReading,
  listSpreads,
} from "./api";
import { Copy } from "./components/Copy";
import { ModelSettings } from "./components/ModelSettings";
import { ReadingTable } from "./components/ReadingTable";
import { SetupScreen } from "./components/SetupScreen";
import { ShuffleTable } from "./components/ShuffleTable";
import {
  interpreterReady,
  interpreterRequest,
  loadInterpreter,
  saveInterpreter,
  type InterpreterSettings,
} from "./interpreter";
import { clearSession, loadSession, saveSession } from "./session";
import type { DrawRequest, Interpretation, ReadingState, Spread } from "./types";

interface PendingReading {
  question: string;
  spreadSlug: string;
  reversalsEnabled: boolean;
}

export function App() {
  const [spreads, setSpreads] = useState<Spread[] | null>(null);
  const [reading, setReading] = useState<ReadingState | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [interpretation, setInterpretation] = useState<Interpretation | null>(null);
  const [modelSettings, setModelSettings] = useState<InterpreterSettings>(loadInterpreter);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingReading | null>(null);
  const lock = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const catalog = await listSpreads();
        if (cancelled) {
          return;
        }
        setSpreads(catalog.spreads);
        const saved = loadSession();
        if (!saved) {
          return;
        }
        try {
          const state = await getReading(saved.readingId, saved.accessToken);
          if (cancelled) {
            return;
          }
          setToken(saved.accessToken);
          setReading(state);
          if (state.status === "completed") {
            await loadInterpretation(saved.readingId, saved.accessToken, cancelled);
          }
        } catch (caught) {
          clearSession();
          if (!cancelled) {
            setError(
              caught instanceof ApiError && caught.status === 401
                ? "先前的占卜憑證已失效，請重新開始。 The saved reading token is no longer valid. Start a new reading."
                : errorMessage(caught),
            );
          }
        }
      } catch (caught) {
        if (!cancelled) {
          setError(errorMessage(caught));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadInterpretation(readingId: string, accessToken: string, cancelled = false) {
    try {
      const existing = await getInterpretation(readingId, accessToken);
      if (!cancelled) {
        setInterpretation(existing);
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) {
        return;
      }
      if (!cancelled) {
        setError(errorMessage(caught));
      }
    }
  }

  function beginShuffle(input: PendingReading) {
    setError(null);
    setPending(input);
  }

  async function start(input: PendingReading) {
    if (lock.current) {
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const created = await createReading({
        question: input.question,
        spread_slug: input.spreadSlug,
        reversals_enabled: input.reversalsEnabled,
      });
      saveSession({
        readingId: created.reading_id,
        accessToken: created.access_token,
      });
      setToken(created.access_token);
      setInterpretation(null);
      setPending(null);
      setReading(created);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function draw(body: DrawRequest) {
    if (!reading || !token || lock.current) {
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await drawCards(reading.reading_id, token, body, crypto.randomUUID());
      const next = await getReading(reading.reading_id, token);
      setReading(next);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function updateModelSettings(next: InterpreterSettings) {
    setModelSettings(next);
    saveInterpreter(next);
  }

  async function interpret() {
    if (!reading || !token || lock.current) {
      return;
    }
    let interpreter;
    try {
      interpreter = interpreterRequest(modelSettings);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : errorMessage(caught));
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await interpretReading(
        reading.reading_id,
        token,
        crypto.randomUUID(),
        interpreter ?? undefined,
      );
      setInterpretation(result);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function reset() {
    if (
      reading &&
      reading.status !== "completed" &&
      !window.confirm(
        "重新開始會留下這一局，但這個瀏覽器將無法再打開它。要繼續嗎？\nStarting over leaves this reading on the server, but this browser will not be able to open it again. Continue?",
      )
    ) {
      return;
    }
    clearSession();
    setReading(null);
    setToken(null);
    setInterpretation(null);
    setPending(null);
    setError(null);
  }

  return (
    <div className="app">
      <header className="masthead">
        <p className="mark">78</p>
        <div>
          <h1>一副牌，一次洗牌</h1>
          <p className="en title-en">One deck, shuffled once</p>
          <p>
            <Copy
              zh="先洗牌，再攤開。牌序和正逆位在攤開時決定一次。點選牌背只是翻開已經放好的那一張。"
              en="Shuffle the deck, then lay it out. Order and orientation are fixed once, at that moment. Choosing a card back only reveals the card already waiting there."
            />
          </p>
        </div>
      </header>

      {!loading ? (
        <ModelSettings value={modelSettings} onChange={updateModelSettings} />
      ) : null}

      {error ? <p className="error banner-error">{error}</p> : null}

      {loading ? (
        <p className="quiet center">
          <Copy zh="正在連接牌桌…" en="Connecting to the table…" />
        </p>
      ) : null}

      {!loading && !reading && !pending && spreads ? (
        <SetupScreen spreads={spreads} busy={busy} onStart={beginShuffle} />
      ) : null}

      {!loading && !reading && pending ? (
        <ShuffleTable
          question={pending.question}
          reversalsEnabled={pending.reversalsEnabled}
          busy={busy}
          onBack={() => setPending(null)}
          onLayOut={() => void start(pending)}
        />
      ) : null}

      {!loading && !reading && !spreads ? (
        <p className="quiet center">
          <Copy
            zh="後端還沒有回應。在 backend 目錄執行 uvicorn 後重新整理。"
            en="The API has not responded. Start uvicorn from the backend directory, then refresh."
          />
        </p>
      ) : null}

      {reading ? (
        <ReadingTable
          key={reading.reading_id}
          reading={reading}
          interpretation={interpretation}
          busy={busy}
          interpreterReady={interpreterReady(modelSettings)}
          onDraw={(body) => void draw(body)}
          onInterpret={() => void interpret()}
          onReset={reset}
        />
      ) : null}
    </div>
  );
}
