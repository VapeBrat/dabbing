const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const catalog = require('../bangerData.json');
const spec = require('../openapi.json');

let server, base;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(() => new Promise(resolve => server.close(resolve)));

test('public reference, links, sitemap and search access', async () => {
  const canonical = new URL('/', spec.servers[0].url).href;
  for (const agent of ['Googlebot', 'bingbot', 'OAI-SearchBot']) {
    const response = await fetch(base, { headers: { 'User-Agent': agent }, redirect: 'error' });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    const html = await response.text();
    assert.ok(html.includes('<link rel="canonical" href="' + canonical + '">'));
    assert.doesNotMatch(html + response.headers.get('x-robots-tag'), /noindex/i);
    for (const { style } of catalog.products) assert.ok(html.includes('/banger/' + encodeURIComponent(style)));
    assert.ok(html.includes('href="/bangers"') && html.includes('href="/openapi.json"'));
  }
  const robots = await (await fetch(base + '/robots.txt')).text();
  assert.ok(robots.includes('Sitemap: ' + canonical + 'sitemap.xml'));
  assert.ok((await (await fetch(base + '/sitemap.xml')).text()).includes('<loc>' + canonical + '</loc>'));
});

test('catalog structure, documented lookups and existing miss response', async () => {
  assert.deepEqual(await (await fetch(base + '/bangers')).json(), catalog);
  assert.deepEqual(await (await fetch(base + '/openapi.json')).json(), spec);
  for (const { style, name } of catalog.products) {
    for (const field of [style, name]) {
      const query = field.slice(0, 6).toLowerCase();
      const expected = catalog.products.filter(row => [row.style, row.name].some(value => value.toLowerCase().includes(query)));
      const response = await fetch(base + '/banger/' + encodeURIComponent(query));
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), expected);
    }
  }
  assert.deepEqual(await (await fetch(base + '/banger/no-such-style')).json(), {error: 'No matching banger style found'});
});
