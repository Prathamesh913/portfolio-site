/** Fictional product mark used by all three use-case scenes. */
export function TendrilBrand() {
  return (
    <span className="uc-brand">
      <svg
        className="uc-brand__mark"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          d="M4 5.5c4.8 1.8 7 4.2 8 6.5"
          fill="none"
          stroke="#ec5b2b"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M20 5.5c-4.8 1.8-7 4.2-8 6.5"
          fill="none"
          stroke="#6ba1e6"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M5 19c4.3-1.1 6.4-3.8 7-7"
          fill="none"
          stroke="#93c08c"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M19 19c-4.3-1.1-6.4-3.8-7-7"
          fill="none"
          stroke="#e6b450"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="2.1" fill="currentColor" />
      </svg>
      <span className="uc-brand__name">Tendril</span>
    </span>
  );
}
