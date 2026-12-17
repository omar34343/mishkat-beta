// =====================================================================
//  مشكاة الهدى — الإعدادات المركزية لمصادر البيانات والواجهات البرمجية
//  عدّل هذا الملف وحده لتغيير أي مصدر دون المساس ببقية الكود.
// =====================================================================

export const CONFIG = {
  version: '1.0.0',

  // خطوط مصحف المدينة (QCF4 – مجمع الملك فهد 1441هـ) تُحمَّل من CDN ولا تُعاد استضافتها
  // احتراماً لترخيص الخطوط (الاستخدام لعرض القرآن فقط).
  mushafFontBase: 'https://cdn.jsdelivr.net/npm/quran-qcf4@1.1.0/fonts-woff2/',
  // خط الرسم العثماني (حفص) لعرض النصوص خارج صفحات المصحف
  hafsFontUrl: 'https://cdn.jsdelivr.net/npm/kfgqpc-uthmanic-script-hafs-regular@1.0.0/arabic.otf',

  // ترجمات معاني القرآن (+400 ترجمة بأكثر من 90 لغة)
  translationBase: 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/',
  // التفاسير وأسباب النزول وترجمات المختصر في التفسير
  tafsirBase: 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/',

  // التلاوات: مستوى الآية من EveryAyah، ومستوى السورة من MP3Quran
  everyAyahBase: 'https://everyayah.com/data/',
  mp3QuranApi: 'https://mp3quran.net/api/v3/reciters?language=ar',
  mp3QuranTiming: 'https://mp3quran.net/api/v3/ayat_timing',

  // القرّاء المطلوبون تحديداً
  reciters: [
    { id: 'ayyoub',   name: 'محمد أيوب',              en: 'Muhammad Ayyoub',         ayah: 'Muhammad_Ayyoub_128kbps',  match: ['محمد أيوب'] },
    { id: 'minshawi', name: 'محمد صديق المنشاوي',     en: 'Al-Minshawi (Murattal)',  ayah: 'Minshawy_Murattal_128kbps', match: ['المنشاوي'] },
    { id: 'jaber',    name: 'علي جابر',               en: 'Ali Jaber',               ayah: 'Ali_Jaber_64kbps',          match: ['علي جابر'] },
    // القرافي غير متاح آية آية في EveryAyah؛ نستعمل ملف السورة من MP3Quran مع توقيتات الآيات (read=10914)
    { id: 'qarafi',   name: 'عبد الله القرافي',        en: 'Abdullah Al-Qarafi',      ayah: null, match: ['القرافي'],
      timed: { server: 'https://cdn.mp3quran.net/audio/abdullah-qarafi/r1/', read: 10914 } },
    { id: 'hudhaifi', name: 'علي بن عبد الرحمن الحذيفي', en: 'Ali Al-Hudhaifi',        ayah: 'Hudhaify_128kbps',          match: ['الحذيفي'] },
    // قرّاء إضافيون ذُكروا مع الخيارات في المتطلبات
    { id: 'husary',   name: 'محمود خليل الحصري',       en: 'Al-Husary',               ayah: 'Husary_128kbps',            match: ['الحصري'] },
    { id: 'ajamy',    name: 'أحمد بن علي العجمي',      en: 'Ahmad Al-Ajamy',          ayah: 'ahmed_ibn_ali_al_ajamy_128kbps', match: ['العجمي'] },
  ],

  // وكيل الفتاوى (Cloudflare Worker في مجلد worker/) — ضع رابط النشر هنا
  fatwaProxy: '', // مثال: 'https://mishkat-fatwa.<account>.workers.dev'
  binbazSite: 'https://binbaz.org.sa',

  // تسجيلات المتون بصوت الشيخ بدر التركي: ضع روابط MP3 المرخّصة لكل متن (أو اتركها فارغة)
  // الصيغة: { tuhfa: 'https://.../tuhfa.mp3', jazariyya: '...', shatibiyya: '...' }
  mutunReader: 'بدر التركي',
};
