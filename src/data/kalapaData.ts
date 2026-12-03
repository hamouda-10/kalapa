export const HF_BASE =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';

export function proxyImg(file: string, width: number): string {
  const full = HF_BASE + file;
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(full)}&w=${width}&q=85`;
}

export const ASSETS = {
  heroPosterK1: 'hf_20261203_110247_1c233d48-f978-443f-b68a-6f1085fb7098.png',
  clipA60: HF_BASE + 'hf_20261203_120117_9e31ff2f-d21c-4974-966e-41a3a6fb618a.mp4',
  clipB60: HF_BASE + 'hf_20261203_120121_343934eb-b6e7-448d-a3a3-c5ed272a4ce8.mp4',
  clipA25: HF_BASE + 'hf_20261203_110520_af03bfb7-b779-46ab-bf3a-d5153167e9cb.mp4',
  clipB25: HF_BASE + 'hf_20261203_110524_30f8b3f6-b9ee-47e6-8146-a3eef7d87e11.mp4',
  storyVideo: HF_BASE + 'hf_20261203_110526_347468cc-5a8d-4f36-b0c7-4fb8c9aaed48.mp4',
  storyPoster: 'hf_20261203_110405_4bf4c657-74df-4f8c-86a6-9b1183e7d58a.png',
  chunkSheet: 'hf_20261203_110558_92470c32-4ba7-4f45-a855-64eddfb0a0b8.png',
  jarStills: {
    classic: 'hf_20261203_110237_514d350d-72c2-4c09-b697-63160b8fc6ba.png',
    pandan: 'hf_20261203_110336_e75370a1-6d99-42d2-8c84-5f16706e4fc6.png',
    gula: 'hf_20261203_110339_75748393-5e42-4030-bb7a-e4c741d7bae7.png',
    coffee: 'hf_20261203_110344_3717fca4-7883-4254-a765-f263ae5e1b46.png',
    salted: 'hf_20261203_110347_e6edf1a7-d811-41e0-9d85-e25bee17ad39.png',
    ube: 'hf_20261203_110350_c7bdb905-afa4-479f-bd4a-bdfa3784607a.png',
  },
  glbUrl: (key: FlavourKey) =>
    `https://cdn.jsdelivr.net/gh/MahumSamar/kalapa-jars@v1/jar-${key}.glb`,
} as const;

export type FlavourKey = 'classic' | 'pandan' | 'gula' | 'coffee' | 'salted' | 'ube';

export interface FlavourSpec {
  index: number;
  key: FlavourKey;
  productId: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  glow: string;
  ink: string;
  priceEgp: number;
  stillFile: string;
}

