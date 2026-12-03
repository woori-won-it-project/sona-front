/**
 * 서버 시각을 한국 시간 부분으로 나눈다 (sona-front #113, sona-server #136).
 * 서버는 시간대를 붙여 보낸다 (운영은 UTC 라 `...Z`). 시간대가 있으면 한국 시간(Asia/Seoul)으로 바꾸고,
 * 예전 응답처럼 시간대가 없으면 적힌 그대로 읽는다.
 */
const pattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

const kst = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function kstParts(value) {
  const match = pattern.exec(value ?? '');
  if (!match) return null;
  if (!match[7]) {
    const [, year, month, day, hour, minute] = match;
    return { year, month, day, hour, minute };
  }
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  const parts = Object.fromEntries(
    kst.formatToParts(time).map(({ type, value: part }) => [type, part]),
  );
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
  };
}

/** 2026-12-03 (한국 날짜) */
export function kstDate(value) {
  const parts = kstParts(value);
  return parts ? `${parts.year}-${parts.month}-${parts.day}` : null;
}
