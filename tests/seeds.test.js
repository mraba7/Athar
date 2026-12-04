import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ar, pad, norm } from '../web/src/util.js';
import { isQ, srcLabel, ayahRef, actLabel, counted, phraseAt, searchSeeds } from '../web/src/seeds.js';
const seeds = JSON.parse(readFileSync(new URL('../web/data/seeds.json', import.meta.url)));
const by = t => seeds.find(s => s.title === t);

test('digits and padding', () => { assert.equal(ar(285), '٢٨٥'); assert.equal(pad(7), '٠٧'); });
test('norm ignores tashkeel and alef forms', () => { assert.equal(norm('أَحَبُّ الأَعْمَالِ'), norm('احب الاعمال')); });
test('labels', () => {
  assert.equal(srcLabel(by('دعاء الكرب')), 'متفق عليه، واللفظ للبخاري');
  assert.equal(srcLabel(by('سيد الاستغفار')), 'رواه البخاري');
  assert.equal(ayahRef(by('طمأنينة القلوب')), '[الرعد: ٢٨]');
  assert.ok(isQ(by('طمأنينة القلوب'))); assert.ok(!isQ(by('لا تغضب')));
});
test('act labels by type', () => {
  assert.equal(actLabel(by('كلمتان خفيفتان')), 'قلها الآن');
  assert.equal(actLabel(by('خواتيم سورة البقرة')), 'اقرأها الآن');
  assert.equal(actLabel(by('صيام الاثنين')), 'سأعمل بها اليوم');
});
test('counter applies to every dhikr and istighfar, not to plain duas', () => {
  assert.ok(counted(by('كلمتان خفيفتان')));        // dhikr, open counter
  assert.ok(counted(by('سيد الاستغفار')));          // istighfar
  assert.ok(counted(by('التسبيح بعد الصلاة')));     // fixed 100
  assert.ok(!counted(by('دعاء الكرب')));
  assert.ok(!counted(by('لا تغضب')));
});
test('tasbih phases', () => {
  const a = by('التسبيح بعد الصلاة').act;
  assert.equal(phraseAt(a, 0), 'سبحان الله'); assert.equal(phraseAt(a, 33), 'الحمد لله');
  assert.equal(phraseAt(a, 66), 'الله أكبر'); assert.match(phraseAt(a, 99), /^لا إله إلا الله/);
});
test('search by word without tashkeel, and by time badge', () => {
  assert.ok(searchSeeds(seeds, 'الكرب', 'all').includes(seeds.indexOf(by('دعاء الكرب'))));
  assert.ok(searchSeeds(seeds, 'الجمعة', 'all').length >= 3);
  assert.deepEqual(searchSeeds(seeds, '', 'آية').length, 9);
});
