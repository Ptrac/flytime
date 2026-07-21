import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHHMM, diffMinutes, fmtHM, fmtDecimal, computeTimes } from './flighttime.js';

test('parseHHMM: valid times', () => {
  assert.equal(parseHHMM('0000'), 0);
  assert.equal(parseHHMM('0001'), 1);
  assert.equal(parseHHMM('1235'), 12 * 60 + 35);
  assert.equal(parseHHMM('2359'), 23 * 60 + 59);
});

test('parseHHMM: out-of-range fields', () => {
  assert.equal(parseHHMM('2400'), null);
  assert.equal(parseHHMM('2360'), null);
  assert.equal(parseHHMM('0060'), null);
  assert.equal(parseHHMM('9999'), null);
});

test('parseHHMM: malformed input', () => {
  assert.equal(parseHHMM(''), null);
  assert.equal(parseHHMM('123'), null);
  assert.equal(parseHHMM('12345'), null);
  assert.equal(parseHHMM('12:35'), null);
  assert.equal(parseHHMM('ab12'), null);
  assert.equal(parseHHMM(1235), null);
  assert.equal(parseHHMM(null), null);
  assert.equal(parseHHMM(undefined), null);
});

test('parseHHMM: every valid HHMM round-trips', () => {
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m++) {
      const s = String(h).padStart(2, '0') + String(m).padStart(2, '0');
      assert.equal(parseHHMM(s), h * 60 + m, s);
    }
  }
});

test('diffMinutes: same-day spans', () => {
  assert.equal(diffMinutes(parseHHMM('1000'), parseHHMM('1147')), 107);
  assert.equal(diffMinutes(parseHHMM('0000'), parseHHMM('2359')), 1439);
  assert.equal(diffMinutes(parseHHMM('1200'), parseHHMM('1200')), 0);
});

test('diffMinutes: crossing midnight', () => {
  assert.equal(diffMinutes(parseHHMM('2330'), parseHHMM('0115')), 105);
  assert.equal(diffMinutes(parseHHMM('2359'), parseHHMM('0001')), 2);
  assert.equal(diffMinutes(parseHHMM('0001'), parseHHMM('0000')), 1439);
  assert.equal(diffMinutes(0, 0), 0); // equal times at exactly midnight, doubly falsy
});

test('computeTimes: zero paths — all-0000 input is valid, not placeholders', () => {
  const r = computeTimes({ start: '0000', takeoff: '0000', landing: '0000', off: '0000' });
  assert.equal(r.flight, 0);
  assert.equal(r.block, 0);
  assert.equal(r.incoherent, false);
});

test('computeTimes: midnight values flow through the null-guards', () => {
  const r = computeTimes({ start: '0000', takeoff: '0000', landing: '0001', off: '0001' });
  assert.equal(r.flight, 1);
  assert.equal(r.block, 1);
  assert.equal(r.incoherent, false);
});

test('computeTimes: tri-state parsed values', () => {
  const r = computeTimes({ start: '12', takeoff: '2400', landing: '1130', off: '' });
  assert.equal(r.parsed.start, undefined); // incomplete
  assert.equal(r.parsed.takeoff, null); // complete but invalid
  assert.equal(r.parsed.landing, 11 * 60 + 30);
  assert.equal(r.parsed.off, undefined);
  assert.equal(r.flight, null);
  assert.equal(r.block, null);
  assert.equal(r.incoherent, false);
});

test('computeTimes: coherent overnight flight raises no warning', () => {
  const r = computeTimes({ start: '2300', takeoff: '2320', landing: '0010', off: '0020' });
  assert.equal(r.flight, 50);
  assert.equal(r.block, 80);
  assert.equal(r.incoherent, false);
});

test('computeTimes: T/O before Start is flagged even when flight fits in block', () => {
  const r = computeTimes({ start: '1200', takeoff: '1100', landing: '1130', off: '1230' });
  assert.equal(r.flight, 30);
  assert.equal(r.block, 30);
  assert.equal(r.incoherent, true);
});

test('computeTimes: flight longer than block is flagged', () => {
  const r = computeTimes({ start: '1000', takeoff: '0900', landing: '1000', off: '1030' });
  assert.equal(r.flight, 60);
  assert.equal(r.block, 30);
  assert.equal(r.incoherent, true);
});

test('fmtHM', () => {
  assert.equal(fmtHM(0), '0:00');
  assert.equal(fmtHM(5), '0:05');
  assert.equal(fmtHM(60), '1:00');
  assert.equal(fmtHM(107), '1:47');
  assert.equal(fmtHM(1439), '23:59');
});

test('fmtDecimal: tenths, half-up (6 min = 0.1)', () => {
  assert.equal(fmtDecimal(0), '0.0');
  assert.equal(fmtDecimal(2), '0.0');   // 0.033 h → 0.0
  assert.equal(fmtDecimal(3), '0.1');   // exactly half a tenth → rounds up
  assert.equal(fmtDecimal(6), '0.1');
  assert.equal(fmtDecimal(33), '0.6');  // 5.5 tenths → 6
  assert.equal(fmtDecimal(57), '1.0');  // 9.5 tenths → 10
  assert.equal(fmtDecimal(107), '1.8'); // 1 h 47
  assert.equal(fmtDecimal(600), '10.0');
  assert.equal(fmtDecimal(1439), '24.0');
});
