import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completedAge, computeLife, parseIsoDate } from '../src/compute.js';
import fs from 'node:fs';
import { FONT_NAMES, createMeasurer } from '../src/fonts.js';
import { buildPoster } from '../src/layout.js';
import { toPrintableText } from '../src/texts.js';
import { LIFE_TABLE } from '../src/lifetable.js';

test('Sterbetafel hat 101 fallende Werte je Geschlecht', () => {
  for (const sex of ['m', 'w']) {
    assert.equal(LIFE_TABLE[sex].length, 101);
    for (let i = 1; i < 101; i += 1) assert.ok(LIFE_TABLE[sex][i] < LIFE_TABLE[sex][i - 1]);
  }
  assert.equal(LIFE_TABLE.m[0], 78.47);
  assert.equal(LIFE_TABLE.w[0], 83.19);
});

test('vollendetes Alter wechselt erst am Geburtstag', () => {
  const birth = { y: 1981, m: 12, d: 23 };
  assert.equal(completedAge(birth, { y: 2026, m: 12, d: 22 }), 44);
  assert.equal(completedAge(birth, { y: 2026, m: 12, d: 23 }), 45);
});

test('Beispiel: Mann, geboren 23.12.1981, Stichtag 03.12.2026', () => {
  const life = computeLife({ birth: { y: 1981, m: 12, d: 23 }, sex: 'm', today: { y: 2026, m: 12, d: 3 } });
  assert.equal(life.age, 44);
  assert.equal(life.remainingYears, 35.77);
  // 23.12.2025 + round(35,77 × 365,2425) = 13.065 Tage
  assert.deepEqual(life.death, { y: 2061, m: 9, d: 30 });
  assert.equal(life.livedDays, 16417);
  assert.equal(life.livedDays + life.aheadDays, life.totalDays);
});

test('Poster zeichnet genau einen Punkt je Tag', () => {
  const life = computeLife({ birth: { y: 1990, m: 2, d: 28 }, sex: 'w', today: { y: 2026, m: 12, d: 3 } });
  const fontData = Object.fromEntries(
    FONT_NAMES.map((n) => [n, fs.readFileSync(new URL(`../public/fonts/${n}.ttf`, import.meta.url)).toString('base64')]),
  );
  const poster = buildPoster({ name: 'Test', life, measure: createMeasurer(fontData) });
  assert.equal(poster.filled.length, life.livedDays);
  assert.equal(poster.open.length, life.aheadDays);
});

test('Ungültige Eingaben', () => {
  assert.equal(parseIsoDate('2026-02-30'), null);
  assert.throws(() => computeLife({ birth: { y: 2030, m: 1, d: 1 }, sex: 'm', today: { y: 2026, m: 1, d: 1 } }));
  assert.throws(() => computeLife({ birth: { y: 1990, m: 1, d: 1 }, sex: 'x', today: { y: 2026, m: 1, d: 1 } }));
});

test('Über 100 Jahre gilt der Tafelwert für 100', () => {
  const life = computeLife({ birth: { y: 1922, m: 5, d: 1 }, sex: 'w', today: { y: 2026, m: 12, d: 3 } });
  assert.equal(life.age, 104);
  assert.equal(life.remainingYears, LIFE_TABLE.w[100]);
  assert.ok(life.deathT > life.todayT);
});

test('Namen werden auf die eingebetteten Schriftzeichen abgebildet', () => {
  assert.equal(toPrintableText('Łukasz Müller-Øberg'), 'Łukasz Müller-Øberg');
  assert.equal(toPrintableText('Đặng Thị'), 'Đang Thi');
  assert.equal(toPrintableText('  Anna   Lena '), 'Anna Lena');
});
