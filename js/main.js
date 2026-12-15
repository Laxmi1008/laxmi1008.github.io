/* ================================================================
   Shewalem's website — shared script
   You normally don't need to edit this file.
   To add a blog post, see the guide "HOW TO - My Website.md".
   ================================================================ */

// ---------- Mobile menu ----------
const toggle = document.querySelector('.nav-toggle');
const links = document.querySelector('.nav-links');
if (toggle && links) {
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
}

// ---------- Footer year ----------
document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

// ---------- Contact form ----------
// Opens the visitor's own email app with their message already written.
// No outside service is used.
const CONTACT_EMAIL = 'Laxami108kali@outlook.com';

const form = document.querySelector('#contact-form');
if (form) {
  const status = document.querySelector('.form-status');

  const check = field => {
    const wrap = field.closest('.field');
    let ok = field.value.trim() !== '';
    if (ok && field.type === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim());
    wrap.classList.toggle('invalid', !ok);
    return ok;
  };

  form.querySelectorAll('[required]').forEach(f => f.addEventListener('blur', () => check(f)));

  form.addEventListener('submit', e => {
    e.preventDefault();
    const fields = [...form.querySelectorAll('[required]')];
    const allOk = fields.map(check).every(Boolean);
    if (!allOk) { form.querySelector('.invalid input, .invalid textarea')?.focus(); return; }

    const data = Object.fromEntries(new FormData(form));
    const subject = encodeURIComponent(`${data.topic}: message from ${data.name.trim()}`);
    const body = encodeURIComponent(`Hi Shewalem,\n\n${data.message.trim()}\n\nFrom,\n${data.name.trim()}\n${data.email.trim()}`);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;

    status.innerHTML = `Thanks, ${escapeHtml(data.name.trim())}! Your email app should open with your message ready. Just press <strong>Send</strong> there.<br>
      Nothing opened? Email me at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`;
    status.classList.add('show');
  });
}

/* ================================================================
   BLOG
   Posts are plain text files in the /posts folder.
   /posts/list.txt says which posts exist (newest first).
   ================================================================ */

