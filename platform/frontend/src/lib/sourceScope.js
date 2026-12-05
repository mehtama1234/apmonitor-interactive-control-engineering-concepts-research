/** Compact, lossless rendering of one-based parsed CSV data-row positions. */
/** @param {number[]} positions */
function formatDataRowPositions(positions) {
  const rows = [...new Set(positions)]
    .filter((row) => Number.isSafeInteger(row) && row > 0)
    .sort((a, b) => a - b);
  if (rows.length === 0) return "none";

  const ranges = [];
  let first = rows[0];
  let last = first;
  for (const row of rows.slice(1)) {
    if (row === last + 1) {
      last = row;
      continue;
    }
    ranges.push(first === last ? String(first) : `${first}–${last}`);
    first = row;
    last = row;
  }
  ranges.push(first === last ? String(first) : `${first}–${last}`);
  return ranges.join(", ");
}

/** Describe whether source time labels can support a trustworthy UTC interval. */
/** @param {string[]} labels @param {number} [expectedCount] */
function describeTimeAxis(labels, expectedCount = labels.length) {
  if (labels.length === 0) return "source time labels are not available";
  if (labels.length !== expectedCount) {
    return `${labels.length} of ${expectedCount} expected source time-axis labels are present; canonical UTC bounds are withheld because labels are missing`;
  }
  const parsed = labels.map(parseOffsetIsoTimestamp);
  if (parsed.some((value) => value === undefined)) {
    return `${labels.length} source time-axis labels are present, but at least one is not an unambiguous offset-aware ISO-8601 timestamp; canonical UTC bounds are unavailable`;
  }
  const instants = parsed;
  if (instants.some((instant, index) => index > 0 && instant <= instants[index - 1])) {
    return `${labels.length} offset-aware ISO-8601 time-axis labels are present, but they are duplicated or out of chronological order; canonical UTC bounds are withheld`;
  }
  return `${labels.length} strictly increasing offset-aware ISO-8601 timestamps; canonical UTC bounds ${new Date(instants[0]).toISOString()} through ${new Date(instants.at(-1)).toISOString()}`;
}

/** @param {string} label @returns {number | undefined} */
function parseOffsetIsoTimestamp(label) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(label);
  if (!match) return undefined;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText = "00", zone] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1] || hour > 23 || minute > 59 || second > 59) return undefined;
  if (zone === "-00:00") return undefined;
  if (zone !== "Z") {
    const zoneHour = Number(zone.slice(1, 3));
    const zoneMinute = Number(zone.slice(4, 6));
    if (zoneHour > 14 || zoneMinute > 59 || (zoneHour === 14 && zoneMinute !== 0)) return undefined;
  }
  const value = Date.parse(label);
  return Number.isFinite(value) ? value : undefined;
}

exports.formatDataRowPositions = formatDataRowPositions;
exports.describeTimeAxis = describeTimeAxis;
exports.parseOffsetIsoTimestamp = parseOffsetIsoTimestamp;
