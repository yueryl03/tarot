import { useEffect, useMemo, useRef, useState } from "react";

import { CardBack } from "./CardBack";
import { CardFace } from "./CardFace";
import { Copy } from "./Copy";
import {
  orientationName,
  orientationNameEn,
  positionName,
  spreadName,
  statusName,
  statusNameEn,
  suitName,
  suitNameEn,
} from "../labels";
import type { DrawRequest, Interpretation, ReadingState } from "../types";

interface ReadingTableProps {
  reading: ReadingState;
  interpretation: Interpretation | null;
  busy: boolean;
  interpreterReady: boolean;
  onDraw: (body: DrawRequest) => void;
  onInterpret: () => void;
  onReset: () => void;
}

const DECK_SIZE = 78;

export function ReadingTable({
  reading,
  interpretation,
  busy,
  interpreterReady,
  onDraw,
  onInterpret,
  onReset,
}: ReadingTableProps) {
  const revealed = useMemo(
    () => new Set(reading.revealed_slot_indices),
    [reading.revealed_slot_indices],
  );
  const knownSlots = useRef(new Set(reading.revealed_slot_indices));
  const [flippingSlots, setFlippingSlots] = useState<Set<number>>(new Set());
  useEffect(() => {
    const fresh = reading.revealed_slot_indices.filter((slot) => !knownSlots.current.has(slot));
    knownSlots.current = new Set(reading.revealed_slot_indices);
    setFlippingSlots(new Set(fresh));
  }, [reading.revealed_slot_indices]);
  const cardBySlot = useMemo(
    () => new Map(reading.draws.map((card) => [card.slot_index, card])),
    [reading.draws],
  );
  const remaining = reading.remaining_positions.length;
  const done = reading.status === "completed";
  const nextPosition = reading.remaining_positions[0] ?? null;

  function drawSlot(slot: number) {
    if (done || busy || revealed.has(slot) || remaining === 0) {
      return;
    }
    onDraw({ mode: "select", slot_indices: [slot] });
  }

  return (
    <section className="table">
      <div className="table-head">
        <div>
          <p className="eyebrow">
            {spreadName(reading.spread)} · {statusName(reading.status)}
            <span className="en">
              {reading.spread.name} · {statusNameEn(reading.status)}
            </span>
          </p>
          <h2>{reading.question}</h2>
          <p className="quiet">
            <Copy
              zh={
                reading.reversals_enabled
                  ? `逆位已在洗牌時決定。還剩 ${reading.available_count} 張蓋著的牌${
                      remaining > 0 ? `，牌陣還需要 ${remaining} 張` : "，牌陣已滿"
                    }。`
                  : `這一局全部正位。還剩 ${reading.available_count} 張蓋著的牌${
                      remaining > 0 ? `，牌陣還需要 ${remaining} 張` : "，牌陣已滿"
                    }。`
              }
              en={
                reading.reversals_enabled
                  ? `Reversals were fixed during the shuffle. ${reading.available_count} cards remain face down${
                      remaining > 0
                        ? `, and the spread still needs ${remaining}.`
                        : ", and the spread is full."
                    }`
                  : `Every card in this reading is upright. ${reading.available_count} cards remain face down${
                      remaining > 0
                        ? `, and the spread still needs ${remaining}.`
                        : ", and the spread is full."
                    }`
              }
            />
          </p>
        </div>
        <button className="ghost" type="button" onClick={onReset} disabled={busy}>
          <Copy zh="重新開始" en="Start over" />
        </button>
      </div>

      <SpreadSection
        reading={reading}
        nextIndex={nextPosition?.position_index ?? null}
        flippingSlots={flippingSlots}
      />

      {done ? null : (
        <div className="draw-bar">
          <p>
            <Copy
              zh="七十八張牌都蓋著。點一張就抽那一張，翻開時先看到牌圖，名字留在圖下面。"
              en="All 78 cards stay face down. Click one to draw it. The picture turns over first, and the name sits under it."
            />
          </p>
        </div>
      )}

      <div className="fan">
        {Array.from({ length: DECK_SIZE }, (_, slot) => {
          const card = cardBySlot.get(slot);
          if (card) {
            return (
              <CardFace
                key={slot}
                card={card}
                compact
                flip={flippingSlots.has(slot)}
              />
            );
          }
          return (
            <button
              key={slot}
              type="button"
              className="card-tile is-back"
              disabled={done || busy || remaining === 0}
              aria-label={`第 ${slot + 1} 張牌背。 Card back ${slot + 1}.`}
              onClick={() => drawSlot(slot)}
            >
              <CardBack />
            </button>
          );
        })}
      </div>

      {reading.draws.length > 0 ? (
        <ol className="draw-list">
          {reading.draws.map((card) => (
            <li key={card.slot_index}>
              <span>
                {card.draw_order}. {positionName(card.spread_position_name)}
              </span>
              <strong>{card.card_name}</strong>
              <em>
                {orientationName(card.orientation)} / {orientationNameEn(card.orientation)}
                {suitName(card.suit)
                  ? ` · ${suitName(card.suit)} / ${suitNameEn(card.suit)}`
                  : ""}
              </em>
              <p className="meaning">{card.general_meaning}</p>
            </li>
          ))}
        </ol>
      ) : null}

      {done ? (
        <InterpretationPanel
          interpretation={interpretation}
          busy={busy}
          interpreterReady={interpreterReady}
          onInterpret={onInterpret}
        />
      ) : null}
    </section>
  );
}

