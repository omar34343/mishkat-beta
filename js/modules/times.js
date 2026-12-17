// =====================================================================
//  مواقيت الصلاة — حساب فلكي دقيق (مكتبة adhan) لكل المدن، مع العدّاد
//  والتاريخ الهجري (أم القرى) والجدول الشهري.
// =====================================================================
import * as adhan from '../../vendor/adhan.esm.min.js';
import { CITIES, METHODS, HANAFI_DEFAULT } from '../data/cities.js';
import { store, $, $$, esc, hijri, greg, toast, arNum } from '../core/util.js';
import { t, lang } from '../core/i18n.js';

const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const methodParams = (m) => ({
  UQ: adhan.CalculationMethod.UmmAlQura, EG: adhan.CalculationMethod.Egyptian, MWL: adhan.CalculationMethod.MuslimWorldLeague,
  KA: adhan.CalculationMethod.Karachi, NA: adhan.CalculationMethod.NorthAmerica, DU: adhan.CalculationMethod.Dubai,
  KW: adhan.CalculationMethod.Kuwait, QA: adhan.CalculationMethod.Qatar, SG: adhan.CalculationMethod.Singapore,
  TR: adhan.CalculationMethod.Turkey, TH: adhan.CalculationMethod.Tehran, MC: adhan.CalculationMethod.MoonsightingCommittee,
}[m] || adhan.CalculationMethod.MuslimWorldLeague)();

export function getLocation() {
  const saved = store.get('location');
  if (saved) return saved;
  const c = CITIES[0];
  return { name: c[0], country: c[2], lat: c[3], lng: c[4], tz: c[5], method: c[6], hanafi: false };
}
const saveLocation = (l) => store.set('location', l);

export function compute(loc, date = new Date()) {
  const params = methodParams(loc.method);
  params.madhab = loc.hanafi ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  if (Math.abs(loc.lat) > 48) params.highLatitudeRule = adhan.HighLatitudeRule.recommended(new adhan.Coordinates(loc.lat, loc.lng));
  // نحسب بحسب تاريخ المدينة المحلي لا تاريخ الجهاز
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: loc.tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const g = (k) => +parts.find(p => p.type === k).value;
  const d = new Date(g('year'), g('month') - 1, g('day'));
  return new adhan.PrayerTimes(new adhan.Coordinates(loc.lat, loc.lng), d, params);
}
export const fmt = (d, tz) => new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-SA-u-nu-arab' : lang(), { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(d);

function nextOf(loc, now = new Date()) {
  const pt = compute(loc, now);
  for (const k of KEYS) if (k !== 'sunrise' && pt[k] > now) return { key: k, at: pt[k] };
  const tm = compute(loc, new Date(now.getTime() + 86400000));
  return { key: 'fajr', at: tm.fajr };
}
const leftStr = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  return [h, m, ss].map(v => String(v).padStart(2, '0')).join(':');
};

export function nextPrayerSummary() {
  const loc = getLocation();
  const n = nextOf(loc);
  return { name: t(n.key), time: fmt(n.at, loc.tz), city: loc.name, left: leftStr(n.at - new Date()) };
}

