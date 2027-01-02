// Cloudflare Pages Function: /ics-proxy
// Safely fetches external calendar .ics feeds over HTTPS for the Personal OS static PWA.

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB safety cap
const TIMEOUT_MS = 10000;

function jsonError(status, message) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function isBlockedHost(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (host === "0.0.0.0" || host === "::1" || host === "::") return true;
  // Block obvious private / link-local IPv4 ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

export async function onRequestGet({ request }) {
  const reqUrl = new URL(request.url);
  const rawTarget = reqUrl.searchParams.get("url");
  if (!rawTarget) {
    return jsonError(400, "Missing calendar URL.");
  }

  let target;
  try {
    target = new URL(rawTarget);
  } catch {
    return jsonError(400, "Invalid calendar URL.");
  }

  if (target.protocol !== "https:") {
    return jsonError(400, "Only HTTPS calendar links are supported.");
  }
  if (isBlockedHost(target.hostname)) {
    return jsonError(403, "This host is not allowed.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(target.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "Accept": "text/calendar, text/plain;q=0.9, */*;q=0.1",
        "User-Agent": "PersonalOS-ICS-Proxy/1.0",
      },
    });

    if (!upstream.ok) {
      return jsonError(502, `Calendar server returned HTTP ${upstream.status}.`);
    }

    const contentLength = Number(upstream.headers.get("content-length") || "0");
    if (contentLength > MAX_BYTES) {
      return jsonError(413, "Calendar file is too large.");
    }

    const text = await upstream.text();
    if (text.length > MAX_BYTES) {
      return jsonError(413, "Calendar file is too large.");
    }
    if (!text.includes("BEGIN:VCALENDAR")) {
      return jsonError(422, "The link did not return a valid .ics calendar file.");
    }

    return new Response(text, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err && err.name === "AbortError") {
      return jsonError(504, "Timed out while fetching calendar.");
    }
    return jsonError(502, "Could not fetch calendar feed.");
  } finally {
    clearTimeout(timer);
  }
}
