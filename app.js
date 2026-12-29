{
const $ = id => document.getElementById(id);
const D = window.CATALOG;
if (!D) $('view').textContent = 'The course data (data/catalog.js) did not load. Reload the page to try again.';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "Işık Öztürk" and "isik ozturk" must match, whichever keyboard is used.
const fold = s => s.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();
const slug = s => fold(s).replace(/ /g, '-');

/* ---------- Data ---------- */

const SEASONS = ['Fall', 'Spring', 'Summer'];
const now = new Date();
const terms = D.terms.map(([code], i) => {
  const year = +code.slice(0, 4), s = +code.slice(4) - 1;       // year = start of the academic year
  const starts = [new Date(year, 8, 1), new Date(year + 1, 1, 1), new Date(year + 1, 5, 15)][s];
  return { i, year, s, label: `${SEASONS[s]} ${s ? year + 1 : year}`, upcoming: starts > now };
});
const FIRST = terms[0].year, LAST = terms[terms.length - 1].year, YEARS = LAST - FIRST + 1;
const yearName = y => `${y}–${String(y + 1).slice(2)}`;
const termAt = new Map(terms.map(t => [`${t.year}.${t.s}`, t]));
document.documentElement.style.setProperty('--n', YEARS);

const courses = D.courses.map(([code, titles]) => ({
  kind: 'course', name: code, slug: slug(code), subject: code.split(' ')[0], number: code.split(' ')[1], titles, log: []
}));
const people = D.people.map(name => ({ kind: 'person', name, slug: slug(name), log: [] }));
const together = new Map();                                      // who shared a course in a term
D.terms.forEach(([, entries], t) => entries.forEach(([c, title, ...who]) => {
  const key = `${t}.${c}`;
  together.set(key, (together.get(key) || []).concat(who.map(p => people[p])));
  who.forEach(p => {
    const entry = { term: terms[t], course: courses[c], person: people[p], title: courses[c].titles[title] };
    courses[c].log.push(entry);
    people[p].log.push(entry);
  });
}));

const used = new Set();
for (const x of [...courses, ...people]) {
  let s = x.slug, n = 2;
  while (used.has(x.kind + s)) s = `${x.slug}-${n++}`;
  used.add(x.kind + s);
  x.slug = s;
  x.termSet = new Set(x.log.map(e => e.term));
  x.last = x.log[x.log.length - 1];
  if (x.kind === 'course') x.title = x.last.title;
  x.words = ' ' + fold(x.kind === 'course' ? `${x.name} ${x.titles.join(' ')}` : x.name);
}
const byName = (a, b) => a.name.localeCompare(b.name, 'tr');
courses.sort((a, b) => a.subject.localeCompare(b.subject) || a.number.localeCompare(b.number));
people.sort(byName);

const KINDS = {
  course: { all: courses, path: 'course', list: 'courses', other: 'person', noun: 'course',
    label: 'Search courses by code or name', hint: 'CS 204 or Algorithms' },
  person: { all: people, path: 'instructor', list: 'instructors', other: 'course', noun: 'instructor',
    label: 'Search instructors by name', hint: 'First or last name' }
};
const SORTS = {
  name: ['Name', byName],
  terms: ['Most terms', (a, b) => b.termSet.size - a.termSet.size || byName(a, b)],
  recent: ['Most recent', (a, b) => b.last.term.i - a.last.term.i || byName(a, b)]
};

function find(kind, query) {
  const q = fold(query), all = KINDS[kind].all;
  if (!q) return all;
  const words = q.split(' ');
  const hit = lead => all.filter(x => words.every(w => x.words.includes(lead + w)));
  if (kind === 'course') {
    const code = q.replace(/ /g, '');
    const exact = all.filter(x => x.slug.replace('-', '').startsWith(code));
    const rest = hit(' ').filter(x => !exact.includes(x));
    if (exact.length || rest.length) return [...exact, ...rest];
  }
  const starts = hit(' ');
  return starts.length ? starts : hit('');
}

/* ---------- Routes: #/courses?q=  #/course/cs-204  #/course/cs-204/albert-levi ---------- */

const listUrl = (kind, params = {}) => {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
  return `#/${KINDS[kind].list}${p.size || String(p) ? '?' + p : ''}`;
};
const url = (x, picked) => `#/${KINDS[x.kind].path}/${x.slug}${picked ? '/' + picked.slug : ''}`;

function route() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const [head, one, two] = path.split('/');
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  for (const kind in KINDS) {
    const k = KINDS[kind];
    if (head === k.list) return { kind, params };
    if (head === k.path) {
      const x = k.all.find(v => v.slug === one);
      const picked = x && two ? KINDS[k.other].all.find(v => v.slug === two && v.log.some(e => e[kind] === x)) : null;
      return { kind, params: x ? {} : { q: (one || '').replace(/-/g, ' ') }, x, picked };
    }
  }
  return { kind: 'course', params };
}

