// Pure time math for FlyTime. No DOM, no state — everything here is unit-tested.

/**
 * Parse a 4-digit "HHMM" string into minutes since midnight.
 * Returns null unless the input is exactly 4 digits with HH ≤ 23 and MM ≤ 59.
 */
export function parseHHMM(str) {
  if (typeof str !== 'string' || !/^\d{4}$/.test(str)) return null;
  const h = Number(str.slice(0, 2));
  const m = Number(str.slice(2, 4));
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Duration in minutes from `from` to `to` (both minutes since midnight),
 * wrapping past midnight: an end time earlier than the start is read as
 * belonging to the next day. Equal times mean 0, not 24 h.
 */
export function diffMinutes(from, to) {
  const d = to - from;
  return d < 0 ? d + 24 * 60 : d;
}

/** Format a duration in minutes as "H:MM". */
export function fmtHM(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

/**
 * Format a duration in minutes as decimal hours rounded to the nearest tenth
 * (logbook convention: 6 min = 0.1, half-up).
 */
export function fmtDecimal(min) {
  return (Math.round(min / 6) / 10).toFixed(1);
}

export const FIELDS = ['start', 'takeoff', 'landing', 'off'];

/**
 * Derive results from the four raw HHMM entry buffers.
 * parsed[f]: number = valid, null = complete but invalid, undefined = incomplete
 * (0 is a valid value — midnight — so consumers must test against null/undefined,
 * never truthiness). flight/block are minutes, or null while their pair isn't valid.
 * incoherent flags an impossible ordering (e.g. T/O before Start): for a correctly
 * ordered flight, taxi-out + flight + taxi-in always telescopes to exactly block,
 * while any out-of-order pair inflates the sum by a spurious day wrap.
 */
export function computeTimes(buffers) {
  const parsed = {};
  for (const f of FIELDS) {
    const buf = buffers[f] ?? '';
    parsed[f] = buf.length === 4 ? parseHHMM(buf) : undefined;
  }
  const flight =
    parsed.takeoff != null && parsed.landing != null
      ? diffMinutes(parsed.takeoff, parsed.landing)
      : null;
  const block =
    parsed.start != null && parsed.off != null ? diffMinutes(parsed.start, parsed.off) : null;
  const incoherent =
    FIELDS.every((f) => parsed[f] != null) &&
    diffMinutes(parsed.start, parsed.takeoff) + flight + diffMinutes(parsed.landing, parsed.off) !==
      block;
  return { parsed, flight, block, incoherent };
}
