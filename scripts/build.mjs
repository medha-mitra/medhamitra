// Build: bundles src/main.tsx with esbuild and compiles Tailwind CSS v4,
// then inlines both into dist/index.html (one self-contained page).
import { build } from 'esbuild';
import { compile } from 'tailwindcss';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

/**
 * Settings for the site, read from environment variables. On Vercel: Project >
 * Settings > Environment Variables. On your computer: a .env.local file in the
 * project folder (copy .env.example). Real environment variables win over the file.
 */
function readEnvFile(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2].replace(/^['"]|['"]$/g, '')) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}
export function siteConfig() {
  // site.env (no dot, so drag-and-drop uploads keep it) holds only public values: the Supabase URL and
  // publishable key. Vercel's own Environment Variables, when set, take priority over it.
  const fileEnv = { ...readEnvFile(path.join(root, 'site.env.txt')), ...readEnvFile(path.join(root, 'site.env')), ...readEnvFile(path.join(root, '.env')), ...readEnvFile(path.join(root, '.env.local')) };
  const env = { ...fileEnv };
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && v !== '') env[k] = v;
  const cfg = {
    // The Vercel <> Supabase integration creates SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for you;
    // the NEXT_PUBLIC_ and legacy anon names are accepted too. Secret/service-role names are never read.
    supabaseUrl: (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    supabasePublishableKey: (env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      || env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim(),
    siteUrlHint: (env.SITE_URL || '').trim(),
    // Razorpay key id (public, starts rzp_live_ or rzp_test_). The key SECRET lives only in Supabase.
    razorpayKeyId: (env.RAZORPAY_KEY_ID || '').trim(),
  };
  // There is no demo: the site always runs on your Supabase database. Without its settings the page
  // explains what to fill in (the build still succeeds, so a first deploy never fails).
  const configured = /^https:\/\/.+/.test(cfg.supabaseUrl) && !!cfg.supabasePublishableKey;
  if (!configured) {
    console.log('Note: SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not set yet, so the site will show a "not set up yet" page. '
      + 'Fill them in site.env (or Vercel > Settings > Environment Variables) and deploy again.');
  }
  if (cfg.razorpayKeyId && !/^rzp_(live|test)_/.test(cfg.razorpayKeyId)) {
    throw new Error('RAZORPAY_KEY_ID should start with rzp_live_ or rzp_test_. Put the Key Id here; the Key Secret goes into Supabase (Edge Functions > Secrets), never here.');
  }
  const key = cfg.supabasePublishableKey;
  // Safety: refuse to put a secret key into the web page.
  if (key.startsWith('sb_secret_') || /service_role/.test(Buffer.from(key.split('.')[1] || '', 'base64').toString())) {
    throw new Error('SUPABASE_PUBLISHABLE_KEY holds a SECRET key. Use the publishable key (sb_publishable_...) instead, and rotate the secret key in Supabase > Settings > API Keys.');
  }
  return cfg;
}

const twDir = path.dirname(fileURLToPath(import.meta.resolve('tailwindcss'))).replace(/[\\/]dist$/, '');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

/**
 * Builds dist/index.html. `prod` minifies; `extraHead` lets the dev server inject its live-reload snippet.
 */
export async function buildSite({ prod = true, extraHead = '' } = {}) {
  const files = walk(src).filter((f) => /\.(tsx?|css)$/.test(f));
  const candidates = new Set();
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    // Two passes: one keeps arbitrary values like grid-cols-[1fr_repeat(3,1fr)], one isolates plain words.
    for (const m of text.matchAll(/[^\s"'`{}<>;]+/g)) candidates.add(m[0]);
    for (const m of text.matchAll(/[^\s"'`{}()<>;,]+/g)) candidates.add(m[0]);
  }

  const cssEntry = path.join(src, 'styles', 'globals.css');
  const compiler = await compile(fs.readFileSync(cssEntry, 'utf8'), {
    base: path.dirname(cssEntry),
    loadStylesheet: async (id, base) => {
      const file = id === 'tailwindcss' ? path.join(twDir, 'index.css')
        : id.startsWith('tailwindcss/') ? path.join(twDir, id.slice(12))
        : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') };
    },
  });
  const css = compiler.build([...candidates]);

  const cfg = siteConfig();
  // The Supabase library comes from npm install (Vercel does this). Without it the build still runs
  // and the page explains that the site isn't set up.
  let supabaseAlias = {};
  try { import.meta.resolve('@supabase/supabase-js'); }
  catch {
    if (process.env.VERCEL) throw new Error('@supabase/supabase-js is not installed. Check that package.json is at the top of the project.');
    supabaseAlias = { '@supabase/supabase-js': path.join(src, 'lib', 'supabase-missing.ts') };
  }
  console.log(`Database: ${cfg.supabaseUrl || 'not set yet'}   Razorpay: ${cfg.razorpayKeyId ? cfg.razorpayKeyId.replace(/_(\w{4})\w+$/, '_$1…') : 'kept in Supabase secrets'}`);

  const result = await build({
    entryPoints: [path.join(src, 'main.tsx')],
    bundle: true, minify: prod, write: false, format: 'iife', target: 'es2020',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': prod ? '"production"' : '"development"', __GKK_CONFIG__: JSON.stringify(cfg) },
    alias: { '@': src, ...supabaseAlias }, logLevel: 'warning',
  });
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

  const fonts = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,SOFT@9..144,400..800,0..100&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&family=Noto+Sans+Devanagari:wght@500;700&family=Noto+Sans+Telugu:wght@400;500;600;700&display=swap';
  const html = `<!DOCTYPE html>
  <html lang="en">
  <head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="description" content="Medha Mitra (from GK Khazana by Siddhanthi): timed mock tests for SSC, Banking, Railways, UPSC and 13 subjects, with every answer explained." />
<meta name="theme-color" content="#ffffff" />
<meta property="og:title" content="Medha Mitra (from GK Khazana by Siddhanthi): practise like it's exam day" />
<meta property="og:description" content="Timed mock tests with every answer explained. Every test is free for your first 7 days." />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='32' fill='%23EDE9FF'/%3E%3Cg transform='translate(0 2)'%3E%3Cpath d='M32 11C22.4 22.2 22.4 39.8 32 49.4C41.6 39.8 41.6 22.2 32 11Z' fill='%235135D9'/%3E%3Cpath d='M14.4 22C9.6 34.8 16 46 30.4 49.2C27.2 38 24 28.4 14.4 22Z' fill='%237A5CF0'/%3E%3Cpath d='M49.6 22C54.4 34.8 48 46 33.6 49.2C36.8 38 40 28.4 49.6 22Z' fill='%237A5CF0'/%3E%3Cpath d='M3.2 34.8C4.8 44.4 14.4 50.8 28.8 50.8C20.8 44.4 12.8 39.6 3.2 34.8Z' fill='%23A48BFF'/%3E%3Cpath d='M60.8 34.8C59.2 44.4 49.6 50.8 35.2 50.8C43.2 44.4 51.2 39.6 60.8 34.8Z' fill='%23A48BFF'/%3E%3Cpath d='M9.6 54Q20.8 49.2 32 54Q43.2 49.2 54.4 54L54.4 58.8Q43.2 54 32 58.8Q20.8 54 9.6 58.8Z' fill='%23F6C76B'/%3E%3C/g%3E%3C/svg%3E" />
  <title>Medha Mitra (from GK Khazana by Siddhanthi) — Quiz & Competitive Exam Practice</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="${fonts}" />
  <style>${css}</style>
  </head>
  <body>
  <div id="root"></div>
  <script>${js}</script>${extraHead}
  </body>
  </html>`;
  fs.writeFileSync(path.join(dist, 'index.html'), html);
  await buildVendor();
  return { html, css, js };
}

/**
 * Admin-only tools, loaded by the browser only when an admin needs them (never by students):
 * reading PDF, Word and Excel question papers, and making PDF downloads. Written to dist/vendor/.
 */
async function buildVendor() {
  const out = path.join(dist, 'vendor');
  fs.mkdirSync(out, { recursive: true });
  const bundle = (name, contents) => build({
    stdin: { contents, resolveDir: root, loader: 'js' }, bundle: true, minify: true, format: 'esm', target: 'es2020',
    platform: 'browser', outfile: path.join(out, name), logLevel: 'error',
  });
  const done = [];
  try { await bundle('jszip.js', "export { default } from 'jszip';"); done.push('jszip'); } catch { /* not installed: Word/Excel reading off */ }
  try { await bundle('pdf-lib.js', "export * from 'pdf-lib';"); done.push('pdf-lib'); } catch { /* not installed: PDF download off */ }
  try {
    // PDF downloads: letter shaping (Telugu) and the fonts that go into the PDF.
    await bundle('fontkit.js', "export { create } from 'fontkit';");
    const font = (pkg, file) => path.join(root, 'node_modules', '@expo-google-fonts', pkg, file);
    fs.copyFileSync(font('noto-sans', '400Regular/NotoSans_400Regular.ttf'), path.join(out, 'latin-regular.ttf'));
    fs.copyFileSync(font('noto-sans', '700Bold/NotoSans_700Bold.ttf'), path.join(out, 'latin-bold.ttf'));
    fs.copyFileSync(font('noto-sans-telugu', '400Regular/NotoSansTelugu_400Regular.ttf'), path.join(out, 'telugu-regular.ttf'));
    fs.copyFileSync(font('noto-sans-telugu', '700Bold/NotoSansTelugu_700Bold.ttf'), path.join(out, 'telugu-bold.ttf'));
    done.push('fontkit');
  } catch { /* not installed: PDF download off */ }
  try {
    const pdfjs = path.dirname(fileURLToPath(import.meta.resolve('pdfjs-dist/build/pdf.min.mjs')));
    fs.copyFileSync(path.join(pdfjs, 'pdf.min.mjs'), path.join(out, 'pdf.js'));
    fs.copyFileSync(path.join(pdfjs, 'pdf.worker.min.mjs'), path.join(out, 'pdf.worker.js'));
    done.push('pdfjs');
  } catch { /* not installed: PDF reading off */ }
  if (done.length < 4) console.log(`Admin tools built: ${done.join(', ') || 'none'} (run npm install for the rest)`);
}

export const paths = { root, src, dist };

// Run directly: `node scripts/build.mjs` (add --dev to skip minifying)
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  let out;
  try { out = await buildSite({ prod: !process.argv.includes('--dev') }); }
  catch (e) {
    console.error('\n================ BUILD STOPPED ================\n' + (e?.message || e) + '\n===============================================\n');
    process.exit(1);
  }
  const { html, css, js } = out;
  console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB  (css ${(css.length / 1024).toFixed(0)} KB, js ${(js.length / 1024).toFixed(0)} KB)`);
}
