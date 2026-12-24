// fast-json-patch site: copy buttons and npm download numbers.
// Writes text with textContent only; no HTML strings.

document.querySelectorAll('button[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    const source = document.getElementById(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Press Ctrl+C';
      getSelection().selectAllChildren(source);
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 2000);
  });
});

const API = 'https://api.npmjs.org/downloads';
const PACKAGE = 'fast-json-patch';
// The maintenance revival started in October 2026; growth is measured
// against the last month before it
const BASELINE = '2026-09';

const formatInt = (n) => n.toLocaleString('en-US');

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

// Falls back to the README's shields.io badge if npm can't be reached
function showBadge(target) {
  const img = document.createElement('img');
  img.src = 'https://img.shields.io/npm/dm/fast-json-patch.svg';
  img.alt = 'npm downloads per month';
  img.height = 20;
  target.replaceChildren(img);
}

// Sums daily downloads into whole calendar months, dropping partial ones
function monthlyTotals(days) {
  const totals = new Map();
  for (const { day, downloads } of days) {
    const month = day.slice(0, 7);
    totals.set(month, (totals.get(month) ?? 0) + downloads);
  }
  const first = days[0]?.day;
  const last = days[days.length - 1]?.day;
  if (first && !first.endsWith('-01')) totals.delete(first.slice(0, 7));
  if (last) {
    const next = new Date(`${last}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    if (next.getUTCDate() !== 1) totals.delete(last.slice(0, 7));
  }
  return [...totals];
}

// "up 12% since September": the last whole month against the baseline month.
// Says nothing if there's no growth to report
async function growth() {
  const { downloads: days } = await getJson(`${API}/range/last-year/${PACKAGE}`);
  const months = monthlyTotals(days);
  const base = months.find(([month]) => month === BASELINE)?.[1];
  const [latestMonth, latest] = months[months.length - 1] ?? [];
  if (!base || !latest || latestMonth <= BASELINE) return '';
  const percent = Math.round((latest / base - 1) * 100);
  return percent > 0 ? `, up ${percent}% since September` : '';
}

async function showDownloads() {
  const target = document.getElementById('downloads');
  if (!target) return;
  let monthly;
  try {
    ({ downloads: monthly } = await getJson(`${API}/point/last-month/${PACKAGE}`));
  } catch {
    showBadge(target);
    return;
  }
  const trend = await growth().catch(() => '');
  target.textContent = `${formatInt(monthly)} a month on npm${trend}`;
}

showDownloads();
