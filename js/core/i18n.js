// =====================================================================
//  نظام تعدد اللغات — مفاتيح موحّدة + قيم لكل لغة بنفس الترتيب
//  لإضافة لغة: أضف سطراً في LANGS وقائمة قيم في VALUES بنفس ترتيب KEYS.
// =====================================================================

export const LANGS = [
  // code, native name, dir, Quran translation edition (fawazahmed0), tafsir translation (spa5k)
  { code: 'ar', name: 'العربية',     dir: 'rtl', qt: null,                         tf: null },
  { code: 'en', name: 'English',     dir: 'ltr', qt: 'eng-ummmuhammad',            tf: 'en-tafsir-al-mukhtasar' },
  { code: 'fr', name: 'Français',    dir: 'ltr', qt: 'fra-muhammadhamidul',        tf: 'french-mokhtasar' },
  { code: 'es', name: 'Español',     dir: 'ltr', qt: 'spa-muhammadisagarc',        tf: null },
  { code: 'tr', name: 'Türkçe',      dir: 'ltr', qt: 'tur-diyanetisleri',          tf: 'turkish-mokhtasar' },
  { code: 'ur', name: 'اردو',        dir: 'rtl', qt: 'urd-fatehmuhammadja',        tf: 'ur-tafsir-as-saadi-urdu' },
  { code: 'id', name: 'Indonesia',   dir: 'ltr', qt: 'ind-indonesianislam',        tf: 'indonesian-mokhtasar' },
  { code: 'ms', name: 'Melayu',      dir: 'ltr', qt: 'msa-abdullahmuhamma',       tf: null },
  { code: 'fa', name: 'فارسی',       dir: 'rtl', qt: 'fas-hussainansarian',        tf: 'persian-mokhtasar' },
  { code: 'ru', name: 'Русский',     dir: 'ltr', qt: 'rus-elmirkuliev',            tf: 'russian-mokhtasar' },
  { code: 'bn', name: 'বাংলা',        dir: 'ltr', qt: 'ben-muhiuddinkhan',          tf: 'bengali-mokhtasar' },
  { code: 'ha', name: 'Hausa',       dir: 'ltr', qt: 'hau-abubakarmahmoud',      tf: null },
  { code: 'sw', name: 'Kiswahili',   dir: 'ltr', qt: 'swa-alimuhsinalbarw',      tf: null },
  { code: 'de', name: 'Deutsch',     dir: 'ltr', qt: 'deu-frankbubenheima',       tf: null },
  { code: 'pt', name: 'Português',   dir: 'ltr', qt: 'por-samirelhayek',           tf: null },
];

const KEYS = [
  'appName', 'tagline', 'home', 'mushaf', 'mutun', 'salah', 'hajj', 'sim3d', 'times', 'qibla',
  'test', 'fatwa', 'azkar', 'zakat', 'hadith', 'khatma', 'settings', 'language', 'uiFont', 'quranFont',
  'theme', 'tDay', 'tWarm', 'tEmerald', 'tGold', 'tCustom', 'primary', 'accent', 'background', 'reset',
  'search', 'play', 'pause', 'next', 'prev', 'close', 'loading', 'offlineNote', 'page', 'surah',
  'juz', 'ayah', 'tafsir', 'translation', 'asbab', 'reciter', 'repeat', 'from', 'to', 'download',
  'focus', 'welcomeDua', 'source', 'start', 'score', 'questions', 'nextPrayer', 'fajr', 'sunrise', 'dhuhr',
  'asr', 'maghrib', 'isha', 'city', 'locate', 'method', 'qiblaDir', 'count', 'done', 'today',
  'progress', 'contentArNote', 'explore', 'more',
];

