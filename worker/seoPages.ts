/**
 * The landing pages that search engines read: nine topics in English and a home page in five languages.
 *
 * `index.ts` asks `seoResponse` for each request. A page is plain HTML with one style sheet inside it. It runs no script, so it
 * shows its text at once. The address of a page is fixed, and only its links carry parameters to the model.
 * `scripts/test-seo-routes.mjs` checks every page, and compares the headers below with `public/_headers`.
 */
import { LANGUAGE_PAGES, PAGE_WORDS } from './seoLanguages';
import { TOPIC_PAGES, type PageLang, type PageLink, type PageSection, type SeoPage } from './seoTopics';

/** The one address of the site for search engines, also when a page is served on another host. */
const SITE = 'https://mikdash.app';
const IMAGE = { url: `${SITE}/og-preview.jpg`, path: '/og-preview.jpg', width: 1200, height: 630 } as const;
const LANGS: readonly PageLang[] = ['en', 'he', 'yi', 'fr', 'ru', 'es'];
const homePath = (lang: PageLang): string => (lang === 'en' ? '/' : `/${lang}`);

export const SEO_PAGES: readonly SeoPage[] = [...TOPIC_PAGES, ...LANGUAGE_PAGES];
const PAGE_BY_PATH: ReadonlyMap<string, SeoPage> = new Map(SEO_PAGES.map((page) => [page.path, page]));

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob: data:; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Strict-Transport-Security': 'max-age=31536000',
};

