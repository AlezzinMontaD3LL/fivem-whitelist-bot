export function formatDuration(milliseconds) {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60_000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function currentTimeInZone(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());

    const get = (type) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    return { hour: get('hour') % 24, minute: get('minute') };
  } catch {
    const now = new Date();
    return { hour: now.getUTCHours(), minute: now.getUTCMinutes() };
  }
}

export function getNextRestart(restarts = [], timeZone = 'UTC') {
  if (!Array.isArray(restarts)) return null;

  const times = restarts
    .map((value) => {
      const match = /^(\d{1,2}):(\d{2})$/.exec(String(value).trim());
      if (!match) return null;
      const hour = Number(match[1]);
      const minute = Number(match[2]);
      if (hour > 23 || minute > 59) return null;
      return { hour, minute, total: hour * 60 + minute };
    })
    .filter(Boolean)
    .sort((a, b) => a.total - b.total);

  if (!times.length) return null;

  const now = currentTimeInZone(timeZone);
  const current = now.hour * 60 + now.minute;

  let next = times.find((time) => time.total > current);
  let dayOffset = 0;

  if (!next) {
    next = times[0];
    dayOffset = 1;
  }

  const diff = next.total + dayOffset * 1440 - current;
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  const relative = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  const clock = `${String(next.hour).padStart(2, '0')}:${String(next.minute).padStart(2, '0')}`;

  return { label: `en ${relative} (${clock})`, minutes: diff };
}