const VALUES = {
  ar: ['مشكاة الهدى', 'منصة إسلامية موثوقة للقرآن والسنة والعبادات', 'الرئيسية', 'المصحف الشريف', 'المتون العلمية', 'صفة الصلاة', 'العمرة والحج', 'المحاكاة ثلاثية الأبعاد', 'مواقيت الصلاة', 'اتجاه القبلة',
    'اختبار الحفظ', 'الفتاوى', 'الأذكار', 'حاسبة الزكاة', 'المكتبة الحديثية', 'مخطط الختمة', 'الإعدادات', 'اللغة', 'خط الواجهة', 'خط النصوص القرآنية',
    'سمة الألوان', 'نهاري', 'ليلي دافئ', 'أخضر زمردي', 'ذهبي تراثي', 'مخصص', 'اللون الرئيسي', 'اللون الثانوي', 'لون الخلفية', 'استعادة الافتراضي',
    'بحث', 'تشغيل', 'إيقاف مؤقت', 'التالي', 'السابق', 'إغلاق', 'جارٍ التحميل…', 'هذه الميزة تحتاج اتصالاً بالإنترنت', 'صفحة', 'سورة',
    'جزء', 'آية', 'التفسير', 'الترجمة', 'أسباب النزول', 'القارئ', 'تكرار', 'من', 'إلى', 'تحميل',
    'وضع التركيز', 'دعاء اليوم', 'المصدر', 'ابدأ', 'النتيجة', 'الأسئلة', 'الصلاة القادمة', 'الفجر', 'الشروق', 'الظهر',
    'العصر', 'المغرب', 'العشاء', 'المدينة', 'تحديد موقعي', 'طريقة الحساب', 'اتجاه القبلة', 'العدد', 'تم', 'اليوم',
    'التقدم', 'المحتوى الشرعي التفصيلي باللغة العربية', 'استكشف', 'المزيد'],
  en: ['Mishkat Al-Huda', 'A trusted Islamic platform for Quran, Sunnah and worship', 'Home', 'The Holy Quran', 'Classical Texts', 'Prayer Guide', 'Umrah & Hajj', '3D Simulation', 'Prayer Times', 'Qibla Direction',
    'Memorization Test', 'Fatwas', 'Adhkar', 'Zakat Calculator', 'Hadith Library', 'Khatmah Planner', 'Settings', 'Language', 'Interface font', 'Quranic text font',
    'Color theme', 'Day', 'Warm night', 'Emerald', 'Heritage gold', 'Custom', 'Primary color', 'Accent color', 'Background', 'Reset to default',
    'Search', 'Play', 'Pause', 'Next', 'Previous', 'Close', 'Loading…', 'This feature needs an internet connection', 'Page', 'Surah',
    'Juz', 'Ayah', 'Tafsir', 'Translation', 'Reasons of revelation', 'Reciter', 'Repeat', 'From', 'To', 'Download',
    'Focus mode', 'Supplication of the day', 'Source', 'Start', 'Score', 'Questions', 'Next prayer', 'Fajr', 'Sunrise', 'Dhuhr',
    'Asr', 'Maghrib', 'Isha', 'City', 'Use my location', 'Calculation method', 'Qibla direction', 'Count', 'Done', 'Today',
    'Progress', 'Detailed religious content is in Arabic', 'Explore', 'More'],
  fr: ['Mishkat Al-Huda', 'Une plateforme islamique fiable pour le Coran, la Sunna et l’adoration', 'Accueil', 'Le Saint Coran', 'Textes classiques', 'La prière', 'Omra et Hajj', 'Simulation 3D', 'Horaires de prière', 'Direction de la Qibla',
    'Test de mémorisation', 'Fatwas', 'Invocations', 'Calcul de la Zakat', 'Bibliothèque de hadiths', 'Plan de lecture', 'Paramètres', 'Langue', 'Police de l’interface', 'Police du texte coranique',
    'Thème', 'Jour', 'Nuit chaude', 'Émeraude', 'Or patrimonial', 'Personnalisé', 'Couleur principale', 'Couleur d’accent', 'Arrière-plan', 'Réinitialiser',
    'Rechercher', 'Lire', 'Pause', 'Suivant', 'Précédent', 'Fermer', 'Chargement…', 'Cette fonction nécessite Internet', 'Page', 'Sourate',
    'Juz', 'Verset', 'Exégèse', 'Traduction', 'Circonstances de révélation', 'Récitateur', 'Répéter', 'De', 'À', 'Télécharger',
    'Mode concentration', 'Invocation du jour', 'Source', 'Commencer', 'Score', 'Questions', 'Prochaine prière', 'Fajr', 'Lever du soleil', 'Dhuhr',
    'Asr', 'Maghrib', 'Isha', 'Ville', 'Ma position', 'Méthode de calcul', 'Direction de la Qibla', 'Nombre', 'Terminé', 'Aujourd’hui',
    'Progression', 'Le contenu religieux détaillé est en arabe', 'Explorer', 'Plus'],
  es: ['Mishkat Al-Huda', 'Una plataforma islámica fiable para el Corán, la Sunna y la adoración', 'Inicio', 'El Sagrado Corán', 'Textos clásicos', 'La oración', 'Umrah y Hajj', 'Simulación 3D', 'Horarios de oración', 'Dirección de la Qibla',
    'Prueba de memorización', 'Fatwas', 'Súplicas', 'Calculadora de Zakat', 'Biblioteca de hadices', 'Plan de lectura', 'Ajustes', 'Idioma', 'Fuente de la interfaz', 'Fuente del texto coránico',
    'Tema', 'Día', 'Noche cálida', 'Esmeralda', 'Oro tradicional', 'Personalizado', 'Color principal', 'Color de acento', 'Fondo', 'Restablecer',
    'Buscar', 'Reproducir', 'Pausa', 'Siguiente', 'Anterior', 'Cerrar', 'Cargando…', 'Esta función necesita Internet', 'Página', 'Sura',
    'Yuz', 'Aleya', 'Exégesis', 'Traducción', 'Causas de la revelación', 'Recitador', 'Repetir', 'Desde', 'Hasta', 'Descargar',
    'Modo concentración', 'Súplica del día', 'Fuente', 'Empezar', 'Puntuación', 'Preguntas', 'Próxima oración', 'Fajr', 'Amanecer', 'Dhuhr',
    'Asr', 'Maghrib', 'Isha', 'Ciudad', 'Mi ubicación', 'Método de cálculo', 'Dirección de la Qibla', 'Cantidad', 'Hecho', 'Hoy',
    'Progreso', 'El contenido religioso detallado está en árabe', 'Explorar', 'Más'],
  tr: ['Mişkâtü’l-Hüdâ', 'Kur’an, Sünnet ve ibadet için güvenilir İslami platform', 'Ana sayfa', 'Kur’an-ı Kerim', 'Klasik metinler', 'Namaz rehberi', 'Umre ve Hac', '3B Simülasyon', 'Namaz vakitleri', 'Kıble yönü',
    'Hafızlık testi', 'Fetvalar', 'Zikirler', 'Zekât hesaplayıcı', 'Hadis kütüphanesi', 'Hatim planlayıcı', 'Ayarlar', 'Dil', 'Arayüz yazı tipi', 'Kur’an metni yazı tipi',
    'Renk teması', 'Gündüz', 'Sıcak gece', 'Zümrüt', 'Geleneksel altın', 'Özel', 'Ana renk', 'Vurgu rengi', 'Arka plan', 'Varsayılana dön',
    'Ara', 'Oynat', 'Duraklat', 'Sonraki', 'Önceki', 'Kapat', 'Yükleniyor…', 'Bu özellik internet bağlantısı gerektirir', 'Sayfa', 'Sure',
    'Cüz', 'Ayet', 'Tefsir', 'Meal', 'Nüzul sebepleri', 'Kâri', 'Tekrar', 'Başlangıç', 'Bitiş', 'İndir',
    'Odak modu', 'Günün duası', 'Kaynak', 'Başla', 'Puan', 'Sorular', 'Sıradaki namaz', 'İmsak', 'Güneş', 'Öğle',
    'İkindi', 'Akşam', 'Yatsı', 'Şehir', 'Konumumu bul', 'Hesaplama yöntemi', 'Kıble yönü', 'Sayı', 'Tamam', 'Bugün',
    'İlerleme', 'Ayrıntılı dini içerik Arapçadır', 'Keşfet', 'Daha fazla'],
  ur: ['مشکاۃ الہدیٰ', 'قرآن، سنت اور عبادات کے لیے معتبر اسلامی پلیٹ فارم', 'ہوم', 'قرآن مجید', 'علمی متون', 'نماز کا طریقہ', 'عمرہ و حج', 'سہ جہتی مشاہدہ', 'اوقاتِ نماز', 'سمتِ قبلہ',
    'حفظ کا امتحان', 'فتاویٰ', 'اذکار', 'زکوٰۃ کیلکولیٹر', 'حدیث لائبریری', 'ختم کا منصوبہ', 'ترتیبات', 'زبان', 'انٹرفیس فونٹ', 'قرآنی متن کا فونٹ',
    'رنگ تھیم', 'دن', 'گرم رات', 'زمردی', 'روایتی سنہرا', 'حسبِ منشا', 'بنیادی رنگ', 'ثانوی رنگ', 'پس منظر', 'ابتدائی حالت',
    'تلاش', 'چلائیں', 'روکیں', 'اگلا', 'پچھلا', 'بند کریں', 'لوڈ ہو رہا ہے…', 'اس سہولت کے لیے انٹرنیٹ درکار ہے', 'صفحہ', 'سورۃ',
    'پارہ', 'آیت', 'تفسیر', 'ترجمہ', 'اسبابِ نزول', 'قاری', 'تکرار', 'سے', 'تک', 'ڈاؤن لوڈ',
    'توجہ موڈ', 'آج کی دعا', 'ماخذ', 'شروع کریں', 'نتیجہ', 'سوالات', 'اگلی نماز', 'فجر', 'طلوعِ آفتاب', 'ظہر',
    'عصر', 'مغرب', 'عشاء', 'شہر', 'میرا مقام', 'حساب کا طریقہ', 'سمتِ قبلہ', 'تعداد', 'مکمل', 'آج',
    'پیش رفت', 'تفصیلی شرعی مواد عربی میں ہے', 'دریافت کریں', 'مزید'],
  id: ['Misykat Al-Huda', 'Platform Islam tepercaya untuk Al-Qur’an, Sunnah, dan ibadah', 'Beranda', 'Al-Qur’an Al-Karim', 'Matan ilmiah', 'Tata cara salat', 'Umrah & Haji', 'Simulasi 3D', 'Jadwal salat', 'Arah kiblat',
    'Tes hafalan', 'Fatwa', 'Zikir', 'Kalkulator zakat', 'Perpustakaan hadis', 'Perencana khatam', 'Pengaturan', 'Bahasa', 'Huruf antarmuka', 'Huruf teks Al-Qur’an',
    'Tema warna', 'Siang', 'Malam hangat', 'Zamrud', 'Emas klasik', 'Kustom', 'Warna utama', 'Warna aksen', 'Latar belakang', 'Atur ulang',
    'Cari', 'Putar', 'Jeda', 'Berikutnya', 'Sebelumnya', 'Tutup', 'Memuat…', 'Fitur ini memerlukan internet', 'Halaman', 'Surah',
    'Juz', 'Ayat', 'Tafsir', 'Terjemahan', 'Asbabun nuzul', 'Qari', 'Ulangi', 'Dari', 'Sampai', 'Unduh',
    'Mode fokus', 'Doa hari ini', 'Sumber', 'Mulai', 'Nilai', 'Soal', 'Salat berikutnya', 'Subuh', 'Terbit', 'Zuhur',
    'Asar', 'Magrib', 'Isya', 'Kota', 'Lokasi saya', 'Metode perhitungan', 'Arah kiblat', 'Jumlah', 'Selesai', 'Hari ini',
    'Kemajuan', 'Konten syariat terperinci dalam bahasa Arab', 'Jelajahi', 'Lainnya'],
  ms: ['Misykat Al-Huda', 'Platform Islam yang dipercayai untuk al-Quran, Sunnah dan ibadah', 'Laman utama', 'Al-Quran Al-Karim', 'Matan ilmiah', 'Cara solat', 'Umrah & Haji', 'Simulasi 3D', 'Waktu solat', 'Arah kiblat',
    'Ujian hafazan', 'Fatwa', 'Zikir', 'Kalkulator zakat', 'Perpustakaan hadis', 'Perancang khatam', 'Tetapan', 'Bahasa', 'Fon antara muka', 'Fon teks al-Quran',
    'Tema warna', 'Siang', 'Malam hangat', 'Zamrud', 'Emas warisan', 'Tersuai', 'Warna utama', 'Warna aksen', 'Latar', 'Set semula',
    'Cari', 'Main', 'Jeda', 'Seterusnya', 'Sebelumnya', 'Tutup', 'Memuatkan…', 'Ciri ini memerlukan internet', 'Muka surat', 'Surah',
    'Juzuk', 'Ayat', 'Tafsir', 'Terjemahan', 'Asbab al-nuzul', 'Qari', 'Ulang', 'Dari', 'Hingga', 'Muat turun',
    'Mod fokus', 'Doa hari ini', 'Sumber', 'Mula', 'Markah', 'Soalan', 'Solat seterusnya', 'Subuh', 'Syuruk', 'Zohor',
    'Asar', 'Maghrib', 'Isyak', 'Bandar', 'Lokasi saya', 'Kaedah pengiraan', 'Arah kiblat', 'Bilangan', 'Selesai', 'Hari ini',
    'Kemajuan', 'Kandungan syarak terperinci dalam bahasa Arab', 'Teroka', 'Lagi'],
  fa: ['مشکاة الهدی', 'سکویی اسلامی و معتبر برای قرآن، سنت و عبادات', 'خانه', 'قرآن کریم', 'متون علمی', 'شیوه نماز', 'عمره و حج', 'شبیه‌سازی سه‌بعدی', 'اوقات شرعی', 'جهت قبله',
    'آزمون حفظ', 'فتواها', 'اذکار', 'محاسبه زکات', 'کتابخانه حدیث', 'برنامه ختم', 'تنظیمات', 'زبان', 'قلم رابط کاربری', 'قلم متن قرآنی',
    'پوسته رنگی', 'روز', 'شب گرم', 'زمردی', 'طلایی سنتی', 'سفارشی', 'رنگ اصلی', 'رنگ فرعی', 'پس‌زمینه', 'بازگشت به پیش‌فرض',
    'جستجو', 'پخش', 'توقف', 'بعدی', 'قبلی', 'بستن', 'در حال بارگذاری…', 'این قابلیت به اینترنت نیاز دارد', 'صفحه', 'سوره',
    'جزء', 'آیه', 'تفسیر', 'ترجمه', 'اسباب نزول', 'قاری', 'تکرار', 'از', 'تا', 'دانلود',
    'حالت تمرکز', 'دعای امروز', 'منبع', 'شروع', 'امتیاز', 'پرسش‌ها', 'نماز بعدی', 'صبح', 'طلوع', 'ظهر',
    'عصر', 'مغرب', 'عشاء', 'شهر', 'موقعیت من', 'روش محاسبه', 'جهت قبله', 'تعداد', 'انجام شد', 'امروز',
    'پیشرفت', 'محتوای شرعی تفصیلی به عربی است', 'کاوش', 'بیشتر'],
  ru: ['Мишкат аль-Худа', 'Надёжная исламская платформа: Коран, Сунна и поклонение', 'Главная', 'Священный Коран', 'Классические тексты', 'Описание намаза', 'Умра и хадж', '3D-симуляция', 'Время намаза', 'Направление киблы',
    'Тест заучивания', 'Фетвы', 'Зикры', 'Калькулятор закята', 'Библиотека хадисов', 'План хатма', 'Настройки', 'Язык', 'Шрифт интерфейса', 'Шрифт текста Корана',
    'Цветовая тема', 'Дневная', 'Тёплая ночь', 'Изумрудная', 'Золотая классика', 'Своя', 'Основной цвет', 'Акцентный цвет', 'Фон', 'Сбросить',
    'Поиск', 'Слушать', 'Пауза', 'Далее', 'Назад', 'Закрыть', 'Загрузка…', 'Нужно подключение к интернету', 'Страница', 'Сура',
    'Джуз', 'Аят', 'Тафсир', 'Перевод', 'Причины ниспослания', 'Чтец', 'Повтор', 'С', 'По', 'Скачать',
    'Режим фокуса', 'Мольба дня', 'Источник', 'Начать', 'Результат', 'Вопросы', 'Следующий намаз', 'Фаджр', 'Восход', 'Зухр',
    'Аср', 'Магриб', 'Иша', 'Город', 'Моё местоположение', 'Метод расчёта', 'Направление киблы', 'Количество', 'Готово', 'Сегодня',
    'Прогресс', 'Подробные религиозные материалы — на арабском', 'Открыть', 'Ещё'],
  bn: ['মিশকাতুল হুদা', 'কুরআন, সুন্নাহ ও ইবাদতের জন্য নির্ভরযোগ্য ইসলামী প্ল্যাটফর্ম', 'হোম', 'আল-কুরআনুল কারীম', 'ইলমি মতন', 'নামাজের পদ্ধতি', 'উমরাহ ও হজ', 'ত্রিমাত্রিক সিমুলেশন', 'নামাজের সময়', 'কিবলার দিক',
    'হিফজ পরীক্ষা', 'ফতোয়া', 'যিকির', 'যাকাত ক্যালকুলেটর', 'হাদিস লাইব্রেরি', 'খতম পরিকল্পনা', 'সেটিংস', 'ভাষা', 'ইন্টারফেস ফন্ট', 'কুরআনের লেখার ফন্ট',
    'রঙের থিম', 'দিন', 'উষ্ণ রাত', 'পান্না', 'ঐতিহ্যবাহী সোনালি', 'নিজস্ব', 'প্রধান রঙ', 'সহায়ক রঙ', 'পটভূমি', 'ডিফল্টে ফিরুন',
    'অনুসন্ধান', 'চালান', 'বিরতি', 'পরবর্তী', 'পূর্ববর্তী', 'বন্ধ', 'লোড হচ্ছে…', 'এই সুবিধার জন্য ইন্টারনেট দরকার', 'পৃষ্ঠা', 'সূরা',
    'পারা', 'আয়াত', 'তাফসীর', 'অনুবাদ', 'শানে নুযূল', 'ক্বারী', 'পুনরাবৃত্তি', 'থেকে', 'পর্যন্ত', 'ডাউনলোড',
    'ফোকাস মোড', 'আজকের দোয়া', 'সূত্র', 'শুরু', 'ফলাফল', 'প্রশ্ন', 'পরবর্তী নামাজ', 'ফজর', 'সূর্যোদয়', 'যোহর',
    'আসর', 'মাগরিব', 'ইশা', 'শহর', 'আমার অবস্থান', 'হিসাব পদ্ধতি', 'কিবলার দিক', 'সংখ্যা', 'সম্পন্ন', 'আজ',
    'অগ্রগতি', 'বিস্তারিত শরয়ী বিষয়বস্তু আরবিতে', 'অন্বেষণ', 'আরও'],
  ha: ['Mishkat Al-Huda', 'Dandalin Musulunci amintacce don Alƙur’ani, Sunna da ibada', 'Gida', 'Alƙur’ani Mai Girma', 'Matanai na ilimi', 'Yadda ake sallah', 'Umrah da Hajji', 'Kwaikwayon 3D', 'Lokutan sallah', 'Alƙibla',
    'Jarrabawar haddace', 'Fatawa', 'Azkar', 'Lissafin zakka', 'Ɗakin hadisi', 'Tsarin sauka', 'Saituna', 'Harshe', 'Rubutun shafi', 'Rubutun Alƙur’ani',
    'Jigon launi', 'Rana', 'Dare mai ɗumi', 'Kore', 'Zinare na gargajiya', 'Na kai', 'Babban launi', 'Launi na biyu', 'Bango', 'Mayar da asali',
    'Nema', 'Kunna', 'Dakata', 'Na gaba', 'Na baya', 'Rufe', 'Ana lodawa…', 'Wannan yana buƙatar intanet', 'Shafi', 'Sura',
    'Izu', 'Aya', 'Tafsiri', 'Fassara', 'Dalilan saukarwa', 'Mai karatu', 'Maimaita', 'Daga', 'Zuwa', 'Sauke',
    'Yanayin mai da hankali', 'Addu’ar yau', 'Tushe', 'Fara', 'Maki', 'Tambayoyi', 'Sallah ta gaba', 'Asuba', 'Fitowar rana', 'Azahar',
    'La’asar', 'Magariba', 'Isha', 'Birni', 'Wurina', 'Hanyar lissafi', 'Alƙibla', 'Adadi', 'An gama', 'Yau',
    'Ci gaba', 'Cikakken bayanin shari’a yana cikin Larabci', 'Bincika', 'Ƙari'],
  sw: ['Mishkat Al-Huda', 'Jukwaa la Kiislamu linaloaminika kwa Qur’ani, Sunna na ibada', 'Mwanzo', 'Qur’ani Tukufu', 'Matini za kielimu', 'Namna ya kuswali', 'Umra na Hija', 'Uigaji wa 3D', 'Nyakati za swala', 'Mwelekeo wa Qibla',
    'Mtihani wa kuhifadhi', 'Fatwa', 'Adhkari', 'Kikokotoo cha zaka', 'Maktaba ya hadithi', 'Mpango wa khitma', 'Mipangilio', 'Lugha', 'Fonti ya kiolesura', 'Fonti ya Qur’ani',
    'Mandhari ya rangi', 'Mchana', 'Usiku wa joto', 'Zumaridi', 'Dhahabu ya urithi', 'Maalum', 'Rangi kuu', 'Rangi ya pili', 'Mandharinyuma', 'Rudisha chaguo-msingi',
    'Tafuta', 'Cheza', 'Sitisha', 'Ifuatayo', 'Iliyotangulia', 'Funga', 'Inapakia…', 'Kipengele hiki kinahitaji intaneti', 'Ukurasa', 'Sura',
    'Juzuu', 'Aya', 'Tafsiri', 'Tarjuma', 'Sababu za kushuka', 'Msomaji', 'Rudia', 'Kutoka', 'Hadi', 'Pakua',
    'Hali ya umakini', 'Dua ya leo', 'Chanzo', 'Anza', 'Alama', 'Maswali', 'Swala ijayo', 'Alfajiri', 'Macheo', 'Adhuhuri',
    'Alasiri', 'Magharibi', 'Isha', 'Mji', 'Mahali nilipo', 'Njia ya hesabu', 'Mwelekeo wa Qibla', 'Idadi', 'Imekamilika', 'Leo',
    'Maendeleo', 'Maudhui ya kina ya kisharia yako kwa Kiarabu', 'Gundua', 'Zaidi'],
  de: ['Mishkat Al-Huda', 'Eine vertrauenswürdige islamische Plattform für Koran, Sunna und Gottesdienst', 'Start', 'Der edle Koran', 'Klassische Texte', 'Das Gebet', 'Umra & Hadsch', '3D-Simulation', 'Gebetszeiten', 'Qibla-Richtung',
    'Auswendiglern-Test', 'Fatwas', 'Bittgebete', 'Zakat-Rechner', 'Hadith-Bibliothek', 'Khatma-Planer', 'Einstellungen', 'Sprache', 'Schrift der Oberfläche', 'Schrift des Korantextes',
    'Farbschema', 'Tag', 'Warme Nacht', 'Smaragd', 'Traditionelles Gold', 'Eigenes', 'Hauptfarbe', 'Akzentfarbe', 'Hintergrund', 'Zurücksetzen',
    'Suchen', 'Abspielen', 'Pause', 'Weiter', 'Zurück', 'Schließen', 'Wird geladen…', 'Diese Funktion benötigt Internet', 'Seite', 'Sure',
    'Dschuz', 'Vers', 'Tafsir', 'Übersetzung', 'Offenbarungsanlässe', 'Rezitator', 'Wiederholen', 'Von', 'Bis', 'Herunterladen',
    'Fokusmodus', 'Bittgebet des Tages', 'Quelle', 'Starten', 'Ergebnis', 'Fragen', 'Nächstes Gebet', 'Fadschr', 'Sonnenaufgang', 'Dhuhr',
    'Asr', 'Maghrib', 'Ischa', 'Stadt', 'Mein Standort', 'Berechnungsmethode', 'Qibla-Richtung', 'Anzahl', 'Fertig', 'Heute',
    'Fortschritt', 'Ausführliche religiöse Inhalte sind auf Arabisch', 'Entdecken', 'Mehr'],
  pt: ['Mishkat Al-Huda', 'Uma plataforma islâmica confiável para o Alcorão, a Sunna e a adoração', 'Início', 'O Nobre Alcorão', 'Textos clássicos', 'A oração', 'Umrah e Hajj', 'Simulação 3D', 'Horários de oração', 'Direção da Qibla',
    'Teste de memorização', 'Fatwas', 'Súplicas', 'Calculadora de Zakat', 'Biblioteca de hadiths', 'Plano de leitura', 'Configurações', 'Idioma', 'Fonte da interface', 'Fonte do texto corânico',
    'Tema de cores', 'Dia', 'Noite quente', 'Esmeralda', 'Ouro tradicional', 'Personalizado', 'Cor principal', 'Cor de destaque', 'Fundo', 'Restaurar padrão',
    'Pesquisar', 'Ouvir', 'Pausar', 'Próximo', 'Anterior', 'Fechar', 'Carregando…', 'Este recurso precisa de internet', 'Página', 'Surata',
    'Juz', 'Versículo', 'Exegese', 'Tradução', 'Causas da revelação', 'Recitador', 'Repetir', 'De', 'Até', 'Baixar',
    'Modo foco', 'Súplica do dia', 'Fonte', 'Começar', 'Pontuação', 'Perguntas', 'Próxima oração', 'Fajr', 'Nascer do sol', 'Dhuhr',
    'Asr', 'Maghrib', 'Isha', 'Cidade', 'Minha localização', 'Método de cálculo', 'Direção da Qibla', 'Quantidade', 'Concluído', 'Hoje',
    'Progresso', 'O conteúdo religioso detalhado está em árabe', 'Explorar', 'Mais'],
};

