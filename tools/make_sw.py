"""يولّد app/sw.js بقائمة كل ملفات التطبيق ورقم إصدار من بصمتها. شغّله بعد أي تعديل."""
import hashlib, pathlib
APP = pathlib.Path(__file__).resolve().parent.parent / 'app'
files = sorted(p.relative_to(APP).as_posix() for p in APP.rglob('*') if p.is_file() and p.name != 'sw.js')
h = hashlib.sha1()
for f in files: h.update(f.encode()); h.update((APP / f).read_bytes())
ver = h.hexdigest()[:10]
assets = ['./'] + files
sw = f"""/* يُولَّد تلقائياً بواسطة tools/make_sw.py */
const CACHE = 'penal-special-{ver}';
const ASSETS = {assets!r};
self.addEventListener('install', e => {{
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', e => {{
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
}});
self.addEventListener('fetch', e => {{
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then(r => r || fetch(e.request).then(res => {{
    if (res.ok && new URL(e.request.url).origin === location.origin) {{ const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }}
    return res;
  }}).catch(() => caches.match('./index.html'))));
}});
""".replace("'", "'")
(APP / 'sw.js').write_text(sw, encoding='utf-8')
print('sw.js', ver, len(files), 'files')
