// Short tracked links used in cold emails: https://chronicle09.vercel.app/r/<token>
// Tells the backend about the click, then sends the reader to the real page.
// If the backend is slow or down, the reader still lands on the right page.

const API = process.env.BLOG_API_URL || "https://chronicle-blogs.duckdns.org";

// First letter of the token says which link it is.
const FALLBACK = {
  c: "https://chronicle09.vercel.app/blogs",
  p: "https://coupon-voucher-service-frontend.vercel.app",
  r: "https://drive.google.com/file/d/1582usCbWyhEN1K3Kqb7OpMykxDCl1uxw/view",
  l: "https://www.linkedin.com/in/anmehla09",
  g: "https://github.com/Ak-Sat09",
};
const TOKEN = /^[cprlg][A-Za-z0-9]{9}$/;

export default async function handler(req, res) {
  const token = String(req.query.token || "");
  if (!TOKEN.test(token)) {
    res.writeHead(302, { Location: "/blogs" });
    return res.end();
  }

  let target = FALLBACK[token[0]];
  try {
    const answer = await fetch(`${API}/api/links/${token}/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userAgent: req.headers["user-agent"] || "" }),
      signal: AbortSignal.timeout(3000),
    });
    if (answer.ok) {
      const body = await answer.json();
      if (typeof body.target === "string" && body.target.startsWith("https://")) target = body.target;
    }
  } catch {
    // backend slow or down: still redirect
  }

  res.setHeader("Cache-Control", "no-store");
  res.writeHead(302, { Location: target });
  res.end();
}