// Which folder the site root is, relative to this page.
const ROOT = document.body.dataset.root || '';
// Drafts are shown only when you preview on your own computer.
const IS_PREVIEW = ['localhost', '127.0.0.1'].includes(location.hostname);

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function safeUrl(url) {
  url = url.trim();
  if (/^(https?:|mailto:)/i.test(url) || !/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
  return '#';
}

// Turn "2026-12-12" into "Dec 12, 2026"
function niceDate(iso) {
  const [y, m, d] = (iso || '').split('-').map(Number);
  if (!y || !m || !d) return iso || '';
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Read the information lines at the top of a post (before the --- line)
function parsePost(slug, text) {
  text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const meta = { slug, title: slug, date: '', topics: [], summary: '', draft: false };
  let body = text;
  const split = text.match(/^([\s\S]*?)\n-{3,}\s*\n([\s\S]*)$/);
  if (split) {
    body = split[2];
    split[1].split('\n').forEach(line => {
      const m = line.match(/^\s*([A-Za-z]+)\s*:\s*(.*)$/);
      if (!m) return;
      const key = m[1].toLowerCase(), val = m[2].trim();
      if (key === 'title') meta.title = val;
      else if (key === 'date') meta.date = val;
      else if (key === 'summary') meta.summary = val;
      else if (key === 'topics' || key === 'tags') meta.topics = val.split(',').map(t => t.trim()).filter(Boolean);
      else if (key === 'draft') meta.draft = /^(yes|true|y)$/i.test(val);
    });
  }
  const words = body.split(/\s+/).filter(Boolean).length;
  meta.minutes = Math.max(1, Math.round(words / 200));
  meta.body = body;
  return meta;
}

async function loadPosts() {
  const res = await fetch(`${ROOT}posts/list.txt`, { cache: 'no-cache' });
  if (!res.ok) throw new Error('list.txt not found');
  const slugs = (await res.text()).split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'))
    .map(l => l.replace(/\.(md|txt)$/i, ''));
  const posts = await Promise.all(slugs.map(async slug => {
    const r = await fetch(`${ROOT}posts/${slug}.md`, { cache: 'no-cache' });
    if (!r.ok) { console.warn(`Post file missing: posts/${slug}.md`); return null; }
    return parsePost(slug, await r.text());
  }));
  return posts.filter(p => p && (IS_PREVIEW || !p.draft));
}

// ---- Tiny Markdown reader (headings, lists, bold, links, images, code, tips) ----
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = escapeHtml(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
    src = safeUrl(src.replace(/&amp;/g, '&'));
    if (!/^(https?:|\/)/i.test(src)) src = ROOT + 'posts/' + src;
    return `<img src="${escapeHtml(src)}" alt="${alt}" loading="lazy">`;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) => {
    href = safeUrl(href.replace(/&amp;/g, '&'));
    const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : '';
    return `<a href="${escapeHtml(href)}"${ext}>${txt}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  s = s.replace(/(^|\W)_([^_\s][^_]*)_(?=\W|$)/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHtml(codes[i])}</code>`);
  return s;
}

function markdown(md) {
  const lines = md.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {                                   // code block
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (/^#{1,3}\s/.test(line)) {                       // headings
      const level = Math.min(line.match(/^#+/)[0].length + 1, 4); // # becomes h2 (page title is h1)
      out.push(`<h${level}>${inline(line.replace(/^#+\s*/, ''))}</h${level}>`);
      i++;
    } else if (/^\s*[-*]\s+/.test(line)) {                     // bullet list
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
      out.push(`<ul>${items.map(t => `<li>${inline(t)}</li>`).join('')}</ul>`);
    } else if (/^\s*\d+[.)]\s+/.test(line)) {                  // numbered list
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      out.push(`<ol>${items.map(t => `<li>${inline(t)}</li>`).join('')}</ol>`);
    } else if (/^>\s?/.test(line)) {                           // tip box
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<div class="callout">${inline(quote.join(' '))}</div>`);
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {           // divider
      out.push('<hr>');
      i++;
    } else if (line.trim() === '') {
      i++;
    } else {                                                   // paragraph
      const para = [];
      while (i < lines.length && lines[i].trim() !== '' && !/^(```|#{1,3}\s|\s*[-*]\s+|\s*\d+[.)]\s+|>)/.test(lines[i])) para.push(lines[i++]);
      out.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}

const tagHtml = topics => topics.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('');
const draftTag = p => p.draft ? '<span class="tag tag-draft">Draft (only you see this)</span>' : '';
const postUrl = slug => `${ROOT}post.html?p=${encodeURIComponent(slug)}`;
const topicKey = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function showLoadError(el) {
  el.innerHTML = `<p class="empty-note">Posts can't load when the page is opened straight from a folder.
    To preview, double-click <strong>Preview website</strong> in the website-tools folder.</p>`;
}

// ---- Blog list page ----
const postList = document.querySelector('#post-list');
if (postList) {
  loadPosts().then(posts => {
    if (!posts.length) {
      postList.innerHTML = '<p class="empty-note">My first post is coming soon. Check back shortly!</p>';
      return;
    }
    postList.innerHTML = posts.map(p => `
      <a class="post-item" href="${postUrl(p.slug)}" data-topics="${p.topics.map(topicKey).join(' ')}">
        <time datetime="${escapeHtml(p.date)}">${niceDate(p.date)}</time>
        <div>
          <h3>${escapeHtml(p.title)}</h3>
          ${p.summary ? `<p>${escapeHtml(p.summary)}</p>` : ''}
          <div class="tags">${draftTag(p)}${tagHtml(p.topics)}</div>
        </div>
      </a>`).join('');

    // Topic filter buttons, made from the posts' topics
    const bar = document.querySelector('.filter-bar');
    const topics = [...new Set(posts.flatMap(p => p.topics))];
    if (bar && topics.length > 1) {
      bar.innerHTML = '<button class="active" data-filter="all">All</button>' +
        topics.map(t => `<button data-filter="${topicKey(t)}">${escapeHtml(t)}</button>`).join('');
      bar.hidden = false;
      bar.addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        bar.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
        postList.querySelectorAll('.post-item').forEach(item => {
          item.hidden = btn.dataset.filter !== 'all' && !item.dataset.topics.split(' ').includes(btn.dataset.filter);
        });
      });
    }
  }).catch(() => showLoadError(postList));
}

// ---- Home page: latest 3 posts ----
const latest = document.querySelector('#latest-posts');
if (latest) {
  loadPosts().then(posts => {
    if (!posts.length) return; // keeps the "coming soon" box until you publish a post
    latest.innerHTML = '<div class="mini-list">' + posts.slice(0, 3).map(p => `
      <a href="${postUrl(p.slug)}">
        <div class="tags">${draftTag(p)}<span class="tag red">${niceDate(p.date)}</span>${p.topics[0] ? tagHtml([p.topics[0]]) : ''}</div>
        <h3>${escapeHtml(p.title)}</h3>
        ${p.summary ? `<p>${escapeHtml(p.summary)}</p>` : ''}
      </a>`).join('') + '</div><div class="actions"><a class="btn" href="blog.html">All posts</a></div>';
  }).catch(() => {});
}

// ---- Single post page ----
const article = document.querySelector('#post');
if (article) {
  const slug = new URLSearchParams(location.search).get('p') || '';
  const notFound = () => {
    article.innerHTML = `<header><a class="back-link label" href="${ROOT}blog.html">&larr; The Notebook</a>
      <h1>Post not found<span class="dot">.</span></h1></header><p>Sorry, I couldn't find that post. <a href="${ROOT}blog.html">See all posts</a>.</p>`;
  };
  if (!/^[a-z0-9][a-z0-9-_]*$/i.test(slug)) notFound();
  else {
    fetch(`${ROOT}posts/${slug}.md`, { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error('missing'); return r.text(); })
      .then(text => {
        const p = parsePost(slug, text);
        if (p.draft && !IS_PREVIEW) return notFound();
        document.title = `${p.title} | Shewalem Hailemicheal`;
        if (p.summary) document.querySelector('meta[name="description"]')?.setAttribute('content', p.summary);
        article.innerHTML = `
          <header>
            <a class="back-link label" href="${ROOT}blog.html">&larr; The Notebook</a>
            ${p.draft ? '<div class="draft-banner">This is a <strong>draft</strong>. Only you can see it while previewing. Change <code>Draft: yes</code> to <code>Draft: no</code> to show it on your site.</div>' : ''}
            <h1>${escapeHtml(p.title)}</h1>
            <p class="meta">${p.date ? `<time datetime="${escapeHtml(p.date)}">${niceDate(p.date)}</time> &middot; ` : ''}${p.minutes} min read${p.topics.length ? ' &middot; ' + p.topics.map(escapeHtml).join(', ') : ''}</p>
          </header>
          ${markdown(p.body)}
          <div class="post-end">
            <p>Thanks for reading! Questions or ideas? <a href="${ROOT}contact.html">Send me a message</a>.</p>
            <a class="label back-link" href="${ROOT}blog.html">&larr; Back to all posts</a>
          </div>`;
      })
      .catch(() => (location.protocol === 'file:' ? showLoadError(article) : notFound()));
  }
}
