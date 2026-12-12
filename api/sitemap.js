// Live sitemap for search engines: /sitemap.xml is rewritten here (see vercel.json).
// Reads every post from the backend on each request, so new posts appear without a redeploy.
const API = process.env.BLOG_API_URL || "https://chronicle-blogs.duckdns.org";

function day(value) {
  if (Array.isArray(value)) {
    const [y, m, d] = value;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  return typeof value === "string" && value.length >= 10 ? value.slice(0, 10) : null;
}

function escapeXml(text) {
  return String(text).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));
}

module.exports = async (req, res) => {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "chronicle09.vercel.app";
  const site = process.env.SITE_URL || `https://${host}`;

  let posts = [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`${API}/blogs`, { signal: controller.signal });
    clearTimeout(timer);
    if (response.ok) posts = await response.json();
  } catch {
    // backend unreachable: still answer with the main page, and try again soon
  }

  const urls = [`  <url><loc>${site}/blogs</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`];
  for (const post of Array.isArray(posts) ? posts : []) {
    if (!post || !post.id) continue;
    const modified = day(post.updatedAt) || day(post.createdAt);
    urls.push(
      `  <url><loc>${site}/blogs/${escapeXml(post.id)}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ""}<changefreq>weekly</changefreq></url>`
    );
  }

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", posts.length ? "public, s-maxage=3600, stale-while-revalidate=86400" : "public, s-maxage=300");
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
};