export async function mount(view) {
  let loc = getLocation();
  let timer;
  const countries = [...new Set(CITIES.map(c => c[2]))];

  function render() {
    const pt = compute(loc);
    const nx = nextOf(loc);
    const l = lang();
    view.innerHTML = `
    <div class="page-head"><h1>${esc(t('times'))}</h1><p>${esc(hijri(new Date(), l === 'ar' ? 'ar-SA' : l))} — ${esc(greg(new Date(), l))}</p></div>
    <div class="grid two">
      <div class="card">
        <div class="muted">${esc(t('nextPrayer'))}: <b>${esc(t(nx.key))}</b> — ${esc(fmt(nx.at, loc.tz))}</div>
        <div class="countdown" id="cd">${leftStr(nx.at - new Date())}</div>
        <div class="muted small">${esc(loc.name)}، ${esc(loc.country || '')} • ${esc(METHODS[loc.method] || '')} • ${loc.hanafi ? 'العصر: حنفي' : 'العصر: الجمهور'}</div>
      </div>
      <div class="card">
        <div class="row">
          <select id="tCountry" style="flex:1">${countries.map(c => `<option ${c === loc.country ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          <select id="tCity" style="flex:1"></select>
        </div>
        <div class="row" style="margin-top:8px">
          <input type="search" id="tFind" placeholder="ابحث عن مدينة…" style="flex:1">
          <button class="btn" id="tLocate">⌖ ${esc(t('locate'))}</button>
        </div>
        <div class="row" style="margin-top:8px">
          <select id="tMethod" style="flex:1">${Object.entries(METHODS).map(([k, v]) => `<option value="${k}" ${k === loc.method ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
          <label class="row small"><input type="checkbox" id="tHanafi" ${loc.hanafi ? 'checked' : ''}> عصر حنفي</label>
        </div>
      </div>
    </div>
    <div class="times-grid" style="margin-top:14px">
      ${KEYS.map(k => `<div class="ptime ${k === nx.key ? 'next' : ''}"><span>${esc(t(k))}</span><b>${esc(fmt(pt[k], loc.tz))}</b></div>`).join('')}
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="card"><h3>أوقات مستحبة</h3><ul class="list">
        <li>ثلث الليل الأخير يبدأ: <b>${esc(fmt(new adhan.SunnahTimes(pt).lastThirdOfTheNight, loc.tz))}</b></li>
        <li>منتصف الليل الشرعي: <b>${esc(fmt(new adhan.SunnahTimes(pt).middleOfTheNight, loc.tz))}</b></li>
        <li>وقت الضحى: بعد الشروق بنحو ربع ساعة حتى قبيل الظهر بعشر دقائق.</li></ul></div>
      <div class="card"><h3>${esc(t('qibla'))}</h3><p>اتجاه القبلة من ${esc(loc.name)}: <b>${arNum(adhan.Qibla(new adhan.Coordinates(loc.lat, loc.lng)).toFixed(1))}°</b> من الشمال الجغرافي باتجاه عقارب الساعة.</p><a class="btn" href="#qibla">${esc(t('qibla'))} ←</a></div>
    </div>
    <h2 style="margin-top:22px">جدول الشهر</h2>
    <div class="scroll card"><table><thead><tr><th>اليوم</th><th>الهجري</th>${KEYS.map(k => `<th>${esc(t(k))}</th>`).join('')}</tr></thead><tbody id="tMonth"></tbody></table></div>
    <p class="small muted">الحساب فلكي وفق الطريقة المختارة؛ قد تختلف دقيقة أو دقيقتان عن تقويم الجهات الرسمية المحلية، فالمعتمد إعلان الجهة الرسمية في بلدك.</p>`;

    const fillCities = (country) => {
      const list = CITIES.filter(c => c[2] === country);
      $('#tCity').innerHTML = list.map(c => `<option ${c[0] === loc.name ? 'selected' : ''}>${esc(c[0])}</option>`).join('');
    };
    fillCities(loc.country);
    $('#tCountry').onchange = e => { fillCities(e.target.value); setCity(CITIES.find(c => c[2] === e.target.value)); };
    $('#tCity').onchange = e => setCity(CITIES.find(c => c[0] === e.target.value));
    $('#tFind').onchange = e => {
      const q = e.target.value.trim().toLowerCase();
      const c = CITIES.find(c => c[0].includes(q) || c[1].toLowerCase().includes(q));
      c ? setCity(c) : toast('لم يُعثر على المدينة');
    };
    $('#tMethod').onchange = e => { loc.method = e.target.value; saveLocation(loc); render(); };
    $('#tHanafi').onchange = e => { loc.hanafi = e.target.checked; saveLocation(loc); render(); };
    $('#tLocate').onclick = locate;

    // الجدول الشهري
    const now = new Date(), y = now.getFullYear(), m = now.getMonth();
    const days = new Date(y, m + 1, 0).getDate();
    let rows = '';
    for (let d = 1; d <= days; d++) {
      const date = new Date(y, m, d, 12);
      const p = compute(loc, date);
      rows += `<tr ${d === now.getDate() ? 'style="background:var(--surface2);font-weight:700"' : ''}><td>${arNum(d)}</td><td class="small">${esc(hijri(date, 'ar-SA'))}</td>${KEYS.map(k => `<td>${esc(fmt(p[k], loc.tz))}</td>`).join('')}</tr>`;
    }
    $('#tMonth').innerHTML = rows;

    clearInterval(timer);
    timer = setInterval(() => {
      const el = $('#cd'); if (!el) return clearInterval(timer);
      const left = nx.at - new Date();
      if (left <= 0) return render();
      el.textContent = leftStr(left);
    }, 1000);
  }

  function setCity(c) {
    loc = { name: c[0], country: c[2], lat: c[3], lng: c[4], tz: c[5], method: c[6], hanafi: HANAFI_DEFAULT.includes(c[2]) };
    saveLocation(loc); render();
  }

  function locate() {
    if (!navigator.geolocation) return toast('المتصفح لا يدعم تحديد الموقع');
    navigator.geolocation.getCurrentPosition(p => {
      const { latitude: lat, longitude: lng } = p.coords;
      // أقرب مدينة معروفة لاقتباس طريقة الحساب
      let best = CITIES[0], bd = 1e9;
      for (const c of CITIES) { const d = (c[3] - lat) ** 2 + (c[4] - lng) ** 2; if (d < bd) { bd = d; best = c; } }
      loc = { name: bd < 0.5 ? best[0] : `موقعي (${lat.toFixed(2)}، ${lng.toFixed(2)})`, country: best[2], lat, lng,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone, method: best[6], hanafi: HANAFI_DEFAULT.includes(best[2]) };
      saveLocation(loc); render(); toast('تم تحديد موقعك');
    }, () => toast('تعذّر الوصول إلى الموقع — اختر مدينتك يدوياً'), { enableHighAccuracy: true, timeout: 10000 });
  }

  render();
  return () => clearInterval(timer);
}
