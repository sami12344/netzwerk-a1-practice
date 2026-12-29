// Recognising the Kursbuch and the Übungsbuch from the words on their first pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bookName } from '../public/ocr.js';

test('the cover says which book it is', () => {
  assert.equal(bookName('Netzwerk neu A1 Kursbuch mit Audios und Videos'), 'kb');
  assert.equal(bookName('Netzwerk neu A1 | Übungsbuch mit Audios'), 'ub');
  assert.equal(bookName('NETZWERK NEU A1 Ubungsbuch'), 'ub');
  assert.equal(bookName('U\u0308bungs buch'), 'ub');
});
test('no guess when both names or none are there', () => {
  assert.equal(bookName('Kursbuch 607156 Übungsbuch 607157'), null);
  assert.equal(bookName('Netzwerk neu A1'), null);
  assert.equal(bookName(''), null);
});