/* ---------- Pieces ---------- */

const axis = tag => Array.from({ length: YEARS }, (_, i) => `<${tag}>${String(FIRST + i).slice(2)}</${tag}>`).join('');

const strip = x => `<svg viewBox="0 0 ${YEARS * 10} 33" preserveAspectRatio="none" aria-hidden="true"><path d="${
  [...x.termSet].map(t => `M${(t.year - FIRST) * 10 + 2.6} ${t.s * 11 + 1}h4.8v9h-4.8z`).join('')}"/></svg>`;

function results(kind, { q = '', subject, sort }) {
  let found = find(kind, q);
  if (kind === 'course' && subject) found = found.filter(x => x.subject === subject);
  if (kind === 'person' && SORTS[sort]) found = [...found].sort(SORTS[sort][1]);
  return found;
}

function listView(kind, params) {
  const k = KINDS[kind], q = params.q || '', found = results(kind, params);
  const matches = { [kind]: find(kind, q).length, [k.other]: find(k.other, q).length };

  const subjects = [...new Set(courses.map(c => c.subject))];
  const tools = kind === 'course'
    ? `<div class="chips" role="group" aria-label="Subject">${['', ...subjects].map(s =>
        `<button type="button" data-subject="${esc(s)}" aria-pressed="${(params.subject || '') === s}">${esc(s) || 'All'}</button>`).join('')}</div>`
    : `<label class="pick" for="sort">Sort by <select id="sort">${Object.entries(SORTS).map(([v, [name]]) =>
        `<option value="${v}"${v === params.sort ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;

  const rows = found.map(x => `<li><a class="row" href="${url(x)}"><span class="name"><b>${esc(x.name)}</b>${
    kind === 'course' ? `<span>${esc(x.title)}</span>` : ''}</span>${strip(x)}<span class="n">${
    kind === 'course' ? '' : `<span class="wide">${plural(new Set(x.log.map(e => e.course)).size, 'course')}, </span>`}${plural(x.termSet.size, 'term')}</span></a></li>`).join('');

  let body;
  if (found.length) {
    body = `<div class="axis" aria-hidden="true"><span>${kind === 'course' ? 'Course' : 'Instructor'}</span><div class="years">${axis('i')}</div><span></span></div><ul>${rows}</ul>`;
  } else if (params.subject && matches[kind]) {
    body = `<div class="none"><p>No ${esc(params.subject)} course matches “${esc(q)}”.</p><a class="btn" href="${esc(listUrl(kind, { q }))}">Search all subjects</a></div>`;
  } else {
    const n = q ? matches[k.other] : 0;
    body = `<div class="none"><p>No ${k.noun} matches “${esc(q)}”.${n ? '' : ' Check the spelling, or try just one word.'}</p>${n
      ? `<a class="btn" href="${esc(listUrl(k.other, { q }))}">See ${plural(n, 'matching ' + KINDS[k.other].noun)}</a>` : ''}</div>`;
  }
  return { matches, html: `<h1 class="sr">${k.label}</h1><div class="bar"><p><span role="status">${plural(found.length, k.noun)}</span>. Each mark is a term: fall on top, then spring, then summer.</p>${tools}</div>${body}` };
}

function punchCard(x, picked) {
  let cells = `<span></span>${axis('i')}`;
  SEASONS.forEach((season, s) => {
    cells += `<em>${season}</em>`;
    for (let y = FIRST; y <= LAST; y++) {
      const t = termAt.get(`${y}.${s}`), on = t && x.termSet.has(t);
      cells += on
        ? `<span class="cell hit" style="--c:${y - FIRST}" data-term="${t.i}" data-year="${y}" title="${t.label}"></span>`
        : `<span class="cell${t ? '' : ' void'}"></span>`;
    }
  });
  return `<div class="card" id="card" role="img" aria-label="Terms by year. The same terms are listed below."><div class="grid">${cells}</div></div>`;
}

// The other side of the archive: a course's instructors, or an instructor's courses.
function partners(x) {
  const key = KINDS[x.kind].other, map = new Map();
  x.log.forEach(e => map.set(e[key], [...(map.get(e[key]) || []), e]));
  return [...map].map(([who, log]) => ({ who, log, last: log[log.length - 1] }))
    .sort((a, b) => b.last.term.i - a.last.term.i || b.log.length - a.log.length || byName(a.who, b.who));
}

const TAG_LIMIT = 40, NAME_LIMIT = 8;
let order = 'new';
try { order = localStorage.getItem('order') || order; } catch {}

const range = log => `<small>${plural(log.length, 'term')}</small><small>${log[0].term.label}${
  log.length > 1 ? ` to ${log[log.length - 1].term.label}` : ''}</small>`;

function cell(x, picked, t, entries) {
  const s = t ? t.s : 0;
  const label = `<p>${t.label}${t.upcoming ? ' (upcoming)' : ''}</p>`;
  if (picked) {
    const e = entries[0], notes = [];
    if (e.title !== e.course.title) notes.push(`as ${esc(e.title)}`);
    const others = together.get(`${t.i}.${D.courses.findIndex(c => c[0] === e.course.name)}`).filter(p => p !== e.person);
    if (others.length) notes.push(others.length > 3 ? `with ${others.length} others` : `with ${others.map(p => esc(p.name)).join(', ')}`);
    return `<div class="term full f${s + 1}">${label}${notes.map(n => `<small>${n}</small>`).join('')}</div>`;
  }
  const item = e => x.kind === 'course'
    ? `<li><a href="${url(x, e.person)}">${esc(e.person.name)}</a></li>`
    : `<li><a href="${url(x, e.course)}">${esc(e.course.name)} <span>${esc(e.title)}</span></a></li>`;
  const sorted = x.kind === 'course' ? [...entries].sort((a, b) => byName(a.person, b.person)) : entries;
  const rest = sorted.slice(NAME_LIMIT);
  return `<div class="term full f${s + 1}">${label}<ul>${sorted.slice(0, NAME_LIMIT).map(item).join('')}</ul>${
    rest.length ? `<details><summary>${rest.length} more</summary><ul>${rest.map(item).join('')}</ul></details>` : ''}</div>`;
}

function yearLog(x, picked) {
  const log = picked ? x.log.filter(e => e[picked.kind] === picked) : x.log;
  const years = new Map();
  log.forEach(e => {
    if (!years.has(e.term.year)) years.set(e.term.year, new Map());
    const y = years.get(e.term.year);
    y.set(e.term, [...(y.get(e.term) || []), e]);
  });
  const list = [...years.keys()].sort((a, b) => order === 'new' ? b - a : a - b);
  return `<ol class="log${picked ? ' only' : ''}">${list.map((y, i) => {
    const skipped = i ? Math.abs(list[i - 1] - y) - 1 : 0;
    const gap = skipped ? `<li class="gap">Not listed for ${plural(skipped, 'year')}</li>` : '';
    return `${gap}<li data-year="${y}"><h3>${yearName(y)}</h3>${[...years.get(y)].map(([t, e]) => cell(x, picked, t, e)).join('')}</li>`;
  }).join('')}</ol>`;
}

function detailView(x, picked, allTags) {
  const isCourse = x.kind === 'course', list = partners(x);
  const chosen = picked && list.find(p => p.who === picked);
  const n = x.termSet.size, a = x.log[0].term.label, b = x.last.term.label;
  const count = plural(list.length, isCourse ? 'instructor' : 'course');
  const facts = [n === 1 ? `Listed once, in ${a}, with ${count}.` : `Listed in ${n} terms from ${a} to ${b}, with ${count}.`];
  if (isCourse) x.titles.filter(t => t !== x.title).forEach(t => {
    const old = x.log.filter(e => e.title === t);
    facts.push(`Listed as “${esc(t)}” ${old[0].term === old[old.length - 1].term ? `in ${old[0].term.label}` : `from ${old[0].term.label} to ${old[old.length - 1].term.label}`}.`);
  });

  let shown = allTags || list.length <= TAG_LIMIT + 5 ? list : list.slice(0, TAG_LIMIT);
  if (chosen && !shown.includes(chosen)) shown = [...shown, chosen];
  const tags = shown.map(p => `<li><a class="tag" href="${url(x, p.who)}" data-partner="${p.who.slug}"${p === chosen ? ' aria-current="true"' : ''}><b>${esc(p.who.name)}${
    isCourse ? '' : ` ${esc(p.last.title)}`}</b>${range(p.log)}</a></li>`).join('');

  const heading = !picked ? 'Year by year' : isCourse
    ? `${esc(picked.name)} taught ${esc(x.name)} in ${plural(chosen.log.length, 'term')}`
    : `${esc(x.name)} taught ${esc(picked.name)} in ${plural(chosen.log.length, 'term')}`;
  const upcoming = chosen && chosen.log.every(e => e.term.upcoming);
  const actions = picked ? `<a class="btn" href="${url(x)}" data-stay>Show all ${isCourse ? 'instructors' : 'courses'}</a>
    <a class="btn" href="${url(picked)}">Open ${esc(picked.name)}</a>` : '';

  return `<div class="top"><h1 tabindex="-1">${esc(x.name)}</h1>${isCourse ? `<p class="title">${esc(x.title)}</p>` : ''}
    ${facts.map(f => `<p class="facts">${f}</p>`).join('')}</div>
    ${punchCard(x, picked)}
    <section><h2>${isCourse ? 'Everyone who has taught it' : 'Courses taught'}</h2><ul class="tags">${tags}</ul>${
      shown.length < list.length ? `<button type="button" class="btn more" id="more">Show all ${list.length}</button>` : ''}</section>
    <section id="log"><div class="bar"><h2 tabindex="-1">${upcoming ? heading.replace(' taught ', ' is listed for ') : heading}</h2>
      <div class="chips">${actions}<select id="order" aria-label="Order"><option value="new">Newest first</option><option value="old"${order === 'old' ? ' selected' : ''}>Oldest first</option></select></div></div>
      ${yearLog(x, picked)}</section>`;
}

/* ---------- Rendering ---------- */

const view = $('view'), input = $('q');
let current = {}, scrolls = new Map(), here = '', viaBack = true, allTags = false;

function highlight(partner) {
  const card = $('card');
  if (!card) return;
  const { x } = current;
  const on = partner && new Set(x.log.filter(e => e[partner.kind] === partner).map(e => e.term.i));
  card.classList.toggle('dim', !!partner);
  card.querySelectorAll('.hit').forEach(c => c.classList.toggle('on', !!on && on.has(+c.dataset.term)));
}

function render() {
  const before = current, r = route(), k = KINDS[r.kind];
  const back = viaBack;
  viaBack = true;
  current = r;
  document.body.dataset.mode = r.kind;
  document.body.classList.toggle('detail', !!r.x);
  if (r.x !== before.x) allTags = false;

  let q = r.params.q || '', matches = { course: courses.length, person: people.length };
  if (r.x) view.innerHTML = detailView(r.x, r.picked, allTags);
  else {
    const out = listView(r.kind, r.params);
    matches = out.matches;
    view.innerHTML = out.html;
  }
  if (fold(input.value) !== fold(q) || document.activeElement !== input) input.value = q;
  input.placeholder = k.hint;
  document.querySelector('label[for=q]').textContent = k.label;
  for (const kind in KINDS) {
    const tab = $('tab-' + kind);
    tab.href = listUrl(kind, { q });
    tab.querySelector('span').textContent = matches[kind];
    kind === r.kind ? tab.setAttribute('aria-current', 'page') : tab.removeAttribute('aria-current');
  }
  document.title = r.x ? `${r.x.name}${r.picked ? ', ' + r.picked.name : ''} | Taught By` : 'Taught By';
  if (r.picked) highlight(r.picked);

  // Same page, different selection: keep the place and bring the term list into view.
  if (r.x && r.x === before.x) {
    document.querySelectorAll('.hit').forEach(c => c.style.setProperty('--c', -99));
    if (!back) {
      const log = $('log');
      if (r.picked && log.getBoundingClientRect().top > innerHeight * .6) {
        log.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
      }
      log.querySelector('h2').focus({ preventScroll: true });
      return;
    }
  }
  scrollTo(0, back ? scrolls.get(location.hash) || 0 : 0);
  if (r.x && !back) view.querySelector('h1').focus({ preventScroll: true });
}

history.scrollRestoration = 'manual';
addEventListener('scroll', () => { if (location.hash === here) scrolls.set(here, scrollY); }, { passive: true });
addEventListener('hashchange', () => { if (location.hash === '#view') return; here = location.hash; render(); });

function go(hash, replace) {
  clearTimeout(typing);
  viaBack = false;
  if (replace) { history.replaceState(null, '', hash); here = hash; render(); }
  else if (hash === location.hash) { viaBack = true; }
  else location.hash = hash;
}

const typed = () => ({ ...(current.x ? {} : current.params), q: input.value.trim() });
let typing;
input.addEventListener('input', () => {                          // wait for a pause: Safari limits history updates
  clearTimeout(typing);
  typing = setTimeout(() => go(listUrl(current.kind, typed()), !current.x), 90);
});
$('search').addEventListener('submit', e => {
  e.preventDefault();
  if (!input.value.trim()) return;
  const [first] = results(current.kind, typed());
  if (first) go(url(first));
});
addEventListener('keydown', e => {
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    e.preventDefault(); input.focus(); input.select();
  }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const rows = [...view.querySelectorAll('.row')], i = rows.indexOf(document.activeElement);
  if (i < 0 && (document.activeElement !== input || e.key === 'ArrowUp')) return;
  const next = e.key === 'ArrowDown' ? rows[i + 1] : i ? rows[i - 1] : input;
  if (next) { e.preventDefault(); next.focus(); }
});

