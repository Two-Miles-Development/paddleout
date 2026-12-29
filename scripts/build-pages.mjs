// Makes one page per article, cocktail and puzzle, so each can be found on Google and shared on its own.
// Runs on Netlify before every deploy (see netlify.toml). Nothing to edit here: pages come from
// content.json and puzzles.json. The pages are made fresh each time and are not kept in the repo.
//   daily/N/   weekly/N/   cocktail/N/   puzzle/<id>/      (+ sitemap.xml)
import fs from 'node:fs';

const SITE = 'https://paddleout.life';
const read = f => fs.readFileSync(f, 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = s => String(s ?? '').replace(/\*\*/g, '').replace(/^(##|>) /gm, '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => { s = plain(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const paras = t => String(t || '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
const shown = r => !/^(no|n|false|0|draft|非公開|下書き|×)$/i.test(String(r.publish || '').trim());
const p = x => '<p>' + esc(x).replace(/\n/g, '<br>') + '</p>';

const data = JSON.parse(read('content.json'));
const index = read('index.html');
const puzzleHtml = read('puzzle.html');
const urls = [SITE + '/', SITE + '/puzzle.html'];

function head(html, { title, desc, url, image, one }) {
  const set = (re, v) => { if (!re.test(html)) throw new Error('missing tag: ' + re); html = html.replace(re, v); };
  set(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`);
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  set(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/${image}">`);
  html = html.replace(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">');
  if (/<link rel="canonical"[^>]*>/.test(html)) html = html.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}">`);
  else html = html.replace('</title>', `</title>\n<link rel="canonical" href="${url}">`);
  // <base> keeps the site's relative links (img/, content.json, …) working from a sub-folder.
  return html.replace(/<meta charset="utf-8">/, `<meta charset="utf-8">\n<base href="/">\n<script>${one}</script>`);
}
function write(dir, html) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + '/index.html', html);
  urls.push(`${SITE}/${dir}/`);
}

// ---- articles: numbered like the page does (list order, or by date when every article has one)
for (const [kind, sec, cover] of [['daily', 'morning', 'img/morning.jpg'], ['weekly', 'weekly', 'img/weekly.jpg']]) {
  let list = (data.articles || []).filter(a => shown(a) && String(a.kind || '').toLowerCase() === kind);
  const dated = list.length && list.every(a => a.date && !isNaN(Date.parse(String(a.date).replace(/\//g, '-'))));
  if (dated) list = list.slice().sort((x, y) => Date.parse(x.date.replace(/\//g, '-')) - Date.parse(y.date.replace(/\//g, '-')));
  list.forEach((a, i) => {
    const n = i + 1, lab = a.label || (kind === 'daily' ? 'DAY ' : 'VOL. ') + n;
    const name = kind === 'daily' ? 'Morning Session' : 'Weekly Deep Dive';
    let html = head(index, {
      title: `${a.title} | ${name} ${kind === 'daily' ? 'Day' : 'Vol.'} ${n} | Paddleout`,
      desc: cut(a.body, 120), url: `${SITE}/${kind}/${n}/`, image: cover,
      one: `window.PO_ONE={kind:${JSON.stringify(kind)},n:${n}}`,
    });
    html = html.replace('<html lang="en">', '<html lang="en" class="one">')
      .replace(`<section id="${sec}">`, `<section id="${sec}" data-one>`)
      .replace(`<div id="m-${kind}"></div>`, `<div id="m-${kind}"><div class="row" lang="ja"><span class="n">${esc(lab)}</span><div><h3>${esc(a.title)}</h3>${paras(a.body).map(p).join('')}</div></div></div>`);
    write(`${kind}/${n}`, html);
  });
}

// ---- cocktails: newest at the top; the number is `no` (or counted from the bottom)
const C = (data.cocktails || []).filter(shown);
C.forEach((c, i) => {
  const n = c.no || C.length - i;
  let html = head(index, {
    title: `${c.name}${c.name_en ? ' / ' + c.name_en : ''} | Night Cap No. ${n} | Paddleout`,
    desc: cut((c.verse ? '「' + c.verse + '」 ' : '') + (c.concept || c.taste), 120), url: `${SITE}/cocktail/${n}/`, image: c.image || 'img/bar.jpg',
    one: `window.PO_ONE={kind:"cocktail",n:${n}}`,
  });
  html = html.replace('<html lang="en">', '<html lang="en" class="one">')
    .replace('<section class="bar" id="bar">', '<section class="bar" id="bar" data-one>')
    .replace('<div id="m-bar"></div>', `<div id="m-bar"><article class="ck"><div class="ck-img"><img src="${esc(c.image)}" alt="${esc(c.alt || c.name)}"></div><div><h3>${esc(c.name)}</h3><p class="ck-en">${esc(c.name_en || '')}</p>${p(c.taste)}${p(c.concept)}${c.verse ? p('「' + c.verse + '」 ' + (c.verse_ref || '')) : ''}${paras(c.meaning).map(p).join('')}</div></article></div>`);
  write(`cocktail/${n}`, html);
});

// ---- puzzles: puzzle.html opened on one puzzle, with its own picture for share previews
const P = (JSON.parse(read('puzzles.json')).puzzles || []).filter(x => String(x.publish || 'YES').toUpperCase() !== 'NO' && x.image);
P.forEach((z, i) => {
  if (!/^[\w-]+$/.test(z.id || '')) return;
  const html = head(puzzleHtml, {
    title: `${z.title || '聖書で間違い探し'} | 聖書で間違い探し 第${P.length - i}回 | Paddleout`,
    desc: cut(z.intro || z.scene || z.lead || '聖書の名場面の絵から「おかしいところ」を探そう。何秒で全部見つけられる？', 120),
    url: `${SITE}/puzzle/${z.id}/`, image: z.image, one: `window.PZ_ONE=${JSON.stringify(z.id)}`,
  });
  write(`puzzle/${z.id}`, html);
});

fs.writeFileSync('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map(u => `  <url>\n    <loc>${u}</loc>\n  </url>\n`).join('') + '</urlset>\n');
console.log(`build-pages: ${urls.length - 2} pages`);
