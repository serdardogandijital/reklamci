/**
 * Mock sablon yanitlar -- API key yoksa bunlar doner.
 * Gercekci ve Turkce.
 */

export function mockCarousel(topic: string, slides = 5) {
  return {
    topic,
    theme: { bg: '#4f46e5', bg2: '#7c3aed', text: '#ffffff', accent: '#fbbf24' },
    slides: Array.from({ length: slides }, (_, i) => ({
      slideNumber: i + 1,
      type: i === 0 ? 'cover' : i === slides - 1 ? 'cta' : 'content',
      headline:
        i === 0
          ? `${topic} hakkında bilmen gereken ${slides} şey`
          : i === slides - 1
            ? 'Kaydet, sonra unutma!'
            : `${i}. İpucu`,
      body:
        i === slides - 1
          ? 'Bu içeriği beğendiysen kaydet ve profilini takip et.'
          : `${topic} ile ilgili ${i + 1}. dikkat çekici bilgi burada yer alıyor.`,
      cta: i === slides - 1 ? 'Kaydet & Paylaş' : null,
    })),
    caption: `${topic} hakkında bilmen gereken ${slides} şey. Kaydet, sonra unutma!`,
    hashtags: [`#${topic.replace(/\s+/g, '')}`, '#instagram', '#icerik', '#dijital'],
  };
}

export function mockReelsIdeas(niche: string) {
  return {
    niche,
    ideas: Array.from({ length: 5 }, (_, i) => {
      const t = [
        `${niche} hakkında kimsenin bilmediği 3 sır`,
        `${niche}'de yapılan en büyük 5 hata`,
        `${niche} ile ayda nasıl ekstra gelir elde edilir`,
        `${niche} için günlük rutinim`,
        `${niche} başlangıç rehberi (2025)`,
      ][i];
      const h = [
        'Bunu okuyunca şaşıracaksın...',
        'Hata 3 beni çok şaşırttı!',
        'Ben böyle başladım...',
        "Sabah 6'da kalkıyorum çünkü...",
        'Keşke bunu daha önce bilseydim',
      ][i];
      return {
        title: t,
        hook: h,
        format: ['60sn talking head', 'liste formatı', 'vlog tarzı', 'day in my life', 'tutorial'][i],
        script: `0-3sn: "${h}"\n3-15sn: Konuyu net bir cümleyle aç.\n15-40sn: 3 madde halinde değer ver.\n40-55sn: Örnek/uygulama göster.\n55-60sn: "Kaydet, sonra dene" CTA.`,
        caption: `${t} 👇\n\n${niche} ile ilgili en çok sorulanları derledim. Kaydet, sonra uygula!`,
        hashtags: [`#${niche.replace(/\s+/g, '')}`, '#reels', '#keşfet', '#instagram', '#içerik'],
      };
    }),
    viralTips: [
      'Ilk 3 saniyede dikkat cek',
      'Altyazi kullan (sessize bakan %85)',
      "CTA'yi videonun 2/3'une koy",
      'Trend muzik sec ama icerikle uyumlu olsun',
    ],
  };
}

export function mockContentPlan(niche: string, days = 30) {
  const types = ['Egitici', 'Motivasyon', 'Reels', 'Carousel', 'Hikaye', 'Canli yayin'];
  return {
    niche,
    days,
    plan: Array.from({ length: Math.min(days, 30) }, (_, i) => ({
      day: i + 1,
      contentType: types[i % types.length],
      topic: `${niche} -- Gun ${i + 1} icerigi`,
      platform: i % 3 === 0 ? 'Feed + Reels' : 'Feed',
      bestTime: i % 2 === 0 ? '19:00' : '12:00',
    })),
    summary: {
      reels: Math.floor(days / 3),
      carousels: Math.floor(days / 4),
      stories: days,
      posts: days - Math.floor(days / 3) - Math.floor(days / 4),
    },
  };
}

export function mockAnalyze(input: string) {
  return {
    overallScore: 72,
    virality: { score: 68, comment: 'Hook guclu ama ilk 3 saniye gelistirilmeli.' },
    engagement: { score: 75, comment: 'CTA net, etkilesim almaya uygun.' },
    readability: { score: 74, comment: 'Metin okunakli, emoji dengesi iyi.' },
    recommendations: [
      "Caption'a 3-5 soru ekle",
      'Ilk cumleyi daha merak uyandirici yap',
      'Gonderiyi en az 5 hashtag ile destekle',
      'Reels formatinda da paylas',
    ],
    topHashtags: ['#instagram', '#dijitalmarketing', '#icerik', '#sosyalmedya', '#turkiye'],
    analyzedText: input.slice(0, 80) + (input.length > 80 ? '...' : ''),
  };
}

export function mockProfileOpt(username = 'kullanici') {
  return {
    username,
    currentScore: 58,
    improvements: [
      { field: 'Bio', suggestion: 'Ne yaptigini, kime yardim ettigini ve nasil iletisime gecilebilecegini yaz (max 150 karakter).', priority: 'yuksek' },
      { field: 'Profil fotografi', suggestion: 'Net yuz gorunur, arka plan sade olsun.', priority: 'yuksek' },
      { field: 'Vurgu hikayeleri', suggestion: 'En az 5 kategori olustur: Hakkimda, Hizmetler, Yorumlar, SSS, Iletisim.', priority: 'orta' },
      { field: 'Link', suggestion: 'Linktree veya tek landing page ile tum kanallarini birlestir.', priority: 'orta' },
      { field: 'Icerik frekasi', suggestion: 'Haftada en az 4 gonderi + gunluk hikaye hedefle.', priority: 'dusuk' },
    ],
    estimatedGrowth: '+%23 takipci artisi bekleniyor (3 ayda)',
  };
}

export function mockReelsFeedback(text: string) {
  return {
    hook: {
      score: 65,
      feedback: 'Hook dikkat cekici ama daha guclu bir "pattern interrupt" dene.',
      suggestion: text.slice(0, 30) + "... yerine 'Bunu yapiyorsan dur!' ile baslamayi dene.",
    },
    structure: {
      score: 70,
      feedback: 'Yapi uygun fakat orta bolum biraz uzuyor.',
      suggestion: 'Toplam sureyi 30-45 saniyeye cek, fazla detayi kes.',
    },
    cta: {
      score: 60,
      feedback: 'CTA var ama guclendirilmeli.',
      suggestion: "\"Kaydet, sonra pismna olma!\" veya \"Arkadasina tag at!\" dene.",
    },
    overallScore: 65,
    summary: 'Reels iskeletini korudun, ufak duzenlemeler ile viral potansiyeli artacak.',
  };
}
