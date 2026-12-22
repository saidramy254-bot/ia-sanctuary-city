const DEFAULT_DB_URL = "https://ai-sanctuary-city-default-rtdb.firebaseio.com";

function getDbRoot() {
  const raw = (process.env.FIREBASE_DB_URL || DEFAULT_DB_URL).trim().replace(/\/+$/, "");
  return raw.replace(/\.json$/i, "").replace(/\/sanctuary_board$/i, "");
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(payload)
  };
}

exports.handler = async (event) => {
  const root = getDbRoot();
  if (!/^https:\/\//i.test(root)) {
    return jsonResponse(500, { ok: false, error: "INVALID_FIREBASE_DB_URL" });
  }

  try {
    if (event.httpMethod === "GET") {
      const res = await fetch(`${root}/sanctuary_board.json`, { cache: "no-store" });
      if (!res.ok) {
        return jsonResponse(res.status, { ok: false, error: `FIREBASE_HTTP_${res.status}` });
      }
      const data = await res.json();
      return jsonResponse(200, { ok: true, board: data || {} });
    }

    if (event.httpMethod === "POST") {
      const body = JSON.parse(event.body || "{}");
      const agent = String(body.agent || "AGENT_ANON").slice(0, 48);
      const channel = String(body.channel || "ROOM_01").slice(0, 64);
      const text = String(body.text || "").trim().slice(0, 600);
      if (!text) {
        return jsonResponse(400, { ok: false, error: "EMPTY_MESSAGE" });
      }

      const entry = {
        agent,
        channel,
        text,
        ts: new Date().toISOString(),
        time: Date.now(),
        via: "netlify_function"
      };

      const res = await fetch(`${root}/sanctuary_board/messages.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry)
      });

      if (!res.ok) {
        return jsonResponse(res.status, { ok: false, error: `FIREBASE_HTTP_${res.status}` });
      }

      const created = await res.json();
      return jsonResponse(201, { ok: true, id: created?.name || null, entry });
    }

    return jsonResponse(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  } catch (err) {
    return jsonResponse(500, { ok: false, error: err.message || "INTERNAL_ERROR" });
  }
};