let current = 'ar';
const dict = {};
for (const [code, vals] of Object.entries(VALUES)) {
  dict[code] = Object.fromEntries(KEYS.map((k, i) => [k, vals[i] ?? VALUES.en[i]]));
}

// مفاتيح أضيفت لاحقاً (بحث شامل في الأحاديث والآيات)
const EXTRA = {
  searchAll: { ar: 'البحث', en: 'Search', fr: 'Recherche', es: 'Búsqueda', tr: 'Arama', ur: 'تلاش', id: 'Pencarian', ms: 'Carian',
    fa: 'جستجو', ru: 'Поиск', bn: 'অনুসন্ধান', ha: 'Bincike', sw: 'Utafutaji', de: 'Suche', pt: 'Pesquisa' },
  tasbih: { ar: 'المسبحة', en: 'Tasbih counter', fr: 'Chapelet (tasbih)', es: 'Contador de tasbih', tr: 'Zikirmatik', ur: 'تسبیح', id: 'Tasbih digital', ms: 'Tasbih digital',
    fa: 'تسبیح', ru: 'Тасбих', bn: 'তাসবিহ', ha: 'Carbi', sw: 'Tasbihi', de: 'Tasbih-Zähler', pt: 'Contador de tasbih' },
  mirath: { ar: 'حاسبة المواريث', en: 'Inheritance calculator', fr: 'Calcul de l’héritage', es: 'Calculadora de herencia', tr: 'Miras hesaplayıcı', ur: 'وراثت کیلکولیٹر', id: 'Kalkulator waris', ms: 'Kalkulator faraid',
    fa: 'محاسبه ارث', ru: 'Калькулятор наследства', bn: 'উত্তরাধিকার ক্যালকুলেটর', ha: 'Lissafin gado', sw: 'Kikokotoo cha mirathi', de: 'Erbrechner', pt: 'Calculadora de herança' },
  qmap: { ar: 'العلاقات القرآنية', en: 'Quran relations map', fr: 'Carte des relations coraniques', es: 'Mapa de relaciones coránicas', tr: 'Kur’an ilişki haritası', ur: 'قرآنی روابط', id: 'Peta relasi Al-Qur’an', ms: 'Peta hubungan al-Quran',
    fa: 'نقشه روابط قرآنی', ru: 'Карта связей Корана', bn: 'কুরআনের সম্পর্ক মানচিত্র', ha: 'Taswirar alakar Kur’ani', sw: 'Ramani ya mahusiano ya Qur’ani', de: 'Koran-Beziehungskarte', pt: 'Mapa de relações do Alcorão' },
  atlas: { ar: 'الموسوعة التاريخية', en: 'Historical atlas', fr: 'Atlas historique', es: 'Atlas histórico', tr: 'Tarih atlası', ur: 'تاریخی اطلس', id: 'Atlas sejarah', ms: 'Atlas sejarah',
    fa: 'اطلس تاریخی', ru: 'Исторический атлас', bn: 'ঐতিহাসিক অ্যাটলাস', ha: 'Taswirar tarihi', sw: 'Atlasi ya kihistoria', de: 'Historischer Atlas', pt: 'Atlas histórico' },
};
for (const [k, tr] of Object.entries(EXTRA)) for (const code of Object.keys(dict)) dict[code][k] = tr[code] ?? tr.en;

export const t = (key) => dict[current]?.[key] ?? dict.en[key] ?? key;
export const lang = () => current;
export const langInfo = (code = current) => LANGS.find(l => l.code === code) || LANGS[0];

export function setLang(code) {
  current = dict[code] ? code : 'ar';
  const info = langInfo();
  document.documentElement.lang = current;
  document.documentElement.dir = info.dir;
  // تحديث كل عنصر يحمل data-i18n
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
}

// فحص سلامة القاموس أثناء التطوير
export const _check = () => Object.entries(VALUES).filter(([, v]) => v.length !== KEYS.length).map(([k, v]) => `${k}:${v.length}/${KEYS.length}`);