/** Answers the address of a landing page, with or without a slash at its end. Returns null for every other address. */
export function seoResponse(request: Request, url: URL): Response | null {
  const exact = PAGE_BY_PATH.get(url.pathname);
  const page = exact ?? (url.pathname.endsWith('/') ? PAGE_BY_PATH.get(url.pathname.slice(0, -1)) : undefined);
  if (!page) return null;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { ...SECURITY_HEADERS, Allow: 'GET, HEAD' } });
  }
  if (!exact) {
    // The path comes from the list above, so the redirect cannot leave this host.
    return new Response(null, {
      status: 301,
      headers: { ...SECURITY_HEADERS, Location: `${page.path}${url.search}`, 'Cache-Control': 'public, max-age=3600' },
    });
  }
  return new Response(request.method === 'HEAD' ? null : renderPage(page), {
    status: 200,
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (text: string): string => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!);
/** `<` cannot stay as it is: `</script>` inside a string would end the element. */
const jsonLd = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c');

/** The pages that say the same thing in another language. A topic page has no translation, so it names only itself. */
function alternates(page: SeoPage): readonly (readonly [hreflang: string, path: string])[] {
  if (TOPIC_PAGES.includes(page)) return [['en', page.path], ['x-default', page.path]];
  return [...LANGS.map((lang) => [lang, homePath(lang)] as const), ['x-default', '/']];
}

function structuredData(page: SeoPage): unknown {
  const words = PAGE_WORDS[page.lang];
  const url = `${SITE}${page.path}`;
  const about = page.about.map((name) => ({ '@type': 'Thing', name }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage', '@id': `${url}#page`, url, name: page.title, description: page.description, inLanguage: page.lang, about,
        isPartOf: { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: words.site },
        primaryImageOfPage: { '@type': 'ImageObject', url: IMAGE.url, width: IMAGE.width, height: IMAGE.height, caption: words.imageCaption },
        breadcrumb: { '@id': `${url}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: words.site, item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: page.name, item: url },
        ],
      },
      {
        '@type': 'LearningResource', '@id': `${url}#lesson`, url, name: page.heading, description: page.lede, inLanguage: page.lang, about,
        image: IMAGE.url, isAccessibleForFree: true, license: `${SITE}/LICENSE`, mainEntityOfPage: { '@id': `${url}#page` },
      },
      {
        '@type': 'FAQPage', '@id': `${url}#questions`, inLanguage: page.lang, isPartOf: { '@id': `${url}#page` },
        mainEntity: page.questions.map(({ question, answer }) => ({
          '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      },
    ],
  };
}

const linkList = (links: readonly PageLink[]): string => `<ul class="links${links.some(({ note }) => note) ? '' : ' short'}">${links.map(({ href, label, note }) =>
  `<li><a href="${esc(href)}"><span class="label">${esc(label)}</span>${note ? `<span class="note">${esc(note)}</span>` : ''}</a></li>`).join('')}</ul>`;

function sectionBody(section: PageSection): string {
  switch (section.kind) {
    case 'text':
      return section.paragraphs.map((text) => `<p>${esc(text)}</p>`).join('');
    case 'facts':
      return `<dl>${section.facts.map(({ label, value, source }) =>
        `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd><dd class="note">${esc(source)}</dd></div>`).join('')}</dl>`;
    case 'list':
      return `${section.intro ? `<p>${esc(section.intro)}</p>` : ''}<ul class="points">${section.items.map((text) => `<li>${esc(text)}</li>`).join('')}</ul>`;
    case 'links':
      return linkList(section.links);
  }
}

const block = (id: string, heading: string, body: string): string =>
  `<section aria-labelledby="${id}"><h2 id="${id}">${esc(heading)}</h2><div>${body}</div></section>`;

/** Fonts by script. `landingFonts()` in `vite.config.ts` copies these files to `dist/fonts/`. The ranges are those of `src/styles/base.css`. */
const FONTS = {
  latin: { family: 'Cormorant Garamond', file: 'cormorant-garamond-latin', range: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2212' },
  cyrillic: { family: 'Cormorant Garamond', file: 'cormorant-garamond-cyrillic', range: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' },
  hebrew: { family: 'Frank Ruhl Libre', file: 'frank-ruhl-libre-hebrew', range: 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F' },
  hebrewLatin: { family: 'Frank Ruhl Libre', file: 'frank-ruhl-libre-latin', range: 'U+0000-00FF,U+2000-200B,U+2011-206F,U+2212' },
} as const;
type FontName = keyof typeof FONTS;
/** The first font of each list draws the heading, so the browser loads it before it reads the styles. */
const PAGE_FONTS: Readonly<Record<PageLang, readonly FontName[]>> = {
  en: ['latin'], fr: ['latin'], es: ['latin'], ru: ['cyrillic', 'latin'], he: ['hebrew', 'hebrewLatin'], yi: ['hebrew', 'hebrewLatin'],
};
const fontFaces = (names: readonly FontName[]): string => names.map((name) => {
  const { family, file, range } = FONTS[name];
  return `@font-face{font-family:'${family}';font-weight:300 700;font-display:swap;src:url('/fonts/${file}.woff2') format('woff2');unicode-range:${range}}`;
}).join('');

const STYLES = `
:root{color-scheme:dark;--ground:#0b0a0d;--raised:#17151a;--ink:#f3ead6;--quiet:#c6bba3;--line:#37322b;--gold:#cfb26a}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{background:var(--ground);color:var(--ink);font:500 1.25rem/1.55 'Cormorant Garamond',Georgia,'Times New Roman',serif;font-variant-numeric:lining-nums;overflow-wrap:break-word}
[dir=rtl] body{font:400 1.125rem/1.7 'Frank Ruhl Libre',David,'Times New Roman',serif}
.page{max-width:65.5rem;margin-inline:auto;padding-inline:max(1.25rem,env(safe-area-inset-left),env(safe-area-inset-right))}
h1,h2,h3{font-weight:600;line-height:1.2;text-wrap:balance}
h1{font-size:clamp(2.25rem,1.7rem + 2.4vw,3.25rem);font-weight:500;line-height:1.1}
h2{font-size:1.625rem}
h3{font-size:1.25rem}
[dir=rtl] :is(h1,h2,h3){font-weight:500}
[dir=rtl] h1{line-height:1.2}
ul{list-style:none}
a{color:inherit;text-decoration:none}
a:focus-visible,main:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.note{color:var(--quiet);font-size:1.0625rem;line-height:1.45}
[dir=rtl] .note{font-size:1rem}
.skip{position:absolute;inset-inline-start:1rem;top:.5rem;z-index:1;display:flex;align-items:center;min-height:2.75rem;padding-inline:1rem;background:var(--ink);color:var(--ground)}
.skip:not(:focus){clip-path:inset(50%);width:1px;height:1px;min-height:0;padding:0;overflow:hidden}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 2rem;padding-block:.75rem;border-bottom:1px solid var(--line)}
header ul,.legal{display:flex;flex-wrap:wrap;column-gap:1.25rem}
header a,.legal a{display:inline-flex;align-items:center;min-width:2.75rem;min-height:2.75rem}
.site{font-size:1.25rem;font-weight:600}
header li a,.legal a{color:var(--quiet);font-size:1rem}
header a[aria-current]{color:var(--gold)}
.hero{display:grid;gap:2rem;padding-block:2.5rem 3rem}
.hero p{margin-top:1rem}
.open{display:inline-flex;align-items:center;justify-content:center;min-height:3.25rem;margin-top:1.75rem;padding:.5rem 1.75rem;border:1px solid var(--gold);border-radius:2px;background:var(--gold);color:var(--ground);font-weight:700}
[dir=rtl] .open{font-weight:600}
.hero .note{margin-top:.75rem}
figure img{display:block;width:100%;height:auto;background:var(--raised)}
figcaption{margin-top:.625rem}
section{display:grid;gap:1rem 3rem;padding-block:2.25rem;border-top:1px solid var(--line)}
section>div{min-width:0}
p,figcaption{text-wrap:pretty}
p+p,p+ul{margin-top:1rem}
.points{padding-inline-start:1.125rem;list-style:disc}
.points li+li{margin-top:.625rem}
.points ::marker{color:var(--quiet)}
dl>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:0 1.5rem;align-items:baseline;padding-block:.625rem}
dl>div+div,.links li+li{border-top:1px solid var(--line)}
dl,.links{margin-block:-.625rem}
dt{grid-row:span 2;color:var(--quiet)}
dd.note{grid-column:2}
.links a{display:flex;flex-direction:column;justify-content:center;min-height:3rem;margin-inline:-.75rem;padding:.625rem .75rem}
.label{color:var(--gold)}
.short{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,18rem),1fr));column-gap:1.5rem}
.short li+li{border-top:0}
h3+p{margin-top:.375rem}
p+h3{margin-top:1.5rem}
footer{padding-block:1.25rem 2rem;border-top:1px solid var(--line)}
@media (hover:hover){.links a:hover{background:var(--raised)}header a:hover,.legal a:hover{color:var(--ink);text-decoration:underline;text-underline-offset:.25em}.open:hover{background:var(--ink);border-color:var(--ink)}}
@media (max-width:30rem){header ul{display:grid;grid-template-columns:repeat(3,auto);column-gap:2rem}}
@media (min-width:56rem){
.hero{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:3.5rem;padding-block:3.5rem 4rem}
figure{margin-top:.5rem}
section{grid-template-columns:14rem minmax(0,1fr);align-items:baseline;padding-block:2.5rem}
dl>div{grid-template-columns:13rem minmax(0,1fr) minmax(0,1fr)}
dt{grid-row:auto}
dd.note{grid-column:auto}
}
@media print{:root{--ground:#fff;--raised:#fff;--ink:#000;--quiet:#444;--line:#bbb;--gold:#000}.open{color:#fff}}
`.replace(/\n/g, '');

function renderPage(page: SeoPage): string {
  const words = PAGE_WORDS[page.lang];
  const isTopic = TOPIC_PAGES.includes(page);
  const url = `${SITE}${page.path}`;
  const fonts = PAGE_FONTS[page.lang];
  const meta = (key: 'name' | 'property', name: string, content: string): string => `<meta ${key}="${name}" content="${esc(content)}">`;
  const head = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<title>${esc(page.title)}</title>`,
    meta('name', 'description', page.description),
    '<meta name="robots" content="max-image-preview:large">',
    '<meta name="theme-color" content="#0b0a0d">',
    `<link rel="canonical" href="${url}">`,
    ...alternates(page).map(([hreflang, path]) => `<link rel="alternate" hreflang="${hreflang}" href="${SITE}${path}">`),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', words.site),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', url),
    meta('property', 'og:locale', words.locale),
    ...(isTopic ? [] : LANGS.filter((lang) => lang !== page.lang).map((lang) => meta('property', 'og:locale:alternate', PAGE_WORDS[lang].locale))),
    meta('property', 'og:image', IMAGE.url),
    meta('property', 'og:image:type', 'image/jpeg'),
    meta('property', 'og:image:width', String(IMAGE.width)),
    meta('property', 'og:image:height', String(IMAGE.height)),
    meta('property', 'og:image:alt', words.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
    meta('name', 'twitter:image', IMAGE.url),
    meta('name', 'twitter:image:alt', words.imageAlt),
    '<link rel="icon" type="image/svg+xml" href="/icons/icon.svg">',
    '<link rel="apple-touch-icon" href="/icons/icon-192.png">',
    `<link rel="preload" href="/fonts/${FONTS[fonts[0]!].file}.woff2" as="font" type="font/woff2" crossorigin>`,
    `<style>${fontFaces(fonts)}${STYLES}</style>`,
    `<script type="application/ld+json">${jsonLd(structuredData(page))}</script>`,
  ].join('\n');

  const languageLinks = LANGS.map((lang) => {
    const current = !isTopic && lang === page.lang ? ' aria-current="page"' : '';
    // On a Hebrew or Yiddish page the names are in that language, so only the address has another language.
    const nameLang = PAGE_WORDS[page.lang].names === PAGE_WORDS.en.names ? ` lang="${lang}"` : '';
    return `<li><a href="${homePath(lang)}" hreflang="${lang}"${nameLang}${current}>${esc(words.names[lang])}</a></li>`;
  }).join('');
  const siblings = TOPIC_PAGES.filter((other) => other !== page).map(({ path, name }) => ({ href: path, label: name }));
  const questions = page.questions.map(({ question, answer }) => `<h3>${esc(question)}</h3><p>${esc(answer)}</p>`).join('');

  return `<!doctype html>
<html lang="${page.lang}" dir="${words.dir}">
<head>
${head}
</head>
<body>
<a class="skip" href="#text">${esc(words.skip)}</a>
<div class="page">
<header>
<a class="site" href="${page.lang === 'en' ? '/' : `/?lang=${page.lang}`}">${esc(words.site)}</a>
<nav aria-label="${esc(words.languages)}"><ul>${languageLinks}</ul></nav>
</header>
<main id="text" tabindex="-1">
<div class="hero">
<div>
<h1>${esc(page.heading)}</h1>
<p>${esc(page.lede)}</p>
<a class="open" href="${esc(page.action.href)}">${esc(page.action.label)}</a>
<p class="note">${esc(words.free)}</p>
</div>
<figure><img src="${IMAGE.path}" width="${IMAGE.width}" height="${IMAGE.height}" alt="${esc(words.imageAlt)}" fetchpriority="high"><figcaption class="note">${esc(words.imageCaption)}</figcaption></figure>
</div>
${page.sections.map((section, index) => block(`part-${index + 1}`, section.heading, sectionBody(section))).join('\n')}
${block('questions', words.questions, questions)}
</main>
${isTopic ? `<nav aria-labelledby="other-pages"><section><h2 id="other-pages">${esc(words.otherPages)}</h2><div>${linkList(siblings)}</div></section></nav>` : ''}
<footer><ul class="legal"><li><a href="/privacy">${esc(words.privacy)}</a></li><li><a href="/terms">${esc(words.terms)}</a></li><li><a href="/LICENSE">${esc(words.license)}</a></li></ul></footer>
</div>
</body>
</html>
`;
}
