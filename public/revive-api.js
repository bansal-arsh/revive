// Revive <-> Revive API (the FastAPI server in api/).
// Exposes window.reviveApi, which the AI camera in index.html uses:
//   observe(blob)            -> POST /api/observe, one photo per call
//                               ({summary, observations, unclear, device_guess})
//   chat(history, question)  -> POST /api/chat, returns the updated history
(function () {
  "use strict";

  // Where the API runs once deployed, e.g. "https://revive-api.onrender.com".
  // Leave empty until api/ is deployed; the AI camera then says it isn't connected.
  const PRODUCTION_API = "";
  // `uvicorn app.main:app --reload` serves the API here (see README, step 4).
  const LOCAL_API = "http://localhost:8000";

  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  const base = (isLocal ? LOCAL_API : PRODUCTION_API).replace(/\/+$/, "");

  // Errors the page understands: {code, status, message}.
  // code: "not_configured" | "cancelled" | "offline" | "http" | "invalid_json"
  function fail(code, status, message) {
    const e = new Error(message || code);
    e.code = code;
    e.status = status || 0;
    return e;
  }

  async function request(path, options) {
    if (!base) throw fail("not_configured");
    let res;
    try {
      res = await fetch(base + path, options);
    } catch (e) {
      throw fail(e && e.name === "AbortError" ? "cancelled" : "offline");
    }
    let body = null;
    try { body = await res.json(); } catch (e) { /* not JSON */ }
    if (!res.ok) {
      // The API always answers errors as {"error": "..."}.
      throw fail("http", res.status, body && typeof body.error === "string" ? body.error : res.statusText);
    }
    if (!body || typeof body !== "object") throw fail("invalid_json", res.status);
    return body;
  }

  const post = (path, data, signal) => request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal,
  });

  // The API wants plain base64, without the "data:...;base64," prefix.
  const toBase64 = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

  const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

  window.reviveApi = {
    base,

    async observe(blob, signal) {
      const mime = IMAGE_TYPES.includes(blob.type) ? blob.type : "image/jpeg";
      const b = await post("/api/observe", { image: await toBase64(blob), mime_type: mime }, signal);
      const strings = (x) => (Array.isArray(x) ? x.filter((o) => typeof o === "string" && o.trim()) : []);
      return {
        summary: typeof b.summary === "string" ? b.summary : "",
        observations: strings(b.observations),
        unclear: strings(b.unclear), // what the model couldn't make out in the photo
        device_guess: typeof b.device_guess === "string" && b.device_guess ? b.device_guess : null,
      };
    },

    async chat(history, question, signal) {
      const b = await post("/api/chat", { history, question }, signal);
      if (!Array.isArray(b.history)) throw fail("invalid_json");
      return b.history.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
    },
  };

  // A hosted server may be asleep; this ping starts waking it before the first photo is sent.
  if (base) fetch(base + "/health").catch(() => {});
})();
