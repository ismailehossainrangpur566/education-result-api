// Vercel serverless proxy for the third-party Bangladesh education result API.
// This endpoint does not bypass CAPTCHA or access private board systems.
const UPSTREAM = "https://api.bangladeshgov.org/";
const DEFAULT_ALLOWED_ORIGIN = "https://educationresult.wapka.website";

function json(res, status, body, origin) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Vary", "Origin");
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  res.end(JSON.stringify(body));
}
function allowedOrigin(req) {
  const configured = (process.env.ALLOWED_ORIGINS || DEFAULT_ALLOWED_ORIGIN).split(",").map(s => s.trim()).filter(Boolean);
  const origin = req.headers.origin || "";
  if (!origin) return "";
  return configured.includes("*") || configured.includes(origin) ? origin : null;
}
function getParams(req) { return req.method === "GET" ? (req.query || {}) : (req.body || {}); }

module.exports = async function handler(req, res) {
  const origin = allowedOrigin(req);
  if (origin === null) return json(res, 403, { error: true, message: "এই ওয়েবসাইটের Origin অনুমোদিত নয়। Vercel-এর ALLOWED_ORIGINS সেটিংস পরীক্ষা করুন।" });
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Vary", "Origin");
    }
    return res.end();
  }
  if (req.method === "GET" && !req.query?.exam) {
    return json(res, 200, { ok: true, service: "Education Result API Proxy", status: "ready", note: "POST exam, year, board, roll and reg to /api/result" }, origin);
  }
  if (req.method !== "POST" && req.method !== "GET") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return json(res, 405, { error: true, message: "শুধু GET অথবা POST অনুরোধ গ্রহণ করা হয়।" }, origin);
  }

  const p = getParams(req);
  const exam = String(p.exam || "").trim().toLowerCase();
  const year = String(p.year || "").trim();
  const board = String(p.board || "").trim().toLowerCase();
  const roll = String(p.roll || "").trim();
  const reg = String(p.reg || "").trim();
  const exams = new Set(["ssc", "hsc", "jsc"]);
  const boards = new Set(["dhaka","rajshahi","comilla","chittagong","barisal","sylhet","dinajpur","jessore","mymensingh","madrasah","technical"]);
  const currentYear = new Date().getFullYear();

  if (!exams.has(exam)) return json(res, 400, { error: true, message: "পরীক্ষার ধরন সঠিক নয়। SSC, HSC অথবা JSC নির্বাচন করুন।" }, origin);
  if (!/^\d{4}$/.test(year) || Number(year) < 2000 || Number(year) > currentYear) return json(res, 400, { error: true, message: "পরীক্ষার বছর সঠিক নয়।" }, origin);
  if (!boards.has(board)) return json(res, 400, { error: true, message: "শিক্ষা বোর্ড সঠিক নয়।" }, origin);
  if (!/^\d{1,20}$/.test(roll) || !/^\d{1,25}$/.test(reg)) return json(res, 400, { error: true, message: "রোল ও রেজিস্ট্রেশন নম্বর শুধু সংখ্যা হতে হবে।" }, origin);

  const upstreamUrl = new URL(UPSTREAM);
  upstreamUrl.search = new URLSearchParams({ exam, year, board, roll, reg }).toString();
  try {
    const upstream = await fetch(upstreamUrl, {
      method: "GET",
      headers: { "Accept": "application/json", "User-Agent": "EducationResultPortal/1.0 result lookup" },
      signal: AbortSignal.timeout(20000)
    });
    const text = await upstream.text();
    let data;
    try { data = JSON.parse(text); }
    catch { return json(res, 502, { error: true, message: "ফলাফল প্রদানকারী সার্ভার JSON ফলাফল দেয়নি। সার্ভার সাময়িকভাবে বন্ধ বা পরিবর্তিত হতে পারে।" }, origin); }
    if (!upstream.ok) return json(res, 502, { error: true, message: "ফলাফল প্রদানকারী সার্ভার এখন সাড়া দিচ্ছে না (HTTP " + upstream.status + ")। কিছুক্ষণ পর চেষ্টা করুন।" }, origin);
    return json(res, 200, data, origin);
  } catch (error) {
    console.error("RESULT API ERROR:", error);
    console.error("ERROR NAME:", error?.name);
    console.error("ERROR CODE:", error?.cause?.code);
    console.error("ERROR MESSAGE:", error?.message);

    const timeout = error && (
        error.name === "TimeoutError" ||
        error.name === "AbortError"
    );

    return json(res, 502, {
        error: true,
        message: timeout
            ? "ফলাফল সার্ভার থেকে উত্তর পেতে বেশি সময় লাগছে।"
            : "Vercel থেকে ফলাফল সার্ভারে সংযোগ ব্যর্থ হয়েছে।",
        diagnostic: {
            name: error?.name || "Unknown",
            code: error?.cause?.code || "",
            details: error?.message || "Unknown error"
        }
    }, origin);
}
    return json(res, 502, { error: true, message: timeout ? "ফলাফল সার্ভার থেকে উত্তর পেতে বেশি সময় লাগছে। পরে আবার চেষ্টা করুন।" : "Vercel সার্ভার ফলাফল প্রদানকারীর সঙ্গে সংযোগ করতে পারেনি। API সাময়িকভাবে বন্ধ থাকতে পারে।" }, origin);
  }
};
