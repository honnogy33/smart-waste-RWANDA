const router = require("express").Router();
const { timingSafeEqual } = require("node:crypto");

router.post("/", async (req, res) => {
  const configuredSecret = process.env.SMART_WASTE_USSD_GATEWAY_SECRET || "";
  const providedSecret = String(req.get("x-ussd-gateway-secret") || "");
  const expected = Buffer.from(configuredSecret);
  const provided = Buffer.from(providedSecret);
  if (!configuredSecret) return res.status(503).type("text/plain").send("END USSD gateway is not configured.");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return res.status(401).type("text/plain").send("END Unauthorized USSD gateway.");
  }

  try {
    const apiUrl = process.env.SMART_WASTE_LOCAL_API_URL || "http://127.0.0.1:5001/api/ussd/gateway";
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-ussd-gateway-secret": configuredSecret,
      },
      body: JSON.stringify({
        sessionId: req.body.sessionId,
        phoneNumber: req.body.phoneNumber,
        text: req.body.text || "",
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.status(response.status).type("text/plain").send(await response.text());
  } catch {
    return res.status(503).type("text/plain").send("END Waste service is temporarily unavailable.");
  }
});

module.exports = router;
