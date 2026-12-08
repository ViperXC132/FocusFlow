const pad = (value) => String(value).padStart(2, '0');

export function parseTaskInput(input, now = new Date()) {
  const original = input.trim();
  if (!original) return null;

  let text = original;
  const due = new Date(now);
  due.setSeconds(0, 0);
  due.setMinutes(0);
  due.setHours(due.getHours() + 1);

  let hasExplicitDate = false;
  const lower = text.toLowerCase();

  if (/\btomorrow\b/.test(lower)) {
    due.setDate(due.getDate() + 1);
    hasExplicitDate = true;
    text = text.replace(/\btomorrow\b/i, '');
  } else if (/\btoday\b/.test(lower)) {
    hasExplicitDate = true;
    text = text.replace(/\btoday\b/i, '');
  } else {
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const match = lower.match(/\b(?:next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
    if (match) {
      const target = weekdays.indexOf(match[1]);
      let delta = (target - now.getDay() + 7) % 7;
      if (delta === 0 || /^next\s/.test(match[0])) delta += 7;
      due.setDate(now.getDate() + delta);
      hasExplicitDate = true;
      text = text.replace(match[0], '');
    }
  }

  let timeMatch = lower.match(/\\bat\\s*(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?\\b/) || lower.match(/\\b(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)\\b/);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2] || 0);
    if (timeMatch[3] === 'pm' && hour < 12) hour += 12;
    if (timeMatch[3] === 'am' && hour === 12) hour = 0;
    if (!timeMatch[3] && hour >= 1 && hour <= 7) hour += 12;
    if (!timeMatch[3] && hour >= 1 && hour <= 7) hour += 12;
    due.setHours(hour, minute, 0, 0);
    text = text.replace(timeMatch[0], '');
  } else if (/\bnoon\b/.test(lower)) {
    due.setHours(12, 0, 0, 0);
    text = text.replace(/\b(?:by\s+)?noon\b/i, '');
  } else if (/\bmidnight\b/.test(lower)) {
    due.setHours(0, 0, 0, 0);
    text = text.replace(/\b(?:by\s+)?midnight\b/i, '');
  } else {
    const twentyFourHour = lower.match(/\b(?:at\s*)?(\d{1,2}):(\d{2})\b/);
    if (twentyFourHour) {
      due.setHours(Number(twentyFourHour[1]), Number(twentyFourHour[2]), 0, 0);
      text = text.replace(twentyFourHour[0], '');
    }
  }

  let duration = 30;
  const durationMatch = lower.match(/\b(?:for\s*)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?)\b/);
  if (durationMatch) {
    const amount = Number(durationMatch[1]);
    duration = /h|hour/i.test(durationMatch[2]) ? Math.round(amount * 60) : Math.round(amount);
    text = text.replace(durationMatch[0], '');
  }

  let energy = 'medium';
  if (/\b(low\s+energy|easy|light|quick|simple)\b/i.test(lower)) energy = 'low';
  if (/\b(high\s+energy|deep\s+work|difficult|hard|intense)\b/i.test(lower)) energy = 'high';
  text = text.replace(/\b(low\s+energy|high\s+energy|deep\s+work|easy|light|quick|simple|difficult|hard|intense)\b/ig, '');

  text = text
    .replace(/\b(remind me to|remind me|remember to|schedule|add a task to|add|task:?)\b/ig, '')
    .replace(/\b(by|before)\s+(today|tomorrow)\b/ig, '')
    .replace(/\b(by|on)\b/ig, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.-]+|[\s,.-]+$/g, '')
    .replace(/[.!?]+$/, '')
    .trim();

  if (!text) text = original;
  if (!hasExplicitDate && due < now) due.setDate(due.getDate() + 1);

  return {
    title: text.charAt(0).toUpperCase() + text.slice(1),
    dueAt: due.toISOString(),
    duration,
    energy,
    createdAt: now.toISOString()
  };
}

export function formatDue(value) {
  const date = new Date(value);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (sameDay(date, today)) return 'Today · ' + time;
  if (sameDay(date, tomorrow)) return 'Tomorrow · ' + time;
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ' · ' + time;
}

export function dayKey(value) {
  const date = new Date(value);
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
}