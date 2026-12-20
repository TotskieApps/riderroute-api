const PROMPT = "This image is a delivery waybill or a screenshot of parcels for a rider in the Philippines. List every recipient. Return ONLY a JSON array, no other text. Each item: {\"name\":\"\",\"address\":\"\",\"area\":\"\",\"parcel_count\":1}. area is the barangay, district or city in a few words. Use an empty string when unknown. Never invent data.";

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", process.env.ALLOWED_ORIGIN || "https://totskieapps.github.io");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-app-code");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const want = String(process.env.APP_CODE || "").trim();
  const got = String(req.headers["x-app-code"] || "").trim();
  if (!want || got !== want)
    return res.status(403).json({ error: "Code mismatch: app " + got.length + ", server " + want.length });
  const { image, media_type } = req.body || {};
  if (!image || image.length > 4000000) return res.status(400).json({ error: "Bad image" });
  const model = process.env.MODEL || "gemini-2.5-flash";
  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [
            { inline_data: { mime_type: media_type || "image/jpeg", data: image } },
            { text: PROMPT }
          ] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0 }
        })
      }
    );
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || "AI error" });
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const t = parts.map(p => p.text || "").join("");
    const a = t.indexOf("["), b = t.lastIndexOf("]");
    const stops = a > -1 && b > a ? JSON.parse(t.slice(a, b + 1)) : [];
    return res.status(200).json({ stops });
  } catch (e) {
    return res.status(500).json({ error: "Could not read the image" });
  }
};
