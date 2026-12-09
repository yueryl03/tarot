import { useState } from "react";

/** Public-domain Waite–Smith roses-and-lilies back, one scan shared by every face-down card. */
const CARD_BACK_SRC = "/cards/rws/back.jpg";

export function CardBack() {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className="back-pattern" />;
  }
  return (
    <img
      className="card-back-art"
      src={CARD_BACK_SRC}
      alt=""
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