export const FLAVOURS: FlavourSpec[] = [
  {
    index: 0,
    key: 'classic',
    productId: 'jar-classic-250',
    nameAr: 'كلاسيك الأصلي',
    nameEn: 'Classic',
    descAr: 'حليب جوز الهند الطازج مع البيض البلدي، يُقلّب بهدوء حتى يصبح ناعماً كالحرير.',
    descEn: 'Fresh coconut milk and eggs, stirred until silky.',
    glow: '#E0A85C',
    ink: '#EBBE7C',
    priceEgp: 245,
    stillFile: ASSETS.jarStills.classic,
  },
  {
    index: 1,
    key: 'pandan',
    productId: 'jar-pandan-250',
    nameAr: 'باندان العطري',
    nameEn: 'Pandan',
    descAr: 'أوراق الباندان الخضراء الطازجة تمنح المربى عبيراً ناعماً ولوناً طبيعياً فاتناً.',
    descEn: 'Fresh pandan leaves, stirred in for a soft green perfume.',
    glow: '#86BC52',
    ink: '#AED482',
    priceEgp: 265,
    stillFile: ASSETS.jarStills.pandan,
  },
  {
    index: 2,
    key: 'gula',
    productId: 'jar-gula-250',
    nameAr: 'جولا ميلاكا',
    nameEn: 'Gula Melaka',
    descAr: 'سكر النخيل الداكن المطهو على نار هادئة حتى يكتسب عمقاً كراميلياً لامعاً.',
    descEn: 'Dark palm sugar, cooked low until deep and glossy.',
    glow: '#B0612C',
    ink: '#D9965E',
    priceEgp: 275,
    stillFile: ASSETS.jarStills.gula,
  },
  {
    index: 3,
    key: 'coffee',
    productId: 'jar-coffee-250',
    nameAr: 'قهوة كوبي المحمّصة',
    nameEn: 'Coffee',
    descAr: 'حبوب قهوة كوبي المحمّصة ببطء ممزوجة في قوام الكايا الكريمي الغني.',
    descEn: 'Slow-roasted kopi beans folded into silky kaya.',
    glow: '#8A5534',
    ink: '#CFA07A',
    priceEgp: 280,
    stillFile: ASSETS.jarStills.coffee,
  },
  {
    index: 4,
    key: 'salted',
    productId: 'jar-salted-250',
    nameAr: 'كريمة جوز الهند المملّحة',
    nameEn: 'Salted',
    descAr: 'رشة خفيفة من الملح البحري الطبيعي توازن حلاوة كريمة جوز الهند الطازجة.',
    descEn: 'A pinch of sea salt over fresh coconut cream.',
    glow: '#EDE3CC',
    ink: '#F4EDDF',
    priceEgp: 260,
    stillFile: ASSETS.jarStills.salted,
  },
  {
    index: 5,
    key: 'ube',
    productId: 'jar-ube-250',
    nameAr: 'أوبي اليام البنفسجي',
    nameEn: 'Ube',
    descAr: 'اليام البنفسجي المطهو على نار هادئة حتى يصل إلى قوام مخملي ناعم ومترف.',
    descEn: 'Purple yam, cooked low until smooth and velvety.',
    glow: '#8C4FD4',
    ink: '#BE92F2',
    priceEgp: 290,
    stillFile: ASSETS.jarStills.ube,
  },
];

export const COLORS = {
  ink: '#51372B',
  hero: '#DED5C4',
  white: '#F6F3EE',
  orbit: '#EEE8DC',
  dark: '#17130A',
  story: '#E7DFD2',
  cream: '#F3EEE6',
  bodyBrown: '#6a4f42',
  pillText: '#1d150c',
} as const;

export interface ChunkSpec {
  crop: [number, number, number, number]; // [x, y, w, h] in 2048x2048 sheet
  pos: [number, number]; // in ring radii
  rot: number; // base rotation degrees
}

export const CHUNKS: ChunkSpec[] = [
  { crop: [117, 395, 533, 556], pos: [-0.62, -0.6], rot: 14 },
  { crop: [775, 322, 513, 650], pos: [0.6, -0.62], rot: -22 },
  { crop: [1425, 439, 521, 518], pos: [0.98, 0.1], rot: 8 },
  { crop: [345, 1126, 556, 585], pos: [0.66, 0.66], rot: -12 },
  { crop: [1124, 1141, 565, 585], pos: [-0.7, 0.62], rot: 18 },
];

export interface CalloutSpec {
  textAr: string;
  textEn: string;
  dotAfter: boolean; // dot on right (facing jar on right) when desktop LTR anchor is left of jar
  desktopPos: [number, number];
  mobilePos: [number, number];
}

export const CALLOUTS: CalloutSpec[] = [
  {
    textAr: 'معطّر بأوراق الباندان',
    textEn: 'Pandan-scented',
    dotAfter: true,
    desktopPos: [-1.14, -0.5],
    mobilePos: [-0.48, -1.32],
  },
  {
    textAr: 'خالٍ من المواد الحافظة',
    textEn: 'No preservatives',
    dotAfter: false,
    desktopPos: [1.05, -0.78],
    mobilePos: [0.52, -1.16],
  },
  {
    textAr: 'حليب جوز هند طازج',
    textEn: 'Fresh coconut milk',
    dotAfter: true,
    desktopPos: [-1.12, 0.5],
    mobilePos: [-0.5, 1.2],
  },
  {
    textAr: 'بيض بلدي حرّ',
    textEn: 'Free-range eggs',
    dotAfter: false,
    desktopPos: [1.13, 0.42],
    mobilePos: [0.5, 1.36],
  },
  {
    textAr: 'أربعة مكونات طبيعية',
    textEn: 'Four ingredients',
    dotAfter: false,
    desktopPos: [0.5, 1.02],
    mobilePos: [0, 1.56],
  },
];

