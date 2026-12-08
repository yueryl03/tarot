import { useState } from "react";

import { cardImageSrc } from "../cardImage";
import { orientationName, orientationNameEn } from "../labels";
import type { RevealedCard } from "../types";

export function CardFace({
  card,
  compact = false,
  flip = false,
}: {
  card: RevealedCard;
  compact?: boolean;
  flip?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = cardImageSrc(card.image_key);
  const reversed = card.orientation === "reversed";
  const className = [
    compact ? "card-tile is-face" : "face",
    reversed ? "is-reversed" : "",
    flip ? "is-flipping" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      {src && !failed ? (
        <img
          className="card-art"
          src={src}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : null}
      <p className={compact ? "tile-name" : "face-name"}>{card.card_name}</p>
      <p className={compact ? "tile-orientation" : "face-meta"}>
        <span>
          {orientationName(card.orientation)} / {orientationNameEn(card.orientation)}
        </span>
      </p>
    </div>
  );
}
