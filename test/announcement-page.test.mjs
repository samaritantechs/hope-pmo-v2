/* THE ANNOUNCEMENT'S PICTURE CHECK ON THE PORTAL PAGE, RUN (handbook Part 196, addendum 1).

   The server refuses a picture whose text AS SENT (a data: address in base64, a third longer than the file) is over 600 KB
   (ANNOUNCE_MAX_IMAGE, api/_lib/portal-core.js). The page used to compare the FILE's size with 600 KB, so a picture of 450 to
   600 KB passed the page and was refused after Post by words that named a limit it was under. The page now checks by the server's
   own measure and says "about 450 KB". This file runs the page's own block (cut out of wireBar() in public/app.html) on stand-ins:
   no browser is needed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const PORTAL = fs.readFileSync(path.join(ROOT, 'api/_lib/portal-core.js'), 'utf8');
const ADMIN = fs.readFileSync(path.join(ROOT, 'public/mod/admin.js'), 'utf8');

/** The page's announcement block, with stand-ins for the page around it. `reader(file)` says what the FileReader hands back. */
function block(reader) {
  const a = APP.indexOf("  var annPost = document.getElementById('annPost');");
  const b = APP.indexOf("  var cmSave = document.getElementById('cmSave');");
  assert.ok(a > 0 && b > a, 'the announcement block is where it was in wireBar()');
  const el = { annPost: {}, annFile: { files: [], value: 'C:\\fakepath\\x.jpg' }, annPrev: { innerHTML: '' }, annText: { value: '' }, annOff: {} };
  const told = { toasts: [], sent: [], readers: 0 };
  const ctx = {
    document: { getElementById: id => el[id] || null },
    toast: (m, bad) => told.toasts.push({ m: String(m), bad: !!bad }),
    esc: x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    srv: (fn, args) => { told.sent.push({ fn, args: JSON.parse(JSON.stringify(args)) }); return Promise.resolve({ on: true }); },
    render: () => {},
    FileReader: function () { told.readers++; const self = this; this.readAsDataURL = file => { self.result = reader(file); self.onload(); }; },
  };
  vm.createContext(ctx);
  vm.runInContext(APP.slice(a, b), ctx);
  return { el, told };
}
const choose = (b, file) => { b.el.annFile.files = [file]; b.el.annFile.value = 'C:\\fakepath\\' + file.name; b.el.annFile.onchange(); };
const HEAD = 'data:image/jpeg;base64,';
const sentOf = len => HEAD + 'A'.repeat(len - HEAD.length);

