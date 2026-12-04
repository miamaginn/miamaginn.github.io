/* Search-engine and AI-answer files, generated from the SITE object in index.html.
   Run after editing content:  node tools/seo.js
   It refreshes, in place:
     - the JSON-LD structured data in <head> (Person, WebSite, ProfilePage, projects, essays)
     - a static, crawlable copy of the plain page inside <main id="all"> (the script replaces it when it runs)
     - llms.txt (a plain summary for AI assistants), sitemap.xml and robots.txt */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const URL = "https://miamaginn.github.io/";
const file = path.join(ROOT, "index.html");
let html = fs.readFileSync(file, "utf8");

/* pull the SITE object literal out of the page and evaluate it (it only holds plain data) */
const start = html.indexOf("const SITE = {");
const end = html.indexOf("\n};", start);
if (start < 0 || end < 0) throw new Error("Couldn't find the SITE object in index.html");
const SITE = new Function("return " + html.slice(start + "const SITE = ".length, end + 2))();

const name = SITE.fullName || SITE.name;
const strip = t => String(t).replace(/<[^>]+>/g, "");
const esc = t => strip(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = u => /^https?:/.test(u) ? u : URL + u.replace(/^\//, "");
const sameAs = [...new Set(SITE.socials.map(s => s.url).filter(u => /^https?:/.test(u)))];

/* ---------- JSON-LD ---------- */
const person = {"@type": "Person", "@id": URL + "#person", name, url: URL, description: strip(SITE.tagline),
  ...(SITE.photo ? {image: abs(SITE.photo)} : {}),
  knowsAbout: ["Vibe coding", "Web development", "Web apps", "Economics", "Technology", "Culture"], sameAs};
const graph = [
  person,
  {"@type": "WebSite", "@id": URL + "#website", url: URL, name: "The Scenic Route", description: `${name}'s portfolio of vibe-coded websites, web apps and writing.`, author: {"@id": URL + "#person"}, inLanguage: "en"},
  {"@type": "ProfilePage", "@id": URL + "#profile", url: URL, name: `${name} · Portfolio`, mainEntity: {"@id": URL + "#person"}, about: {"@id": URL + "#person"}},
  {"@type": "ItemList", "@id": URL + "#projects", name: `Projects by ${name}`, itemListElement: SITE.projects.map((p, i) => ({
    "@type": "ListItem", position: i + 1, item: Object.assign(
      {"@type": /app/i.test(p.type) ? "WebApplication" : "WebSite", name: p.name, description: strip(p.blurb), creator: {"@id": URL + "#person"}},
      /app/i.test(p.type) ? {applicationCategory: "LifestyleApplication", operatingSystem: "Web"} : {},
      p.url ? {url: p.url} : {},
      (p.tools || []).length ? {keywords: p.tools.join(", ")} : {},
      p.shots && p.shots[0] ? {image: abs(p.shots[0].src)} : {})
  }))},
  ...SITE.essays.map(e => ({"@type": "BlogPosting", headline: strip(e.title), url: e.url, author: {"@id": URL + "#person"},
    isPartOf: {"@type": "Blog", name: SITE.substack.name, url: SITE.substack.url}}))
];
const jsonld = `<script type="application/ld+json">${JSON.stringify({"@context": "https://schema.org", "@graph": graph})}</script>`;

/* ---------- static copy of the plain page ---------- */
const staticHtml = `<div class="seoStatic">
<h1>Hi, I'm ${esc(name)}.</h1>
<p>${esc(SITE.tagline)}</p>
${SITE.bio.map(t => `<p>${esc(t)}</p>`).join("\n")}
<h2>Projects</h2>
${SITE.projects.map(p => `<article><h3>${esc(p.name)}</h3><p>${esc(p.type)}. ${esc(p.blurb)}</p>${(p.tools || []).length ? `<p>Built with: ${esc(p.tools.join(", "))}</p>` : ""}${p.url ? `<p><a href="${p.url}">Visit ${esc(p.name)}</a></p>` : ""}${p.guide ? `<p><a href="${p.guide}">Substack guide to ${esc(p.name)}</a></p>` : ""}</article>`).join("\n")}
<h2>Substack essays</h2>
<ul>${SITE.essays.map(e => `<li><a href="${e.url}">${esc(e.title)}</a></li>`).join("")}</ul>
<p><a href="${SITE.substack.url}">More on ${esc(SITE.substack.name)}</a></p>
<h2>Elsewhere</h2>
<ul>${SITE.socials.map(s => `<li><a href="${s.url}">${esc(s.name)}</a></li>`).join("")}</ul>
</div>`;

const put = (tag, content) => {
  const re = new RegExp(`<!-- ${tag} -->[\\s\\S]*?<!-- /${tag} -->`);
  if (!re.test(html)) throw new Error(`Marker ${tag} not found in index.html`);
  html = html.replace(re, () => `<!-- ${tag} -->${content}<!-- /${tag} -->`);
};
put("SEO:JSONLD", jsonld);
put("SEO:STATIC", staticHtml);
fs.writeFileSync(file, html);

/* ---------- llms.txt, sitemap.xml, robots.txt ---------- */
const llms = `# ${name} · The Scenic Route

> ${strip(SITE.tagline)}

${SITE.bio.map(strip).join("\n\n")}

Site: ${URL} (opens on a plain page; "Take The Scenic Route" opens an interactive 3D walk through the same content).

## Projects

${SITE.projects.map(p => `- **${p.name}** (${p.type})${p.url ? `: ${p.url}` : " (personal project, not public)"}\n  ${strip(p.blurb)}${(p.tools || []).length ? `\n  Built with: ${p.tools.join(", ")}` : ""}${p.guide ? `\n  Guide to building your own (Substack): ${p.guide}` : ""}`).join("\n")}

## Writing (${SITE.substack.name} on Substack)

${SITE.essays.map(e => `- [${strip(e.title)}](${e.url})`).join("\n")}
- All writing: ${SITE.substack.url}

## Elsewhere

${SITE.socials.map(s => `- ${s.name}: ${s.url}`).join("\n")}
- Contact: use the Contact Me form on ${URL}
`;
fs.writeFileSync(path.join(ROOT, "llms.txt"), llms);

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${URL}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
  <url><loc>${URL}llms.txt</loc><lastmod>${today}</lastmod></url>
</urlset>
`);
fs.writeFileSync(path.join(ROOT, "robots.txt"), `User-agent: *
Allow: /

Sitemap: ${URL}sitemap.xml
`);
console.log(`SEO files refreshed for ${name}: JSON-LD (${graph.length} items), static page copy, llms.txt, sitemap.xml, robots.txt`);
