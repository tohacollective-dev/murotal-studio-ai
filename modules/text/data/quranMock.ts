// ─── Types ────────────────────────────────────────────────────────────────────

export interface AyahData {
  id:          string   // "{surah}:{ayah}"
  surah:       number
  ayah:        number
  arabic:      string
  latin:       string
  translation: string   // Bahasa Indonesia
  startMs:     number   // for timeline sync
  endMs:       number
}

export interface SurahData {
  number:      number
  name:        string   // transliteration
  nameArabic:  string
  nameIndo:    string   // Bahasa Indonesia
  totalAyahs:  number
  revelation:  'Makkiyah' | 'Madaniyah'
  ayahs:       AyahData[]
}

// ─── Surah Al-Fatiha ─────────────────────────────────────────────────────────
// Timings are approximate for a mid-pace recitation (~35s total)

export const SURAH_AL_FATIHA: SurahData = {
  number:     1,
  name:       'Al-Fatihah',
  nameArabic: 'الْفَاتِحَة',
  nameIndo:   'Pembukaan',
  totalAyahs: 7,
  revelation: 'Makkiyah',
  ayahs: [
    {
      id:          '1:1',
      surah:       1,
      ayah:        1,
      arabic:      'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
      latin:       'Bismillāhir-raḥmānir-raḥīm',
      translation: 'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.',
      startMs:     0,
      endMs:       5200,
    },
    {
      id:          '1:2',
      surah:       1,
      ayah:        2,
      arabic:      'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ',
      latin:       'Alḥamdu lillāhi rabbil-ʿālamīn',
      translation: 'Segala puji bagi Allah, Tuhan seluruh alam,',
      startMs:     5200,
      endMs:       10800,
    },
    {
      id:          '1:3',
      surah:       1,
      ayah:        3,
      arabic:      'ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
      latin:       'Ar-raḥmānir-raḥīm',
      translation: 'Yang Maha Pengasih, Maha Penyayang,',
      startMs:     10800,
      endMs:       14500,
    },
    {
      id:          '1:4',
      surah:       1,
      ayah:        4,
      arabic:      'مَٰلِكِ يَوۡمِ ٱلدِّينِ',
      latin:       'Māliki yawmid-dīn',
      translation: 'Pemilik hari pembalasan.',
      startMs:     14500,
      endMs:       18200,
    },
    {
      id:          '1:5',
      surah:       1,
      ayah:        5,
      arabic:      'إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ',
      latin:       'Iyyāka naʿbudu wa iyyāka nastaʿīn',
      translation: 'Hanya kepada Engkaulah kami menyembah dan hanya kepada Engkaulah kami mohon pertolongan.',
      startMs:     18200,
      endMs:       24600,
    },
    {
      id:          '1:6',
      surah:       1,
      ayah:        6,
      arabic:      'ٱهۡدِنَا ٱلصِّرَٰطَ ٱلۡمُسۡتَقِيمَ',
      latin:       'Ihdinash-shirāṭal-mustaqīm',
      translation: 'Tunjukilah kami jalan yang lurus,',
      startMs:     24600,
      endMs:       29400,
    },
    {
      id:          '1:7',
      surah:       1,
      ayah:        7,
      arabic:      'صِرَٰطَ ٱلَّذِينَ أَنۡعَمۡتَ عَلَيۡهِمۡ غَيۡرِ ٱلۡمَغۡضُوبِ عَلَيۡهِمۡ وَلَا ٱلضَّآلِّينَ',
      latin:       'Shirāṭal-ladhīna anʿamta ʿalayhim ghayril-maghḍūbi ʿalayhim wa laḍ-ḍāllīn',
      translation: '(yaitu) jalan orang-orang yang telah Engkau beri nikmat kepadanya; bukan (jalan) mereka yang dimurkai, dan bukan (pula jalan) mereka yang sesat.',
      startMs:     29400,
      endMs:       38000,
    },
  ],
}

// ─── Surah Al-Ikhlas (bonus — short, frequently used) ────────────────────────

export const SURAH_AL_IKHLAS: SurahData = {
  number:     112,
  name:       'Al-Ikhlāṣ',
  nameArabic: 'الْإِخۡلَاص',
  nameIndo:   'Kemurnian Iman',
  totalAyahs: 4,
  revelation: 'Makkiyah',
  ayahs: [
    {
      id:          '112:1',
      surah:       112,
      ayah:        1,
      arabic:      'قُلۡ هُوَ ٱللَّهُ أَحَدٌ',
      latin:       'Qul huwa Allāhu aḥad',
      translation: 'Katakanlah: "Dialah Allah, Yang Maha Esa."',
      startMs:     0,
      endMs:       4000,
    },
    {
      id:          '112:2',
      surah:       112,
      ayah:        2,
      arabic:      'ٱللَّهُ ٱلصَّمَدُ',
      latin:       'Allāhuṣ-ṣamad',
      translation: 'Allah adalah Tuhan yang bergantung kepada-Nya segala sesuatu.',
      startMs:     4000,
      endMs:       7500,
    },
    {
      id:          '112:3',
      surah:       112,
      ayah:        3,
      arabic:      'لَمۡ يَلِدۡ وَلَمۡ يُولَدۡ',
      latin:       'Lam yalid wa lam yūlad',
      translation: 'Dia tiada beranak dan tidak pula diperanakkan.',
      startMs:     7500,
      endMs:       11500,
    },
    {
      id:          '112:4',
      surah:       112,
      ayah:        4,
      arabic:      'وَلَمۡ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
      latin:       'Wa lam yakun lahū kufuwan aḥad',
      translation: 'Dan tidak ada seorang pun yang setara dengan Dia.',
      startMs:     11500,
      endMs:       16000,
    },
  ],
}

// ─── Default export (all available surahs) ───────────────────────────────────

export const MOCK_SURAHS: SurahData[] = [SURAH_AL_FATIHA, SURAH_AL_IKHLAS]
export default SURAH_AL_FATIHA