function SpreadSection({
  reading,
  nextIndex,
  flippingSlots,
}: {
  reading: ReadingState;
  nextIndex: number | null;
  flippingSlots: Set<number>;
}) {
  const byPosition = new Map(
    reading.draws.map((card) => [card.spread_position_index, card]),
  );
  if (reading.spread.slug === "celtic-cross") {
    return (
      <div className="celtic">
        {reading.spread.positions.map((position) => {
          const card = byPosition.get(position.position_index);
          return (
            <Slot
              key={position.position_index}
              name={position.name}
              description={position.description}
              card={card}
              isNext={position.position_index === nextIndex}
              flip={Boolean(card && flippingSlots.has(card.slot_index))}
              area={CELTIC_AREA[position.position_index]}
              crossing={position.position_index === 1}
            />
          );
        })}
      </div>
    );
  }
  return (
    <ol className={`spread-row count-${reading.spread.card_count}`}>
      {reading.spread.positions.map((position) => {
        const card = byPosition.get(position.position_index);
        return (
          <li key={position.position_index}>
            <Slot
              name={position.name}
              description={position.description}
              card={card}
              isNext={position.position_index === nextIndex}
              flip={Boolean(card && flippingSlots.has(card.slot_index))}
            />
          </li>
        );
      })}
    </ol>
  );
}

const CELTIC_AREA = [
  "present",
  "present",
  "foundation",
  "past",
  "crown",
  "near",
  "self",
  "environment",
  "hopes",
  "outcome",
];

function Slot({
  name,
  description,
  card,
  isNext,
  flip = false,
  area,
  crossing = false,
}: {
  name: string;
  description: string;
  card: ReadingState["draws"][number] | undefined;
  isNext: boolean;
  flip?: boolean;
  area?: string;
  crossing?: boolean;
}) {
  return (
    <article
      className={[
        "position",
        card ? "is-filled" : "is-empty",
        isNext ? "is-next" : "",
        crossing ? "is-crossing" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={area ? { gridArea: area } : undefined}
      title={description}
    >
      <header>
        <span>
          {positionName(name)}
          {positionName(name) !== name ? <span className="en">{name}</span> : null}
        </span>
        {isNext && !card ? (
          <em>
            下一張<span className="en">Next</span>
          </em>
        ) : null}
      </header>
      <p className="position-note">{description}</p>
      {card ? <CardFace card={card} flip={flip} /> : (
        <p className="waiting">
          尚未翻開<span className="en">Face down</span>
        </p>
      )}
    </article>
  );
}

function InterpretationPanel({
  interpretation,
  busy,
  interpreterReady,
  onInterpret,
}: {
  interpretation: Interpretation | null;
  busy: boolean;
  interpreterReady: boolean;
  onInterpret: () => void;
}) {
  if (!interpretation) {
    return (
      <div className="interpret-prompt">
        <p>
          {interpreterReady ? (
            <Copy
              zh="牌陣已完整。解讀會把已翻開的牌交給你填的模型，模型不能改牌序或正逆位。"
              en="The spread is complete. Interpretation sends the revealed cards to the model you entered. That model cannot change their order or orientation."
            />
          ) : (
            <Copy
              zh="牌陣已完整。尚未填模型時，這是伺服器的示範解讀，不會改動牌序或正逆位。"
              en="The spread is complete. Without model settings, this is the server's demonstration reading. It cannot change card order or orientation."
            />
          )}
        </p>
        <button className="primary" type="button" disabled={busy} onClick={onInterpret}>
          {busy ? (
            <Copy zh="正在產生…" en="Writing…" />
          ) : interpreterReady ? (
            <Copy zh="請模型解讀" en="Ask the model to interpret" />
          ) : (
            <Copy zh="產生示範解讀" en="Create the demonstration reading" />
          )}
        </button>
      </div>
    );
  }

  const structured = interpretation.structured_result;
  const demonstration =
    interpretation.provider === "mock" ||
    interpretation.interpretation_text.includes("DEMONSTRATION ONLY");

  return (
    <article className="interpretation">
      {demonstration ? (
        <p className="banner">
          <Copy
            zh="這是示範解讀，用來確認流程。它不是語言模型寫的占卜。"
            en="This is a demonstration reading used to check the flow. It was not written by a language model."
          />
        </p>
      ) : null}
      <h3>
        整體<span className="en">Overall</span>
      </h3>
      <p>{structured.overall}</p>
      <h3>
        指引<span className="en">Guidance</span>
      </h3>
      <p>{structured.guidance}</p>
      <h3>
        牌與牌的關係<span className="en">How the cards relate</span>
      </h3>
      <p>{structured.relationships}</p>
      <div className="card-readings">
        {structured.card_interpretations.map((card) => (
          <section key={card.position_index}>
            <h4>
              {positionName(card.position_name)}
              {positionName(card.position_name) !== card.position_name
                ? ` / ${card.position_name}`
                : ""}{" "}
              · {card.card_name} · {orientationName(card.orientation)} /{" "}
              {orientationNameEn(card.orientation)}
            </h4>
            <p>{card.interpretation}</p>
          </section>
        ))}
      </div>
      <p className="disclaimer">{structured.disclaimer}</p>
    </article>
  );
}