// Full Egyptian EGP Product Catalog (12 artisanal coconut kaya products & packs)
export type ProductCategory = 'all' | 'jars' | 'family' | 'bundles';

export interface ProductItem {
  id: string;
  flavourKey: FlavourKey;
  category: Exclude<ProductCategory, 'all'>;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  weightAr: string;
  weightEn: string;
  priceEgp: number;
  compareAtEgp?: number;
  imageUrl: string;
  secondaryImages?: string[];
  accentColor: string;
  tagAr?: string;
  tagEn?: string;
  ingredientsAr: string[];
  shelfLifeAr: string;
  inStock: boolean;
}

export const PRODUCTS: ProductItem[] = [
  {
    id: 'jar-classic-250',
    flavourKey: 'classic',
    category: 'jars',
    nameAr: 'كايا كلاسيك الأصلي',
    nameEn: 'Classic Coconut Kaya',
    subtitleAr: 'الوصفة التراثية بالدفعة الصغيرة',
    subtitleEn: 'Original Small-Batch Recipe',
    descriptionAr:
      'مربى جوز الهند التقليدي المحضّر من حليب جوز الهند المعصور طازجاً والبيض البلدي والسكر الطبيعي، يُقلّب ببطء أربع ساعات فوق نار هادئة حتى يصبح غنياً وناعماً كالحرير.',
    descriptionEn: 'Fresh coconut milk and eggs, stirred slowly for four hours until silky.',
    weightAr: '٢٥٠ جم',
    weightEn: '250g',
    priceEgp: 245,
    imageUrl: proxyImg(ASSETS.jarStills.classic, 900),
    accentColor: '#E0A85C',
    tagAr: 'الأكثر مبيعاً',
    tagEn: 'Bestseller',
    ingredientsAr: ['حليب جوز هند طازج', 'بيض بلدي حرّ', 'سكر قصب طبيعي', 'خلاصة أوراق باندان'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'jar-pandan-250',
    flavourKey: 'pandan',
    category: 'jars',
    nameAr: 'كايا باندان الأخضر',
    nameEn: 'Pandan Coconut Kaya',
    subtitleAr: 'عطر أوراق الباندان الطازجة',
    subtitleEn: 'Fresh Fragrant Pandan Leaves',
    descriptionAr:
      'أوراق الباندان العطرية المعصورة على البارد ممزوجة مع كريمة جوز الهند الذهبية، مثالية مع التوست المحمّص الساخن وشريحة زبدة مملّحة.',
    descriptionEn: 'Fresh pandan leaves, stirred in for a soft green perfume.',
    weightAr: '٢٥٠ جم',
    weightEn: '250g',
    priceEgp: 265,
    imageUrl: proxyImg(ASSETS.jarStills.pandan, 900),
    accentColor: '#86BC52',
    tagAr: 'اختيار الطهاة',
    tagEn: "Chef's Pick",
    ingredientsAr: ['حليب جوز هند طازج', 'عصير أوراق باندان طبيعي', 'بيض بلدي حرّ', 'سكر قصب'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'jar-gula-250',
    flavourKey: 'gula',
    category: 'jars',
    nameAr: 'كايا جولا ميلاكا',
    nameEn: 'Gula Melaka Kaya',
    subtitleAr: 'كراميل سكر النخيل الداكن',
    subtitleEn: 'Caramelized Dark Palm Sugar',
    descriptionAr:
      'سكر نخيل جولا ميلاكا الداكن يُكرمل برفق مع كريمة جوز الهند الطازجة ليمنحك طعماً دافئاً عميقاً بلمعة كراميلية ساحرة.',
    descriptionEn: 'Dark palm sugar, cooked low until deep and glossy.',
    weightAr: '٢٥٠ جم',
    weightEn: '250g',
    priceEgp: 275,
    imageUrl: proxyImg(ASSETS.jarStills.gula, 900),
    accentColor: '#B0612C',
    ingredientsAr: ['حليب جوز هند طازج', 'سكر نخيل جولا ميلاكا', 'بيض بلدي حرّ', 'رشة فانيليا طبيعية'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'jar-coffee-250',
    flavourKey: 'coffee',
    category: 'jars',
    nameAr: 'كايا قهوة كوبي المحمّصة',
    nameEn: 'Roasted Kopi Coffee Kaya',
    subtitleAr: 'لعشّاق القهوة والإفطار الصباحي',
    subtitleEn: 'Slow-Roasted Kopi Infusion',
    descriptionAr:
      'خلاصة حبوب قهوة كوبي المحمّصة ببطء تذوب داخل مربى جوز الهند الكريمي لتجمع بين نكهة القهوة الأصيلة ونعومة الكايا.',
    descriptionEn: 'Slow-roasted kopi beans folded into silky kaya.',
    weightAr: '٢٥٠ جم',
    weightEn: '250g',
    priceEgp: 280,
    imageUrl: proxyImg(ASSETS.jarStills.coffee, 900),
    accentColor: '#8A5534',
    tagAr: 'إصدار خاص',
    tagEn: 'Special Batch',
    ingredientsAr: ['حليب جوز هند طازج', 'خلاصة قهوة كوبي محمّصة', 'بيض بلدي حرّ', 'سكر بني طبيعي'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'jar-salted-250',
    flavourKey: 'salted',
    category: 'jars',
    nameAr: 'كايا كريمة جوز الهند المملّحة',
    nameEn: 'Sea-Salted Coconut Kaya',
    subtitleAr: 'توازن مثالي بين الحلاوة والملح البحري',
    subtitleEn: 'Balanced with Artisanal Sea Salt',
    descriptionAr:
      'كريمة جوز الهند الغنية مع رشة دقيقة من بلورات الملح البحري لتبرز النكهة الكريمية الطبيعية دون حلاوة زائدة.',
    descriptionEn: 'A pinch of sea salt over fresh coconut cream.',
    weightAr: '٢٥٠ جم',
    weightEn: '250g',
    priceEgp: 260,
    imageUrl: proxyImg(ASSETS.jarStills.salted, 900),
    accentColor: '#C4B393',
    ingredientsAr: ['كريمة جوز هند طازجة', 'ملح بحري طبيعي', 'بيض بلدي حرّ', 'سكر قصب'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'jar-ube-250',
    flavourKey: 'ube',
    category: 'jars',
    nameAr: 'كايا أوبي اليام البنفسجي',
    nameEn: 'Velvet Ube Kaya',
    subtitleAr: 'نكهة مخملية فاخرة من اليام البنفسجي',
    subtitleEn: 'Smooth Velvety Purple Yam',
    descriptionAr:
      'اليام البنفسجي الطبيعي المطهو ببطء مع حليب جوز الهند ليمنحك لوناً ملكياً ونكهة مخملية غنية بلمسة فانيليا طبيعية.',
    descriptionEn: 'Purple yam, cooked low until smooth and velvety.',
    weightAr: '٢٥٠ جم',
    weightEn: '250g',
    priceEgp: 290,
    imageUrl: proxyImg(ASSETS.jarStills.ube, 900),
    accentColor: '#8C4FD4',
    tagAr: 'كمية محدودة',
    tagEn: 'Limited Run',
    ingredientsAr: ['حليب جوز هند طازج', 'يام أوبي بنفسجي طبيعي', 'بيض بلدي حرّ', 'سكر قصب'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'family-classic-500',
    flavourKey: 'classic',
    category: 'family',
    nameAr: 'عبوة العائلة — كلاسيك الأصلي',
    nameEn: 'Family Jar — Classic Kaya',
    subtitleAr: 'حجم عائلي اقتصادي لمائدة عطلة نهاية الأسبوع',
    subtitleEn: 'Generous 500g Weekend Table Size',
    descriptionAr:
      'ضعف الكمية من نكهة كالابا كلاسيك المفضلة في برطمان زجاجي عائلي محكم الإغلاق، مثالي للإفطار العائلي والفطائر والوافل.',
    descriptionEn: 'Double the classic silky kaya in a generous 500g glass jar.',
    weightAr: '٥٠٠ جم',
    weightEn: '500g',
    priceEgp: 430,
    compareAtEgp: 490,
    imageUrl: proxyImg(ASSETS.jarStills.classic, 900),
    accentColor: '#E0A85C',
    tagAr: 'توفير ٦٠ ج.م',
    tagEn: 'Save 60 EGP',
    ingredientsAr: ['حليب جوز هند طازج', 'بيض بلدي حرّ', 'سكر قصب طبيعي', 'خلاصة أوراق باندان'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٤٥ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'family-pandan-500',
    flavourKey: 'pandan',
    category: 'family',
    nameAr: 'عبوة العائلة — باندان العطري',
    nameEn: 'Family Jar — Pandan Kaya',
    subtitleAr: 'عبوة ٥٠٠ جم لأحباء الباندان الطبيعي',
    subtitleEn: '500g Fragrant Pandan Reserve',
    descriptionAr:
      'برطمان العائلة الكبير من كايا الباندان الأخضر العطري، يكفي لما يصل إلى ٢٥ حصة إفطار غنية.',
    descriptionEn: 'Large family reserve jar of fresh fragrant pandan kaya.',
    weightAr: '٥٠٠ جم',
    weightEn: '500g',
    priceEgp: 460,
    compareAtEgp: 530,
    imageUrl: proxyImg(ASSETS.jarStills.pandan, 900),
    accentColor: '#86BC52',
    ingredientsAr: ['حليب جوز هند طازج', 'عصير أوراق باندان طبيعي', 'بيض بلدي حرّ', 'سكر قصب'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٤٥ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'family-gula-500',
    flavourKey: 'gula',
    category: 'family',
    nameAr: 'عبوة العائلة — جولا ميلاكا',
    nameEn: 'Family Jar — Gula Melaka',
    subtitleAr: 'حجم ٥٠٠ جم من كراميل سكر النخيل',
    subtitleEn: '500g Caramelized Palm Sugar Reserve',
    descriptionAr:
      'نكهة جولا ميلاكا الغنية في عبوة عائلية اقتصادية مثالية مع البانكيك، الكرواسون، وتوست الزبدة الدافئ.',
    descriptionEn: '500g reserve jar of rich caramelized Gula Melaka palm sugar kaya.',
    weightAr: '٥٠٠ جم',
    weightEn: '500g',
    priceEgp: 480,
    compareAtEgp: 550,
    imageUrl: proxyImg(ASSETS.jarStills.gula, 900),
    accentColor: '#B0612C',
    ingredientsAr: ['حليب جوز هند طازج', 'سكر نخيل جولا ميلاكا', 'بيض بلدي حرّ', 'فانيليا طبيعية'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٤٥ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'bundle-tasting-6',
    flavourKey: 'ube',
    category: 'bundles',
    nameAr: 'بوكس التذوق الملكي (٦ نكهات)',
    nameEn: 'Royal Tasting Flight (6 Jars)',
    subtitleAr: 'جرّب جميع نكهات كالابا الستة في علبة فاخرة',
    subtitleEn: 'All 6 Signature Flavours — 6 × 120g',
    descriptionAr:
      'علبة تذوق متكاملة تضم النكهات الستة كاملة: كلاسيك، باندان، جولا ميلاكا، قهوة كوبي، المملّح، وأوبي البنفسجي بحجم ١٢٠ جم لكل برطمان.',
    descriptionEn: 'Complete 6-flavour tasting box (6 × 120g) in artisanal kraft packaging.',
    weightAr: '٦ × ١٢٠ جم',
    weightEn: '6 × 120g',
    priceEgp: 790,
    compareAtEgp: 920,
    imageUrl: proxyImg(ASSETS.jarStills.ube, 900),
    secondaryImages: [
      proxyImg(ASSETS.jarStills.classic, 400),
      proxyImg(ASSETS.jarStills.pandan, 400),
      proxyImg(ASSETS.jarStills.gula, 400),
    ],
    accentColor: '#8C4FD4',
    tagAr: 'شحن مجاني',
    tagEn: 'Free Shipping',
    ingredientsAr: ['جميع نكهات كالابا الستة الطبيعية ١٠٠٪ بدون مواد حافظة'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'bundle-duo-morning',
    flavourKey: 'pandan',
    category: 'bundles',
    nameAr: 'ثنائي الإفطار الصباحي',
    nameEn: 'Morning Duo Pack',
    subtitleAr: 'كلاسيك الأصلي + باندان الأخضر (٢ × ٢٥٠ جم)',
    subtitleEn: 'Classic + Pandan (2 × 250g)',
    descriptionAr:
      'الأكثر طلباً لوجبة إفطار متكاملة: برطمان كلاسيك الأصلي مع برطمان باندان العطري بسعر توفير خاص.',
    descriptionEn: 'Our two signature jars paired together at a special savings price.',
    weightAr: '٢ × ٢٥٠ جم',
    weightEn: '2 × 250g',
    priceEgp: 475,
    compareAtEgp: 510,
    imageUrl: proxyImg(ASSETS.jarStills.pandan, 900),
    secondaryImages: [
      proxyImg(ASSETS.jarStills.classic, 400),
      proxyImg(ASSETS.jarStills.pandan, 400),
    ],
    accentColor: '#86BC52',
    ingredientsAr: ['برطمان كلاسيك ٢٥٠ جم', 'برطمان باندان ٢٥٠ جم'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
  {
    id: 'bundle-gift-luxury',
    flavourKey: 'coffee',
    category: 'bundles',
    nameAr: 'صندوق الهدايا الفاخر مع ملعقة جوز الهند',
    nameEn: 'Artisanal Gift Box + Coconut Wood Spoon',
    subtitleAr: '٣ برطمانات كاملة + ملعقة خشب طبيعي وبطاقة إهداء',
    subtitleEn: '3 Full Jars + Hand-Carved Coconut Spoon',
    descriptionAr:
      'هدية فاخرة لمحبي المذاق الحرفي: تشمل جولا ميلاكا، قهوة كوبي، وكلاسيك الأصلي (٣ × ٢٥٠ جم) مع ملعقة منحوتة من خشب جوز الهند وبطاقة إهداء بخط الرقعة.',
    descriptionEn: 'Three 250g jars (Classic, Gula Melaka, Coffee) with a hand-carved coconut wood spoon.',
    weightAr: '٣ × ٢٥٠ جم + ملعقة خشبية',
    weightEn: '3 × 250g + Wood Spoon',
    priceEgp: 950,
    compareAtEgp: 1080,
    imageUrl: proxyImg(ASSETS.jarStills.coffee, 900),
    secondaryImages: [
      proxyImg(ASSETS.jarStills.gula, 400),
      proxyImg(ASSETS.jarStills.classic, 400),
    ],
    accentColor: '#8A5534',
    tagAr: 'هدية مثالية',
    tagEn: 'Gift Ready',
    ingredientsAr: ['كلاسيك ٢٥٠ جم', 'جولا ميلاكا ٢٥٠ جم', 'قهوة كوبي ٢٥٠ جم', 'ملعقة خشب جوز هند'],
    shelfLifeAr: 'يحفظ مبرداً لمدة ٣٠ يوماً بعد الفتح',
    inStock: true,
  },
];

export interface GovernorateShipping {
  id: string;
  nameAr: string;
  nameEn: string;
  feeEgp: number;
  etaAr: string;
}

export const GOVERNORATES: GovernorateShipping[] = [
  { id: 'cairo', nameAr: 'القاهرة الكبرى', nameEn: 'Greater Cairo', feeEgp: 50, etaAr: 'خلال ٢٤ ساعة' },
  { id: 'giza', nameAr: 'الجيزة والشيخ زايد وأكتوبر', nameEn: 'Giza & 6th October', feeEgp: 50, etaAr: 'خلال ٢٤ ساعة' },
  { id: 'alex', nameAr: 'الإسكندرية والساحل', nameEn: 'Alexandria', feeEgp: 65, etaAr: 'خلال ٤٨ ساعة' },
  { id: 'delta', nameAr: 'الدلتا (المنصورة، طنطا، الزقازيق)', nameEn: 'Delta Cities', feeEgp: 70, etaAr: '٢ - ٣ أيام عمل' },
  { id: 'canal', nameAr: 'مدن القناة (الإسماعيلية، بورسعيد، السويس)', nameEn: 'Canal Cities', feeEgp: 75, etaAr: '٢ - ٣ أيام عمل' },
  { id: 'upper', nameAr: 'الصعيد والبحر الأحمر وشرم الشيخ', nameEn: 'Upper Egypt & Red Sea', feeEgp: 90, etaAr: '٣ - ٤ أيام عمل' },
];

export const FREE_SHIPPING_THRESHOLD_EGP = 600;

export const PROMO_CODES: Record<string, { discountPercent: number; labelAr: string }> = {
  KALAPA10: { discountPercent: 10, labelAr: 'خصم ١٠٪ على طلبك' },
  KAYA15: { discountPercent: 15, labelAr: 'خصم ١٥٪ خاص لعشاق كالابا' },
  EGYPT: { discountPercent: 10, labelAr: 'خصم ١٠٪ ترحيبي' },
};

export type PaymentMethodId =
  | 'instapay'
  | 'wallet'
  | 'fawry'
  | 'card'
  | 'cod'
  | 'installments';

export interface PaymentMethodSpec {
  id: PaymentMethodId;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  feeNoteAr: string;
  extraFeeEgp?: number;
  minOrderEgp?: number;
}

export const PAYMENT_METHODS: PaymentMethodSpec[] = [
  {
    id: 'instapay',
    nameAr: 'إنستا باي — InstaPay',
    nameEn: 'InstaPay Instant Transfer',
    subtitleAr: 'تحويل بنكي فوري بالجنيه المصري بدون رسوم إضافية',
    feeNoteAr: 'بدون رسوم',
  },
  {
    id: 'wallet',
    nameAr: 'المحافظ الإلكترونية',
    nameEn: 'Mobile Wallets (Vodafone / Orange / Etisalat / WE)',
    subtitleAr: 'فودافون كاش، أورانج كاش، اتصالات كاش، أو WE Pay',
    feeNoteAr: 'فوري ومؤمّن',
  },
  {
    id: 'fawry',
    nameAr: 'فوري — Fawry Pay',
    nameEn: 'Fawry Pay Reference Code',
    subtitleAr: 'احصل على كود دفع فوري وادفع نقداً في أقرب منفذ خلال ٤٨ ساعة',
    feeNoteAr: 'كود مرجعي فوري',
  },
  {
    id: 'card',
    nameAr: 'بطاقة ميزة / فيزا / ماستركارد',
    nameEn: 'Meeza / Visa / Mastercard',
    subtitleAr: 'دفع إلكتروني مشفّر يدعم جميع بطاقات البنوك المصرية وبطاقة ميزة',
    feeNoteAr: 'تشفير بنكي آمن',
  },
  {
    id: 'cod',
    nameAr: 'الدفع نقداً عند الاستلام',
    nameEn: 'Cash on Delivery (COD)',
    subtitleAr: 'ادفع للمندوب عند استلام طلبك ومعاينته بالجنيه المصري',
    feeNoteAr: '+١٥ ج.م (مجاناً فوق ٦٠٠ ج.م)',
    extraFeeEgp: 15,
  },
  {
    id: 'installments',
    nameAr: 'تقسيط بدون فوائد (فاليو / سهولة)',
    nameEn: '0% Installments (valU / Souhoola)',
    subtitleAr: 'قسّط مشترياتك على ٣ أو ٦ شهور بدون فوائد للطلبات فوق ٥٠٠ ج.م',
    feeNoteAr: '٠٪ فوائد',
    minOrderEgp: 500,
  },
];

export function formatEgp(amount: number, lang: 'ar' | 'en' = 'ar'): string {
  const rounded = Math.round(amount);
  if (lang === 'ar') {
    return `${rounded.toLocaleString('ar-EG')} ج.م`;
  }
  return `${rounded.toLocaleString('en-US')} EGP`;
}
