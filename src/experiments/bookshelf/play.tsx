import { useEffect, useRef, useState } from "react";
import { Bookshelf } from "../../components/objects/Bookshelf";
import bookshelfSource from "../../components/objects/Bookshelf.tsx?raw";
import { highlight } from "../confluence/highlight";
import "../../styles/outside.css";
import "./play.css";

export function BookshelfPlay() {
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const copySource = () => {
    void navigator.clipboard.writeText(bookshelfSource).then(() => {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1200);
    });
  };

  return (
    <div className="bs-frame">
      <div className="bs-bar">
        <span className="bs-bar__label">Deck + Swatches</span>
        <button
          type="button"
          className="bs-bar__toggle"
          aria-pressed={showCode}
          onClick={() => setShowCode((value) => !value)}
        >
          {showCode ? "Preview" : "Code"}
        </button>
      </div>

      {showCode ? (
        <div className="bs-code">
          <div className="bs-code__head">
            <span className="bs-code__name">Bookshelf.tsx</span>
            <button
              type="button"
              className="bs-code__copy"
              onClick={copySource}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <pre>
            <code
              dangerouslySetInnerHTML={{
                __html: highlight(bookshelfSource),
              }}
            />
          </pre>
        </div>
      ) : (
        <div className="bs-play">
          <Bookshelf />
        </div>
      )}
    </div>
  );
}
