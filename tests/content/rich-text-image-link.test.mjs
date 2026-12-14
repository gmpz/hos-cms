import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { EditorState, NodeSelection } from '@tiptap/pm/state';

// Transpile these isolated feature modules without changing the app's TS configuration.
const load = async (path, replacements = []) => {
  let source = fs.readFileSync(path, 'utf8');
  for (const [from, to] of replacements) source = source.replace(from, to);
  const js = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX });
  return import(`data:text/javascript;base64,${Buffer.from(js.replaceAll('\"react/jsx-runtime\"', JSON.stringify(import.meta.resolve('react/jsx-runtime')))).toString('base64')}`);
};
const helpers = await load('src/features/pages/blocks/rich-text-image-link.ts');
const { safeImageHref, validRichTextImageLinks } = helpers;
const helperUrl = 'data:text/javascript;base64,' + Buffer.from(ts.transpile(fs.readFileSync('src/features/pages/blocks/rich-text-image-link.ts', 'utf8'), { module: ts.ModuleKind.ESNext })).toString('base64');
const { LinkedImage } = await load('src/features/pages/blocks/editors/linked-image.ts', [
  ['"@tiptap/extension-image"', JSON.stringify(import.meta.resolve('@tiptap/extension-image'))],
  ['"../rich-text-image-link"', JSON.stringify(helperUrl)],
]);

test('image links accept supported destinations and reject unsafe URLs', () => {
  for (const href of ['/news/example', 'https://example.org/register', 'mailto:a@example.org', 'tel:1234', '#contact', '#media:abc-123']) assert.equal(safeImageHref(href), href);
  for (const href of ['javascript:alert(1)', 'data:text/html,test', '//evil.example', '/\\evil.example', 'https://exa\nmple.org', 123, 'https://', 'x'.repeat(2049)]) assert.equal(safeImageHref(href), null);
});

test('image links survive editor JSON reload, edits and removal', () => {
  const schema = getSchema([StarterKit, LinkedImage]);
  let state = EditorState.create({ schema, doc: schema.nodeFromJSON({ type: 'doc', content: [{ type: 'image', attrs: { src: '/uploads/poster.png', alt: 'Poster' } }] }) });
  state = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)));
  const original = state.doc;
  for (const href of ['/news/example', '#media:abc-123', null]) {
    state = state.apply(state.tr.setNodeMarkup(0, undefined, { ...state.doc.firstChild.attrs, href }));
    const reloaded = schema.nodeFromJSON(JSON.parse(JSON.stringify(state.doc.toJSON())));
    assert.equal(reloaded.firstChild.attrs.href, href);
    assert.equal(reloaded.firstChild.attrs.src, '/uploads/poster.png');
    assert.ok(validRichTextImageLinks(reloaded.toJSON()));
  }
  assert.equal(original.firstChild.attrs.href, null);
});

test('server validation checks nested page blocks and news form payloads', () => {
  for (const wrap of [content => ({ blocks: [{ config: { content } }] }), content => ({ content })]) {
    const image = { type: 'image', attrs: { src: '/uploads/poster.png', href: 'javascript:alert(1)' } };
    assert.equal(validRichTextImageLinks(wrap({ type: 'doc', content: [image] })), false);
    delete image.attrs.href;
    assert.equal(validRichTextImageLinks(wrap({ type: 'doc', content: [image] })), true);
  }
});

const stubUrl = 'data:text/javascript;base64,' + Buffer.from(`
  export const PublicImageLoading = () => null;
  export const DocumentFileLink = ({children}) => children;
  export const getDemoMediaItem = () => null;
  export const displayMediaFor = () => null;
`).toString('base64');
const { RichText } = await load('src/features/pages/blocks/renderers/rich-text.tsx', [
  ['"../rich-text-image-link"', JSON.stringify(helperUrl)],
  ...['@/components/public/public-image-loading', '@/features/media/components/document-file-link', '@/features/media/demo/media-registry', '@/features/media/resolved-media'].map(path => [JSON.stringify(path), JSON.stringify(stubUrl)]),
]);

test('public/preview renderer wraps linked images and leaves old or unsafe images unlinked', () => {
  for (const href of ['/news/example', 'https://example.org/register', null, 'javascript:alert(1)']) {
    const html = renderToStaticMarkup(React.createElement(RichText, { content: { type: 'doc', content: [{ type: 'image', attrs: { src: '/uploads/poster.png', alt: 'Poster', href } }] } }));
    assert.match(html, /alt="Poster"/);
    if (safeImageHref(href)) {
      assert.ok(html.includes(`href="${href}"`));
      assert.match(html, /target="_blank" rel="noopener noreferrer"/);
    } else assert.doesNotMatch(html, /<a /);
  }
});
