const STORAGE_KEY = 'meteoscope-daily-usage-v1';
const TABS = new Set(['amedas', 'warnings', 'radar', 'typhoon', 'earthquake']);
const pending = new Set();

export async function trackDailyTab(tab) {
  if (!TABS.has(tab) || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  try {
    const day = new Date().toISOString().slice(0, 10);
    let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!state || state.day !== day || !/^[a-f0-9]{32}$/u.test(state.visitor)) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      state = { day, visitor: [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join(''), tabs: [] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    const key = `${day}:${tab}`;
    if (state.tabs.includes(tab) || pending.has(key)) return;
    pending.add(key);
    try {
      const base = location.hostname.endsWith('.github.io') ? 'https://meteoscope.pages.dev' : '';
      const response = await fetch(`${base}/api/daily-usage`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitor: state.visitor, tab }), keepalive: true });
      if (!response.ok) return;
      const latest = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (latest?.day === day && latest.visitor === state.visitor) {
        latest.tabs = [...new Set([...latest.tabs, tab])];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
      }
    } finally { pending.delete(key); }
  } catch { /* Tracking must never interrupt the app. */ }
}
