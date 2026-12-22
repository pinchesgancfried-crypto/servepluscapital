// Serves the static site and emails contact form submissions from /api/deal.
const FROM = "website@servepluscapital.com";
const FALLBACK_TO = "info@servepluscapital.com";

const FIELDS = [
  ["Name", "name", 120],
  ["Company", "company", 160],
  ["Email", "email", 200],
  ["Phone", "phone", 40],
  ["Property type", "type", 60],
  ["Transaction type", "purpose", 60],
  ["Requested loan amount", "amount", 60],
  ["Property location", "location", 160],
  ["Deal summary", "details", 5000],
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/deal") return env.ASSETS.fetch(request);
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
    }
    return handleDeal(request, env, url);
  },
};

async function handleDeal(request, env, url) {
  const wantsJson = (request.headers.get("Accept") || "").includes("application/json");
  const reply = (status, message) => respond(wantsJson, status, message);

  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return reply(403, "This request could not be accepted.");
  if (Number(request.headers.get("Content-Length") || 0) > 50000) {
    return reply(413, "That message is too long. Please shorten it.");
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return reply(400, "The form could not be read. Please try again.");
  }

  // Hidden field that people never see. Bots fill it in.
  if (form.get("website")) return reply(200, "Thank you. Your request was sent.");

  const values = {};
  for (const [, key, max] of FIELDS) {
    const raw = form.get(key);
    let v = typeof raw === "string" ? raw.trim().slice(0, max) : "";
    if (key !== "details") v = v.replace(/[\r\n\t]+/g, " ");
    values[key] = v;
  }
  if (!values.name) return reply(400, "Please enter your name.");
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(values.email)) {
    return reply(400, "Please enter a valid email address.");
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const { success } = await env.FORM_LIMIT.limit({ key: ip });
  if (!success) return reply(429, "Too many requests. Please wait a minute and try again.");

  const text = FIELDS.filter(([, key]) => values[key])
    .map(([label, key]) => `${label}: ${values[key]}`)
    .join("\n");

  try {
    await env.EMAIL.send({
      from: { email: FROM, name: "ServePlus Capital website" },
      to: env.LEAD_TO || FALLBACK_TO,
      replyTo: values.email,
      subject: `Financing request from ${values.name}`,
      text: `${text}\n\nSent from the form on servepluscapital.com. Reply to this email to answer ${values.name}.`,
    });
  } catch (err) {
    console.error("deal form email failed", err.code, err.message);
    return reply(502, "Your request could not be sent.");
  }
  return reply(200, "Thank you. Your request was sent.");
}

function respond(wantsJson, status, message) {
  if (wantsJson) return Response.json({ ok: status === 200, message }, { status });
  // Visitors without JavaScript get a plain page.
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ServePlus Capital</title><body style="font:18px/1.6 system-ui;max-width:560px;margin:80px auto;padding:0 20px;color:#0B1F33"><p>${message}</p><p>You can also call (929) 813-2468 or write to info@servepluscapital.com.</p><p><a href="/">Back to the site</a></p>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
