import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasNewsFormContent } from '../../src/features/news/form/has-content.ts';
const doc = (...content) => ({ type: 'doc', content });
test('image-only news body counts as content with or without a link', () => {
  for (const href of [undefined, '/news/example']) {
    assert.equal(hasNewsFormContent(doc({type:'image',attrs:{src:'/uploads/poster.png',href}})), true);
  }
});
test('empty formatting and whitespace do not count as body content', () => {
  for (const content of [doc(), doc({type:'paragraph'}), doc({type:'paragraph',content:[{type:'text',text:' \n '},{type:'hardBreak'}]}), doc({type:'image',attrs:{src:''}})]) assert.equal(hasNewsFormContent(content), false);
});
test('nested images and regular text count as body content', () => {
  for (const node of [{type:'image',attrs:{src:'https://example.org/poster.png'}},{type:'text',text:'ข่าวประชาสัมพันธ์'}]) assert.equal(hasNewsFormContent(doc({type:'blockquote',content:[{type:'paragraph',content:[node]}]})), true);
});
