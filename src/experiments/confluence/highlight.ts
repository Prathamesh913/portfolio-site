function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/** Lightweight TS highlighter. Input is escaped before any span is added. */
export function highlight(source: string) {
  const escaped = escapeHtml(source);
  return escaped.replace(
    /(\/\/.*$)|(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(&lt;\/?[\w.]+)|(\b(?:import|export|from|const|let|function|return|type|interface|if|else|new|as|typeof|readonly|extends)\b)/gm,
    (match, comment, block, _string, tag, keyword) => {
      if (comment || block) return `<span class="tok-comment">${match}</span>`;
      if (keyword) return `<span class="tok-key">${match}</span>`;
      if (tag) return `<span class="tok-tag">${match}</span>`;
      return `<span class="tok-str">${match}</span>`;
    },
  );
}
