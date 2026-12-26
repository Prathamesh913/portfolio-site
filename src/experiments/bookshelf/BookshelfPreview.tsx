import type { CSSProperties } from "react";
import { books } from "../../data/outsideOfWork";
import "./play.css";

const CENTER_SLUG = "blue-sisters";
const FAN_OFFSETS = [-2, -1, 0, 1, 2] as const;

function previewStyle(offset: number, ratio: number): CSSProperties {
  const abs = Math.abs(offset);
  const sign = offset < 0 ? -1 : 1;
  if (offset === 0) {
    return {
      "--ratio": ratio,
      transform: "translate3d(0, -3px, 0) scale(1) rotate(0deg)",
      opacity: 1,
      zIndex: 20,
      filter: "brightness(1)",
    } as CSSProperties;
  }
  const x = sign * (abs === 1 ? 26 : 45);
  const y = abs === 1 ? 4 : 8;
  const scale = abs === 1 ? 0.91 : 0.82;
  const rot = sign * (abs === 1 ? 6 : 11);
  return {
    "--ratio": ratio,
    transform: `translate3d(${x}%, ${y}px, 0) scale(${scale}) rotate(${rot}deg)`,
    opacity: abs === 1 ? 0.84 : 0.52,
    zIndex: 15 - abs,
    filter: `brightness(${abs === 1 ? 0.72 : 0.5})`,
  } as CSSProperties;
}

export function BookshelfPreview() {
  const centerIdx = Math.max(
    0,
    books.findIndex((book) => book.slug === CENTER_SLUG),
  );
  const total = books.length;
  if (total === 0) return null;

  return (
    <div className="bs-preview">
      <span className="bs-preview__glow" aria-hidden="true" />
      <div className="bs-preview__fan">
        {FAN_OFFSETS.map((offset) => {
          const book = books[(centerIdx + offset + total) % total];
          if (!book) return null;
          const ratio = Number((book.w / book.h).toFixed(3));
          const isFront = offset === 0;
          return (
            <div
              key={book.slug}
              className={`bs-preview__card${isFront ? " is-front" : ""}`}
              style={previewStyle(offset, ratio)}
            >
              <img
                src={book.src}
                alt=""
                width={book.w}
                height={book.h}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
