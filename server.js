const express = require('express');
const catalog = require('./bangerData.json');
const spec = require('./openapi.json');

const app = express();
const canonical = new URL('/', spec.servers[0].url).href;
const escape = value => value.replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);

// Both catalog APIs retain their existing public response shapes.
app.get('/bangers', (req, res) => res.json(catalog));
app.get('/banger/:style', (req, res) => {
  const query = req.params.style.toLowerCase().trim();
  const matches = catalog.products.filter(product =>
    [product.style, product.name].some(field => field.toLowerCase().includes(query))
  );
  res.json(matches.length ? matches : { error: 'No matching banger style found' });
});
app.get('/openapi.json', (req, res) => res.json(spec));

app.get('/', (req, res) => {
  const styles = [...new Set(catalog.products.map(product => product.style))];
  const links = styles.map(style =>
    '<li><a href="/banger/' + encodeURIComponent(style) + '">' + escape(style) + '</a></li>'
  ).join('\n');
  res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quartz Banger Style Reference | Dabbing API</title>
<link rel="canonical" href="${escape(canonical)}"></head>
<body><main><h1>Quartz Banger Style Reference</h1>
<p>This catalog groups ${catalog.products.length} example product records by banger style. Select a style to read its matching records as JSON.</p>
<ul>${links}</ul>
<p>Search by any part of a recorded name or style using <code>/banger/{style}</code>. Matching ignores case. Check the storefront for current specifications, prices and availability.</p>
<p><a href="/bangers">Full reference catalog (JSON)</a> · <a href="/openapi.json">OpenAPI specification</a> · <a href="https://quartzbanger.com/ultimate-banger-guide/">QuartzBanger guide</a></p>
</main></body></html>`);
});
app.get('/robots.txt', (req, res) => res.type('text').send('Sitemap: ' + canonical + 'sitemap.xml\n'));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + escape(canonical) + '</loc></url></urlset>'
));

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('Banger API listening on port ' + port));
}
module.exports = app;