test('THE PAGE CHECKS THE PICTURE BY THE SERVER\'S OWN MEASURE: the same number, compared with the picture as it is SENT', () => {
  const server = Number((PORTAL.match(/const ANNOUNCE_MAX_IMAGE = (\d+) \* 1024;/) || [])[1]) * 1024;
  const pageMax = Number((APP.match(/var ANN_MAX_ENCODED = (\d+) \* 1024;/) || [])[1]) * 1024;
  assert.equal(server, 614400); assert.equal(pageMax, server, 'the page\'s limit is the server\'s');
  assert.match(PORTAL, /if \(image\.length > ANNOUNCE_MAX_IMAGE\) \{/, 'the server compares the LENGTH of what arrives');
  assert.match(APP, /if \(img\.length > ANN_MAX_ENCODED\)\{ tooBig\(\); return; \}/, 'and so does the page, once the picture is read');
  assert.match(APP, /if \(file\.size > ANN_MAX_ENCODED \* 3 \/ 4\)\{ tooBig\(\); return; \}/, 'the file\'s own size is only the quick first look (three quarters: 450 KB)');
  // nothing on the page, the Settings card or the server's refusal still tells a person "600 KB"
  assert.ok(!/under 600 KB|zaidi ya 600 KB|chini ya KB 600/.test(APP + ADMIN), 'no screen names 600 KB as the file\'s limit');
  assert.match(ADMIN, /Picha \/ Picture \(optional, under about 450 KB\)/);
  assert.match(PORTAL, /Keep the file under about 450 KB/);
});

test('A FILE OVER ABOUT 450 KB IS REFUSED BEFORE IT IS READ, in words that name 450 KB; the box is emptied and nothing is kept', async () => {
  const b = block(() => { throw new Error('a file that is too big is never read'); });
  choose(b, { name: 'big.jpg', size: 460801 });
  assert.equal(b.told.readers, 0, 'not read');
  assert.equal(b.told.toasts.length, 1); assert.equal(b.told.toasts[0].bad, true);
  assert.match(b.told.toasts[0].m, /chini ya takriban KB 450/); assert.match(b.told.toasts[0].m, /under about 450 KB/);
  assert.equal(b.el.annFile.value, '', 'the file box is emptied'); assert.equal(b.el.annPrev.innerHTML, '');
  // Post with no text then says there is nothing to post: the big picture was not kept
  b.el.annPost.onclick();
  assert.equal(b.told.sent.length, 0); assert.match(b.told.toasts[1].m, /Write something or choose a picture/);
  // the size the page USED to let through (500 KB) is refused now
  const c = block(() => { throw new Error('never read'); });
  choose(c, { name: 'half.png', size: 500 * 1024 });
  assert.equal(c.told.readers, 0); assert.match(c.told.toasts[0].m, /under about 450 KB/);
});

test('A FILE THAT PASSES THE QUICK LOOK IS STILL JUDGED BY WHAT WILL BE SENT: at the limit it is kept and posted, one character over it is refused', async () => {
  // exactly the server's limit: kept, shown, and sent whole by Post
  const ok = block(() => sentOf(614400));
  choose(ok, { name: 'edge.jpg', size: 460782 });
  assert.equal(ok.told.readers, 1); assert.equal(ok.told.toasts.length, 0);
  assert.match(ok.el.annPrev.innerHTML, /^<img src="data:image\/jpeg;base64,A+" style="max-width:100%;border-radius:10px">$/);
  ok.el.annText.value = '  Mkutano kesho  ';
  ok.el.annPost.onclick();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(ok.told.sent.length, 1); assert.equal(ok.told.sent[0].fn, 'announceSave');
  assert.equal(ok.told.sent[0].args.image.length, 614400); assert.equal(ok.told.sent[0].args.text, 'Mkutano kesho');
  assert.match(ok.told.toasts[0].m, /Posted to every portal screen/, 'and the page says where it went: the portal\'s screens');
  // one character more than the server takes: refused on the page, nothing kept, nothing sent
  const over = block(() => sentOf(614401));
  choose(over, { name: 'over.jpg', size: 460800 });
  assert.equal(over.told.readers, 1, 'it passed the quick look and was read');
  assert.equal(over.told.toasts.length, 1); assert.match(over.told.toasts[0].m, /under about 450 KB/);
  assert.equal(over.el.annPrev.innerHTML, ''); assert.equal(over.el.annFile.value, '');
  over.el.annPost.onclick();
  assert.equal(over.told.sent.length, 0, 'a refused picture is never sent');
  // a picture chosen after a refused one replaces nothing stale: the small one is what goes
  const two = block(f => (f.name === 'small.jpg' ? sentOf(2000) : sentOf(700000)));
  choose(two, { name: 'huge.jpg', size: 460000 }); choose(two, { name: 'small.jpg', size: 1400 });
  two.el.annPost.onclick(); await new Promise(r => setTimeout(r, 0));
  assert.equal(two.told.sent[0].args.image.length, 2000);
  // a refused picture chosen AFTER a good one takes the good one away too: what is on the screen is what would be sent
  const stale = block(f => (f.name === 'small.jpg' ? sentOf(2000) : sentOf(700000)));
  choose(stale, { name: 'small.jpg', size: 1400 }); assert.match(stale.el.annPrev.innerHTML, /^<img /);
  choose(stale, { name: 'huge.jpg', size: 460000 });
  assert.equal(stale.el.annPrev.innerHTML, '', 'the preview of the earlier picture is gone');
  stale.el.annPost.onclick();
  assert.equal(stale.told.sent.length, 0, 'and the earlier picture is not sent behind the person\'s back');
  // and choosing nothing (the file box cleared by hand) forgets the picture
  two.el.annFile.files = []; two.el.annFile.onchange();
  assert.equal(two.el.annPrev.innerHTML, '');
  two.el.annPost.onclick();
  assert.equal(two.told.sent.length, 1, 'nothing more is sent: there is no text and no picture now');
});

test('THE SETTINGS CARD SAYS WHERE THE ANNOUNCEMENT IS SHOWN, as it is built: every portal screen after sign-in, not the sign-in screen and not HOPE Calls', () => {
  assert.match(ADMIN, /shows on every portal screen after sign-in; not in HOPE Calls/);
  assert.match(ADMIN, /The sign-in screen and HOPE Calls do not show it\. It is NOT private: anyone who can reach the site can read it\./);
  assert.ok(!/including sign-in|hata ya kuingia/.test(ADMIN), 'the card no longer says it reaches the sign-in screen');
  // the portal page alone asks for it, and only inside start(me): after a person is signed in
  const startFn = /\nfunction start\(me\)\{[\s\S]*?\n\}\n/.exec(APP)[0];
  assert.equal((APP.match(/\bannCheck\(\)/g) || []).length, 3, 'its definition and two calls');
  assert.equal((startFn.match(/\bannCheck\(\)/g) || []).length, 2, 'both inside start(me)');
  for (const f of ['public/call.html', 'public/home.html', 'public/upload.html', 'public/dashboard.html', 'public/mkopo.html']) {
    assert.ok(!/api_announcement|annCheck/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f + ' never asks for the announcement');
  }
});
