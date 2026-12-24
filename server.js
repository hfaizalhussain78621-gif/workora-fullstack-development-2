// Profile Cards: turns a form into a shareable profile card.
// The server checks and tidies what people type, stores each profile, and builds every card page as HTML.
// Start it with "npm run dev", then open http://localhost:3000

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const { createStore } = require('./store');

const app = express();
const PORT = process.env.PORT || 3000;
const profiles = createStore(path.join(__dirname, 'data', 'profiles.json'), []);

const LIMITS = { name: 60, bio: 280, skills: 8, skill: 24 };
const COLORS = ['#4f46e5', '#0f766e', '#b45309', '#be185d', '#1d4ed8', '#6d28d9', '#047857', '#9f1239'];
const LINK_LABELS = { github: 'GitHub', linkedin: 'LinkedIn', website: 'Website' };

app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ------------------------------------------------------------------ text helpers (all done)

// Trim, turn control characters into spaces and squeeze runs of spaces: "  Ananya   Rao " -> "Ananya Rao".
function cleanText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

// "Ananya Rao" -> "AR", "Kiran" -> "K". [...word] keeps a letter such as an accented one or an emoji whole.
function initialsOf(name) {
  const words = name.split(' ').filter(Boolean);
  const first = [...words[0]][0] || '';
  const last = words.length > 1 ? [...words[words.length - 1]][0] : '';
  return (first + last).toUpperCase();
}

// "Ananya Rao" -> "ananya-rao-4f2a": safe in an address, with 4 random characters so two people
// with the same name never share a page.
function slugify(name) {
  const base = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'profile';
  return `${base}-${crypto.randomBytes(2).toString('hex')}`;
}

// The same name always gets the same colour.
function colorFor(name) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

// Make any text safe inside HTML: & < > " ' become entities, so typed tags show as text.
function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (ch) => entities[ch]);
}

// A web address we are happy to link to: http or https only (never javascript: or data:),
// and, when hosts is given, only on those sites. Returns the cleaned address, or null.
function webAddress(value, hosts) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (hosts && !hosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) return null;
    return url.href;
  } catch {
    return null;                     // not a full address at all, for example "github.com/me"
  }
}

// TODO 1: turn what people type into a tidy list of skills.
//   Accept a string ("Python, sql , Excel") or an array. Split a string on commas, cleanText()
//   each skill, drop empty ones, and keep only the first of any repeats, ignoring upper and lower case:
//   "Python, sql , Excel, python, ,SQL"  ->  ["Python", "sql", "Excel"]
//   Tip: a Set of skill.toLowerCase() values remembers what you have already kept.
function normalizeSkills(value) {
  return [];
}

// Check and tidy one form. Returns { errors } (field name -> message) or { profile }.
function readProfile(body = {}) {
  const errors = {};

  // The name is done, as an example: required, cleaned, with a length limit.
  const name = cleanText(body.name);
  if (name.length < 2) errors.name = 'Enter a name of at least 2 characters.';
  else if (name.length > LIMITS.name) errors.name = `Keep the name to ${LIMITS.name} characters or fewer.`;

  // TODO 2: check the other fields the same way, adding a message to errors for each problem.
  //   - bio: optional. cleanText() it; at most LIMITS.bio characters.
  //   - skills: normalizeSkills(body.skills); at most LIMITS.skills skills, each at most LIMITS.skill characters.
  //   - links: body.links may hold github, linkedin and website, all optional. When one is filled in,
  //     webAddress() must accept it: github only on ['github.com'], linkedin only on ['linkedin.com'].
  //     Use the field's own name as the key in errors (errors.github = '...').
  const bio = '';
  const skills = [];
  const links = {};

  if (Object.keys(errors).length > 0) return { errors };
  return { profile: { name, bio, skills, links } };
}

// ------------------------------------------------------------------ HTML pages

// The frame around every page the server builds (done).
function pageShell(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body class="card-page">
  <main>
    ${body}
    <p class="back"><a href="/">Make your own card</a></p>
  </main>
</body>
</html>`;
}

// TODO 4: build the card page for one profile. Every value that came from a person goes through
// escapeHtml(), including link addresses. The finished card looks like this:
//   <article class="card" style="--card-color: (p.color)">
//     <div class="card-band"></div>
//     <div class="avatar" aria-hidden="true">(initials)</div>
//     <h1 class="card-name">(name)</h1>
//     <p class="card-bio">(bio)</p>                      only when there is a bio
//     <ul class="chips"><li>(skill)</li>...</ul>        only when there are skills
//     <div class="card-links"><a class="card-link" href="(url)" target="_blank"
//        rel="noopener noreferrer">GitHub</a>...</div>  only when there are links (use LINK_LABELS)
//   </article>
// Then return pageShell(`${p.name}: profile card`, cardHtml).
function renderCardPage(p) {
  return pageShell('Card coming soon', '<p>TODO 4: build the card here (see server.js).</p>');
}

// ------------------------------------------------------------------ routes

// The newest cards, for the "Recently made" list on the home page (done).
app.get('/api/profiles', (req, res) => {
  const list = profiles.all()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12)
    .map((p) => ({ ...p, url: `/p/${p.slug}` }));
  res.json(list);
});

// Make a card. The page sends { name, bio, skills, links: { github, linkedin, website } }.
app.post('/api/profiles', (req, res) => {
  // TODO 3: save a new profile.
  //   a. const { errors, profile } = readProfile(req.body). When there are errors, answer 400 with
  //      { error: 'Please fix the marked fields.', fields: errors } so the page can mark each field.
  //   b. Otherwise add id (crypto.randomUUID()), slug (slugify), initials (initialsOf), color (colorFor)
  //      and createdAt to the profile, save it, and answer 201 with the profile plus url: `/p/${slug}`.
  res.status(501).json({ error: 'Not built yet: see TODO 3 in server.js' });
});

// One card as a full HTML page, built on the server: /p/ananya-rao-4f2a (done; it calls renderCardPage).
app.get('/p/:slug', (req, res) => {
  const profile = profiles.all().find((p) => p.slug === req.params.slug);
  if (!profile) {
    return res.status(404).send(pageShell('Card not found', '<h1>Card not found</h1><p>There is no card at this address.</p>'));
  }
  res.send(renderCardPage(profile));
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'There is no API route at this address.' });
});

app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : err.message });
});

app.listen(PORT, () => {
  console.log(`Profile Cards is running at http://localhost:${PORT}`);
});