document.addEventListener('click', e => {
  const skip = e.target.closest('.skip');
  if (skip) { e.preventDefault(); view.focus(); return; }
  const link = e.target.closest('a[href^="#/"]');
  if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); go(link.getAttribute('href')); return; }
  const subject = e.target.closest('[data-subject]');
  if (subject) {
    const s = subject.dataset.subject;
    go(listUrl('course', { ...current.params, subject: s }), true);
    view.querySelector(`[data-subject="${s}"]`).focus({ preventScroll: true });
    return;
  }
  const hole = e.target.closest('.hit');
  if (hole) {
    const row = view.querySelector(`.log [data-year="${hole.dataset.year}"]`);
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    row.classList.add('flash');
    setTimeout(() => row.classList.remove('flash'), 1400);
    return;
  }
  if (e.target.id === 'more') {
    allTags = true;
    const y = scrollY, from = view.querySelectorAll('.tag').length;
    view.innerHTML = detailView(current.x, current.picked, true);
    highlight(current.picked);
    scrollTo(0, y);
    view.querySelectorAll('.tag')[from]?.focus({ preventScroll: true });
  }
});
view.addEventListener('change', e => {
  if (e.target.id === 'order') {
    order = e.target.value;
    try { localStorage.setItem('order', order); } catch {}
    view.querySelector('.log').outerHTML = yearLog(current.x, current.picked);
  }
  if (e.target.id === 'sort') { go(listUrl('person', { ...current.params, sort: e.target.value === 'name' ? '' : e.target.value }), true); $('sort').focus(); }
});

// Hovering or tabbing over an instructor or course previews its terms on the card.
const peek = e => {
  const tag = e.target.closest && e.target.closest('.tag');
  if (!current.x) return;
  highlight(tag ? KINDS[KINDS[current.kind].other].all.find(v => v.slug === tag.dataset.partner) : current.picked);
};
view.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') peek(e); });
view.addEventListener('focusin', peek);

$('updated').textContent = `Data read on ${new Date(D.updated + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`;
here = location.hash;
viaBack = false;
render();
}
