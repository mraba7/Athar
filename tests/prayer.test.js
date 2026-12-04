import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Asia/Riyadh';
const { prayerTimes, prayerSlot, currentPrayer } = await import('../web/src/prayer.js');
const { placeOf, flag, SA_CITIES } = await import('../web/src/place.js');

const hm = d => d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit' });
const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const near = (got, want, tol = 3) => assert.ok(Math.abs(mins(hm(got)) - mins(want)) <= tol, `${hm(got)} vs ${want}`);

test('Madinah, 4 December 2026, matches the Umm al-Qura times within three minutes', () => {
  const T = prayerTimes(placeOf('Asia/Riyadh', 'المدينة المنورة'), new Date(2026, 11, 4, 12));
  near(T.fajr, '05:26'); near(T.sunrise, '06:50'); near(T.dhuhr, '12:09');
  near(T.asr, '15:12'); near(T.maghrib, '17:32'); near(T.isha, '19:02');
});

test('Isha is ninety minutes after Maghrib in Saudi Arabia, two hours in Ramadan', () => {
  const p = placeOf('Asia/Riyadh', 'جدة'), d = new Date(2026, 11, 4, 12);
  assert.equal((prayerTimes(p, d).isha - prayerTimes(p, d).maghrib) / 6e4, 90);
  assert.equal((prayerTimes(p, d, true).isha - prayerTimes(p, d, true).maghrib) / 6e4, 120);
});

test('far north in summer, Fajr and Isha still exist', () => {
  const T = prayerTimes({ cc: 'NO', lat: 59.91, lng: 10.75 }, new Date(2026, 5, 21, 12));
  for (const k of Object.keys(T)) assert.ok(Number.isFinite(T[k].getTime()), k);
  assert.ok(T.fajr < T.sunrise && T.maghrib < T.isha);
});

test('the slot follows the prayers: after Asr is evening, before Fajr is the night before', () => {
  const p = placeOf('Asia/Riyadh', 'المدينة المنورة'), T = prayerTimes(p, new Date(2026, 11, 4, 12));
  assert.deepEqual(prayerSlot(T, new Date(2026, 11, 4, 15, 30)), { slot: 'evening', prevDay: false });
  assert.equal(prayerSlot(T, new Date(2026, 11, 4, 12, 30)).slot, 'day');
  assert.equal(prayerSlot(T, new Date(2026, 11, 4, 5, 40)).slot, 'fajr');
  assert.equal(prayerSlot(T, new Date(2026, 11, 4, 7, 0)).slot, 'morning');
  assert.equal(prayerSlot(T, new Date(2026, 11, 4, 20, 0)).slot, 'night');
  assert.equal(prayerSlot(T, new Date(2026, 11, 4, 22, 0)).slot, 'sleep');
  assert.deepEqual(prayerSlot(T, new Date(2026, 11, 4, 3, 30)), { slot: 'lastnight', prevDay: true });
  assert.equal(currentPrayer(T, new Date(2026, 11, 4, 16)), 'asr');
  assert.equal(currentPrayer(T, new Date(2026, 11, 4, 4)), 'isha');
});

test('the time zone names the place; Saudi visitors may pick their city', () => {
  assert.deepEqual([placeOf('Asia/Jakarta').cc, placeOf('Asia/Jakarta').city], ['ID', 'جاكرتا']);
  assert.equal(placeOf('Asia/Riyadh').pick, true);
  assert.equal(placeOf('Asia/Riyadh', 'تبوك').city, 'تبوك');
  assert.equal(placeOf('Asia/Riyadh', 'لندن').city, 'الرياض');
  assert.equal(placeOf('Mars/Olympus'), null);
  assert.equal(flag('SA'), '🇸🇦');
  assert.ok(SA_CITIES.length >= 20);
});
