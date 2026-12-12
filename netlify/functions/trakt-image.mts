// Netlify mirror of api/trakt/image.ts — cached artwork proxy.
// Only Trakt image hosts are permitted (SSRF guard).

const TIMEOUT = 8_000;
const ALLOWED_HOST = /(^|\.)trakt\.tv$/i;
const ALLOWED_IMAGE_PATH = /\.(webp|jpg|jpeg|png)$/i;

function isAllowedImage(raw: string): boolean {
  try {
    const url = new URL(raw);
    return (
      url.protocol === "https:" &&
      ALLOWED_HOST.test(url.hostname) &&
      // Trakt migrated from walter-r2.trakt.tv/images/... to
      // media.trakt.tv/... (no "/images/" segment), so don't pin the
      // pathname shape — the host allowlist + image extension is the
      // SSRF boundary.
      ALLOWED_IMAGE_PATH.test(url.pathname)
    );
  } catch {
    return false;
  }
}

export const handler = async (event: { queryStringParameters?: Record<string, string> }) => {
  const raw = event.queryStringParameters?.u ?? "";
  if (!raw || !isAllowedImage(raw)) {
    return { statusCode: 400, headers: { "Cache-Control": "public, max-age=300" }, body: "" };
  }
  try {
    const upstream = await fetch(raw, {
      headers: { Accept: "image/*", "User-Agent": "portfolio-currently/1.0" },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!upstream.ok) {
      return { statusCode: 404, headers: { "Cache-Control": "public, max-age=300" }, body: "" };
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    return {
      statusCode: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "image/jpeg",
        "Cache-Control":
          "public, max-age=2592000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
      },
      body: buffer.toString("base64"),
      isBase64Encoded: true,
    };
  } catch {
    return { statusCode: 502, headers: { "Cache-Control": "public, max-age=300" }, body: "" };
  }
};
