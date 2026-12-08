import { useEffect, useRef, useState } from "react";

import { Copy } from "./Copy";

interface ShuffleTableProps {
  question: string;
  reversalsEnabled: boolean;
  busy: boolean;
  onBack: () => void;
  onLayOut: () => void;
}

const STACK = [0, 1, 2, 3, 4, 5];
const PACKET = [0, 1, 2];
const PASS_DISTANCE = 110;

export function ShuffleTable({
  question,
  reversalsEnabled,
  busy,
  onBack,
  onLayOut,
}: ShuffleTableProps) {
  const [passes, setPasses] = useState(0);
  const [held, setHeld] = useState(false);
  const [packetX, setPacketX] = useState(0);
  const drag = useRef<{ lastX: number; carry: number } | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (busy || event.button !== 0) {
      return;
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some pointer events cannot be captured. The drag still follows the cloth.
    }
    drag.current = { lastX: event.clientX, carry: 0 };
    setHeld(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) {
      return;
    }
    const dx = event.clientX - current.lastX;
    current.lastX = event.clientX;
    current.carry += Math.abs(dx);
    setPacketX((value) => Math.max(-84, Math.min(84, value + dx)));
    if (current.carry >= PASS_DISTANCE) {
      current.carry = 0;
      setPasses((value) => value + 1);
      setPacketX((value) => value * -0.25);
    }
  }

  function releasePointer() {
    if (!drag.current) {
      return;
    }
    drag.current = null;
    setHeld(false);
    setPacketX(0);
  }

  function shuffleOnce() {
    if (busy) {
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setPasses((value) => value + 1);
      return;
    }
    setHeld(true);
    setPacketX(72);
    const across = window.setTimeout(() => setPacketX(-68), 160);
    const settle = window.setTimeout(() => {
      setPacketX(0);
      setHeld(false);
      setPasses((value) => value + 1);
    }, 340);
    timers.current.push(across, settle);
  }

  const ready = passes > 0 && !busy;

  return (
    <section className="shuffle">
      <p className="eyebrow">
        洗牌
        <span className="en">Shuffle</span>
      </p>
      <h2>{question}</h2>
      <p className="quiet">
        <Copy
          zh="按住牌疊左右拖動，把一疊牌換到另一邊，直到你覺得夠了。這些是手上的動作。按下攤開時，伺服器才把七十八張牌洗好。"
          en="Hold the deck and drag sideways, moving a packet from one side to the other, until it feels like enough. Those passes are your hands. The server orders all 78 cards when you lay them out."
        />
      </p>
      <p className="quiet">
        <Copy
          zh={
            reversalsEnabled
              ? "正逆位也在攤開時決定，每張牌有一半的機會是逆位。攤開之後就不能再洗。"
              : "這一局不使用逆位，攤開時只決定牌序。攤開之後就不能再洗。"
          }
          en={
            reversalsEnabled
              ? "Orientation is fixed then too: each card is reversed with probability 1/2. After the deck is laid out, it cannot be shuffled again."
              : "This reading does not use reversals, so laying the deck out only fixes the order. After that, it cannot be shuffled again."
          }
        />
      </p>

      <div
        className={held ? "shuffle-cloth is-held" : "shuffle-cloth"}
        role="group"
        aria-label="牌疊。按住左右拖動來洗牌。 Deck. Hold and drag sideways to shuffle."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
      >
        <div className="deck-pile" aria-hidden="true">
          {STACK.map((layer) => (
            <span
              key={layer}
              className="pile-card"
              style={{
                transform: `translate(${layer * 0.7}px, ${(STACK.length - 1 - layer) * 7}px)`,
                zIndex: layer,
              }}
            >
              <span className="back-pattern" />
            </span>
          ))}
          <span
            className="pile-packet"
            style={{
              transform: `translate(${packetX}px, ${held ? -18 : 0}px) rotate(${packetX / 26}deg)`,
            }}
          >
            {PACKET.map((layer) => (
              <span key={layer} style={{ transform: `translate(${layer * 3}px, ${layer * -3}px)` }}>
                <span className="back-pattern" />
              </span>
            ))}
          </span>
        </div>
        <p className="shuffle-hint">
          <Copy zh="按住牌疊，左右拖動" en="Hold the deck and drag sideways" />
        </p>
      </div>

      <p className="shuffle-count" aria-live="polite">
        {passes === 0 ? (
          <Copy zh="還沒洗過。" en="Not shuffled yet." />
        ) : (
          <Copy zh={`已換手 ${passes} 次。`} en={`Passed the cards ${passes} ${passes === 1 ? "time" : "times"}.`} />
        )}
      </p>

      <div className="shuffle-actions">
        <button className="ghost" type="button" onClick={onBack} disabled={busy}>
          <Copy zh="回到問題" en="Back to the question" />
        </button>
        <button className="secondary" type="button" onClick={shuffleOnce} disabled={busy}>
          <Copy zh="洗一次" en="Shuffle once" />
        </button>
        <button className="primary" type="button" onClick={onLayOut} disabled={!ready}>
          {busy ? (
            <Copy zh="正在排牌…" en="Ordering the deck…" />
          ) : (
            <Copy zh="攤開牌" en="Lay the cards out" />
          )}
        </button>
      </div>
    </section>
  );
}
