// =====================================================================
//  اتجاه القبلة — حساب الدائرة العظمى + بوصلة الجهاز (عند توفرها)
// =====================================================================
import * as adhan from '../../vendor/adhan.esm.min.js';
import { getLocation } from './times.js';
import { $, esc, arNum, toast } from '../core/util.js';
import { t } from '../core/i18n.js';

const KAABA = { lat: 21.4225, lng: 39.8262 };
function distanceKm(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export async function mount(view) {
  let loc = getLocation();
  const bearing = adhan.Qibla(new adhan.Coordinates(loc.lat, loc.lng));
  const dist = distanceKm(loc, KAABA);
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = i * 5, long = a % 30 === 0;
    return `<line x1="150" y1="${long ? 14 : 20}" x2="150" y2="28" stroke="currentColor" stroke-width="${long ? 2 : 1}" transform="rotate(${a} 150 150)"/>`;
  }).join('');
  view.innerHTML = `
  <div class="page-head"><h1>${esc(t('qibla'))}</h1><p>${esc(loc.name)} — المسافة إلى الكعبة المشرفة نحو ${arNum(Math.round(dist).toLocaleString('en'))} كم</p></div>
  <div class="grid two">
    <div class="card" style="text-align:center">
      <div class="compass" id="compass">
        <svg viewBox="0 0 300 300" role="img" aria-label="بوصلة القبلة">
          <g id="dial" style="transition:transform .2s">
            <circle cx="150" cy="150" r="140" fill="var(--surface2)" stroke="var(--line)" stroke-width="2"/>
            <g color="var(--muted)">${ticks}</g>
            <text x="150" y="50" text-anchor="middle" font-size="22" font-weight="700" fill="#c0392b">N</text>
            <text x="255" y="157" text-anchor="middle" font-size="18" fill="var(--muted)">E</text>
            <text x="150" y="262" text-anchor="middle" font-size="18" fill="var(--muted)">S</text>
            <text x="45" y="157" text-anchor="middle" font-size="18" fill="var(--muted)">W</text>
            <g transform="rotate(${bearing} 150 150)">
              <line x1="150" y1="150" x2="150" y2="44" stroke="var(--primary)" stroke-width="6" stroke-linecap="round"/>
              <rect x="136" y="22" width="28" height="28" rx="3" fill="#111" stroke="var(--accent)" stroke-width="3"/>
              <rect x="136" y="29" width="28" height="4" fill="var(--accent)"/>
            </g>
            <circle cx="150" cy="150" r="9" fill="var(--accent)"/>
          </g>
        </svg>
      </div>
      <div class="stat-big">${arNum(bearing.toFixed(1))}°</div>
      <p class="muted">زاوية القبلة من الشمال الجغرافي باتجاه عقارب الساعة</p>
      <div class="row" style="justify-content:center"><button class="btn primary" id="qCompass">تفعيل بوصلة الجهاز</button><a class="btn" href="#times">تغيير المدينة</a></div>
      <p class="small muted" id="qStatus"></p>
    </div>
    <div class="card">
      <h3>طريقة الاستخدام</h3>
      <ol>
        <li>على الهاتف: اضغط «تفعيل بوصلة الجهاز» وضع الهاتف أفقياً بعيداً عن المعادن والمغناطيس؛ سيدور القرص ليشير رمز الكعبة إلى القبلة.</li>
        <li>بلا بوصلة: حدّد الشمال (مثلاً بنجم القطب ليلاً)، ثم انحرف بزاوية <b>${arNum(bearing.toFixed(0))}°</b> باتجاه عقارب الساعة.</li>
        <li>معايرة البوصلة: حرّك الهاتف على شكل الرقم 8 عدة مرات إن بدا الاتجاه متذبذباً.</li>
      </ol>
      <h3>طريقة الشمس (تعامد الشمس على الكعبة)</h3>
      <p>تتعامد الشمس على الكعبة مرتين في السنة تقريباً: يوم <b>27 أو 28 مايو</b> الساعة <b>12:18</b>، ويوم <b>15 أو 16 يوليو</b> الساعة <b>12:27</b> بتوقيت مكة المكرمة. في تلك اللحظة يكون ظل أي عمود قائم على عكس اتجاه القبلة، في البلدان التي تكون الشمس فيها فوق الأفق.</p>
      <div class="note">الاجتهاد في تحديد القبلة كافٍ شرعاً لمن تعذّر عليه اليقين، ومن صلى باجتهاد ثم تبيّن له الخطأ فصلاته صحيحة ويتحوّل إلى القبلة متى علم.</div>
    </div>
  </div>`;

  const dial = $('#dial');
  const onOri = (e) => {
    let heading = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
    if (heading == null) return;
    dial.style.transform = `rotate(${-heading}deg)`;
    dial.style.transformOrigin = '150px 150px';
    const diff = Math.abs(((heading - bearing + 540) % 360) - 180);
    $('#qStatus').textContent = diff < 4 ? '✓ أنت تتجه إلى القبلة' : `اتجاه الجهاز: ${Math.round(heading)}°`;
  };
  $('#qCompass').onclick = async () => {
    try {
      if (typeof DeviceOrientationEvent?.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== 'granted') return toast('لم يُمنح إذن البوصلة');
      }
      addEventListener('deviceorientationabsolute', onOri);
      addEventListener('deviceorientation', onOri);
      $('#qStatus').textContent = 'حرّك الجهاز ببطء…';
    } catch { toast('البوصلة غير متاحة على هذا الجهاز'); }
  };
  return () => { removeEventListener('deviceorientationabsolute', onOri); removeEventListener('deviceorientation', onOri); };
}
