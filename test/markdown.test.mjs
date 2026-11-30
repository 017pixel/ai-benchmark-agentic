import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeHtml, renderMarkdown } from '../src/hub/render.mjs';

test('Markdown wird gerendert, HTML wird escaped', () => {
  const html = renderMarkdown('# Titel\n\nText mit <script>alert(1)</script> und **fett**.\n\n- eins\n- zwei\n\n```js\nconst x = 1;\n```');
  assert.match(html, /<h2>Titel<\/h2>/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<strong>fett<\/strong>/);
  assert.match(html, /<ul><li>eins<\/li><li>zwei<\/li><\/ul>/);
  assert.match(html, /<pre class="code"><code data-lang="js">const x = 1;<\/code><\/pre>/);
});

test('Links nur http und https', () => {
  const html = renderMarkdown('[ok](https://example.com) [nein](javascript:alert(1))');
  assert.match(html, /href="https:\/\/example.com"/);
  assert.doesNotMatch(html, /href="javascript:/);
});

test('escapeHtml deckt Attribute ab', () => {
  assert.equal(escapeHtml(`"x" & 'y' <z>`), '&quot;x&quot; &amp; &#39;y&#39; &lt;z&gt;');
});
