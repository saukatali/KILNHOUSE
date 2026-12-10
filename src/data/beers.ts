export type IngredientType =
  | 'hop'
  | 'grapefruit'
  | 'grain'
  | 'lime'
  | 'salt'
  | 'bean'
  | 'nib'
  | 'oat'
  | 'lemon'
  | 'mango'
  | 'kokum'
  | 'berry';

export type LabelMotif = 'flames' | 'waves' | 'stars' | 'rays' | 'halftone' | 'rings';

export type BreathType = 'fire' | 'frost' | 'steam' | 'sparkle' | 'juice' | 'sour';

export interface BeerMark {
  phrase: string;
  title: string;
  note: string;
  style: 'highlight' | 'underline' | 'ring';
}

export interface TastingNote {
  title: string;
  text: string;
  color: string;
  textColor: '#16120e' | '#f7f3eb';
}

export interface BeerProduct {
  index: number;
  number: string;
  id: string;
  name: string;
  shortName: string;
  style: string;
  release: string;
  abv: string;
  ibu: number;
  volume: string;
  price: number;
  serveTemp: number;
  pourNote: string;
  blurb: string;
  description: string;
  features: [string, string, string];
  marks: [BeerMark, BeerMark, BeerMark];
  tastingNotes: [TastingNote, TastingNote, TastingNote];
  windUnit: string;
  motif: LabelMotif;
  breath: BreathType;
  ingredients: [IngredientType, IngredientType, IngredientType];
  colors: {
    can: string;
    canSecondary: string;
    labelInk: string;
    accent: string;
    deep: string;
    bgWash: string;
    swipePrimary: string;
    swipeSecondary: string;
    lid: string;
    liquid: string;
    foam: string;
    cardBg: string;
    cardEdge: string;
    barcode: string;
  };
}

export const BEERS: BeerProduct[] = [
  {
    index: 0,
    number: '01',
    id: 'ember',
    name: 'EMBER',
    shortName: 'EMBER',
    style: 'West Coast IPA',
    release: 'Core Batch 01',
    abv: '6.5%',
    ibu: 62,
    volume: '500 ml',
    price: 240,
    serveTemp: 5,
    pourNote: 'ember pours bright gold',
    blurb: 'Our loudest can. Piney resin up front, a flash of grapefruit, and a bitterness that knows exactly when to leave.',
    description:
      'Our loudest can. Piney resin up front, a flash of grapefruit, and a bitterness that knows exactly when to leave. Brewed for people who read the hop bill first.',
    features: ['Double dry-hopped Citra & Mosaic', 'Unfiltered West Coast snap', 'Dry toasted caramel finish'],
    marks: [
      {
        phrase: 'loudest can.',
        title: 'Loudest can',
        note: 'Sixteen grams of Pacific Northwest hops packed into every single litre.',
        style: 'highlight',
      },
      {
        phrase: 'flash of grapefruit,',
        title: 'Flash of grapefruit',
        note: 'Pithy citrus from a heavy whirlpool of Citra.',
        style: 'underline',
      },
      {
        phrase: 'hop bill',
        title: 'The hop bill',
        note: 'Simcoe for pine, Citra for rind, Mosaic for that sticky green lift.',
        style: 'ring',
      },
    ],
    tastingNotes: [
      {
        title: 'GRAPEFRUIT',
        text: 'Pithy citrus from a heavy whirlpool of Citra.',
        color: '#f29f52',
        textColor: '#16120e',
      },
      {
        title: 'TOASTED MALT',
        text: 'A thin crust of caramel to hold it all up.',
        color: '#14110f',
        textColor: '#f7f3eb',
      },
      {
        title: 'PINE RESIN',
        text: 'Mosaic dry-hop, sticky and green.',
        color: '#2d6338',
        textColor: '#f7f3eb',
      },
    ],
    windUnit: 'HOPS',
    motif: 'flames',
    breath: 'fire',
    ingredients: ['hop', 'grapefruit', 'grain'],
    colors: {
      can: '#d8381e',
      canSecondary: '#f19c1e',
      labelInk: '#f7efe3',
      accent: '#d23a22',
      deep: '#782214',
      bgWash: '#e78772',
      swipePrimary: '#cf2f18',
      swipeSecondary: '#eb7a61',
      lid: '#d6d9de',
      liquid: '#c85a17',
      foam: '#f8eedc',
      cardBg: '#9a5449',
      cardEdge: '#5e2319',
      barcode: '8 901234 240017',
    },
  },
  {
    index: 1,
    number: '02',
    id: 'tide',
    name: 'TIDE',
    shortName: 'TIDE',
    style: 'Coastal Lager',
    release: 'Core Batch 02',
    abv: '4.8%',
    ibu: 18,
    volume: '500 ml',
    price: 190,
    serveTemp: 3,
    pourNote: 'tide pours crystal pale',
    blurb: 'Lagered for six slow weeks and finished with a pinch of sea salt. Clean, cold and gone before you notice.',
    description:
      'Lagered for six slow weeks and finished with a pinch of sea salt. Clean, cold and gone before you notice. Built for humid evenings and loud plastic chairs.',
    features: ['Six-week cold conditioning', 'Gokarna sea salt pinch', 'Fresh key lime zest'],
    marks: [
      {
        phrase: 'six slow weeks',
        title: 'Six slow weeks',
        note: 'Conditioned at 1°C until every rough edge drops bright and clean.',
        style: 'highlight',
      },
      {
        phrase: 'pinch of sea salt.',
        title: 'Coastal sea salt',
        note: 'Unrefined west-coast salt that lifts the lime and keeps the finish crisp.',
        style: 'underline',
      },
      {
        phrase: 'gone before you notice.',
        title: 'Crushable clarity',
        note: 'Low bitterness and feathery carbonation built for hot Bengaluru afternoons.',
        style: 'ring',
      },
    ],
    tastingNotes: [
      {
        title: 'KEY LIME',
        text: 'Bright coastal squeeze right on the nose.',
        color: '#88c440',
        textColor: '#16120e',
      },
      {
        title: 'SEA SALT',
        text: 'Mineral snap that pulls you back for sip two.',
        color: '#dce9f9',
        textColor: '#16120e',
      },
      {
        title: 'CRISP MALT',
        text: 'Light pilsner biscuit, zero heaviness.',
        color: '#1b3e96',
        textColor: '#f7f3eb',
      },
    ],
    windUnit: 'LIMES',
    motif: 'waves',
    breath: 'frost',
    ingredients: ['lime', 'salt', 'grain'],
    colors: {
      can: '#1849c6',
      canSecondary: '#467ef2',
      labelInk: '#f4f7fc',
      accent: '#2457d6',
      deep: '#152d70',
      bgWash: '#7ea2eb',
      swipePrimary: '#1d4fd2',
      swipeSecondary: '#6590ed',
      lid: '#d6d9de',
      liquid: '#dfb438',
      foam: '#fcfaf3',
      cardBg: '#5e7da9',
      cardEdge: '#21407a',
      barcode: '8 901234 190025',
    },
  },
  {
    index: 2,
    number: '03',
    id: 'nightjar',
    name: 'NIGHTJAR',
    shortName: 'NIGHTJAR',
    style: 'Coffee Oat Stout',
    release: 'Core Batch 03',
    abv: '7.2%',
    ibu: 35,
    volume: '500 ml',
    price: 260,
    serveTemp: 9,
    pourNote: 'nightjar pours pitch velvet',
    blurb: 'Midnight in a can. Cold-brewed estate coffee, a silky oat body and roasted cacao nibs.',
    description:
      'Midnight in a can. Cold-brewed estate coffee, a silky oat body and roasted cacao nibs. Pours pitch black with a tan head that refuses to collapse.',
    features: ['Chikmagalur estate cold brew', 'Flaked oat velvet body', 'Single-origin cacao nibs'],
    marks: [
      {
        phrase: 'Midnight in a can.',
        title: 'Midnight in a can',
        note: 'Dark chocolate malt and roasted barley steeped for zero acrid bite.',
        style: 'highlight',
      },
      {
        phrase: 'estate coffee,',
        title: 'Chikmagalur cold brew',
        note: 'Steeped cold for 20 hours and folded in post-fermentation for bright aroma.',
        style: 'underline',
      },
      {
        phrase: 'roasted cacao nibs.',
        title: 'Cacao nibs',
        note: 'Crushed Idukki cacao adds bittersweet dark truffle depth.',
        style: 'ring',
      },
    ],
    tastingNotes: [
      {
        title: 'COLD BREW',
        text: 'Estate peaberry roast, smooth and fragrant.',
        color: '#422818',
        textColor: '#f7f3eb',
      },
      {
        title: 'CACAO NIBS',
        text: 'Dark chocolate snap with a dry cocoa finish.',
        color: '#c9962f',
        textColor: '#16120e',
      },
      {
        title: 'SILKY OATS',
        text: 'Creamy, pillowy mouthfeel without the syrup.',
        color: '#1a1612',
        textColor: '#f7f3eb',
      },
    ],
    windUnit: 'BEANS',
    motif: 'stars',
    breath: 'steam',
    ingredients: ['bean', 'nib', 'oat'],
    colors: {
      can: '#14110e',
      canSecondary: '#c9962f',
      labelInk: '#e3b54f',
      accent: '#c9962f',
      deep: '#543c0e',
      bgWash: '#d9c08a',
      swipePrimary: '#ba8925',
      swipeSecondary: '#dfbe75',
      lid: '#d6a438',
      liquid: '#1e120b',
      foam: '#d5b78c',
      cardBg: '#b8a989',
      cardEdge: '#5c4b27',
      barcode: '8 901234 260039',
    },
  },
  {
    index: 3,
    number: '04',
    id: 'golden-hour',
    name: 'GOLDEN HOUR',
    shortName: 'GOLDEN\nHOUR',
    style: 'Czech Pilsner',
    release: 'Core Batch 04',
    abv: '5.0%',
    ibu: 32,
    volume: '500 ml',
    price: 200,
    serveTemp: 4,
    pourNote: 'golden hour pours liquid sun',
    blurb: 'Brewed with Saaz hops and floor-malted barley. Golden, snappy and bright.',
    description:
      'Brewed with Saaz hops and floor-malted barley. Golden, snappy and bright. A noble spicy sting tucked under warm bread crust and late-afternoon sun.',
    features: ['100% Bohemian Saaz hops', 'Floor-malted Moravian barley', 'Soft Bengaluru brewing water'],
    marks: [
      {
        phrase: 'Saaz hops',
        title: 'Noble Saaz hops',
        note: 'Earthy, herbal, peppery—added in three gentle kettle charges.',
        style: 'highlight',
      },
      {
        phrase: 'floor-malted barley.',
        title: 'Floor-malted barley',
        note: 'Decoction-mashed for rich honeyed bread crust without sweetness.',
        style: 'underline',
      },
      {
        phrase: 'snappy and bright.',
        title: 'Snappy finish',
        note: '32 IBU of clean noble bitterness that resets the palate immediately.',
        style: 'ring',
      },
    ],
    tastingNotes: [
      {
        title: 'SAAZ SPICE',
        text: 'Herbal floral lift with a crisp noble snap.',
        color: '#6b942d',
        textColor: '#f7f3eb',
      },
      {
        title: 'WARM BARLEY',
        text: 'Honeyed bread crust from floor-malted grain.',
        color: '#e9a800',
        textColor: '#16120e',
      },
      {
        title: 'LEMON PEEL',
        text: 'Sunny citrus brightness at the edge of the sip.',
        color: '#1a150e',
        textColor: '#f7f3eb',
      },
    ],
    windUnit: 'GRAINS',
    motif: 'rays',
    breath: 'sparkle',
    ingredients: ['lemon', 'hop', 'grain'],
    colors: {
      can: '#e8a900',
      canSecondary: '#f7cf36',
      labelInk: '#20190c',
      accent: '#e9a800',
      deep: '#785300',
      bgWash: '#f1cf76',
      swipePrimary: '#dfa000',
      swipeSecondary: '#f3cb63',
      lid: '#d6d9de',
      liquid: '#e0a214',
      foam: '#fdf7e6',
      cardBg: '#d8c78d',
      cardEdge: '#806923',
      barcode: '8 901234 200041',
    },
  },
  {
    index: 4,
    number: '05',
    id: 'haze',
    name: 'HAZE',
    shortName: 'HAZE',
    style: 'Mango NEIPA',
    release: 'Core Batch 05',
    abv: '6.8%',
    ibu: 25,
    volume: '500 ml',
    price: 250,
    serveTemp: 6,
    pourNote: 'haze pours thick sunrise',
    blurb: 'Alphonso mango folded into a cloud of oats and Galaxy hops. Juicy, soft and opaque.',
    description:
      'Alphonso mango folded into a cloud of oats and Galaxy hops. Juicy, soft and opaque. Zero harsh bitterness—just ripe orchard pulp in a frosty tallboy.',
    features: ['Ratnagiri Alphonso puree', 'Galaxy & El Dorado dry-hop', 'Pillow-soft wheat & oat haze'],
    marks: [
      {
        phrase: 'Alphonso mango',
        title: 'Alphonso mango',
        note: 'Real Ratnagiri puree pitched at the tail of primary fermentation.',
        style: 'highlight',
      },
      {
        phrase: 'cloud of oats',
        title: 'Oat & wheat cloud',
        note: 'Thirty percent flaked oats for a lush, glowing golden opacity.',
        style: 'underline',
      },
      {
        phrase: 'Galaxy hops.',
        title: 'Australian Galaxy',
        note: 'Passionfruit and peach aromatics locked in with a cold dry-hop.',
        style: 'ring',
      },
    ],
    tastingNotes: [
      {
        title: 'ALPHONSO',
        text: 'Lush, sun-ripened mango straight from the crate.',
        color: '#ff7a45',
        textColor: '#16120e',
      },
      {
        title: 'GALAXY HOPS',
        text: 'Tropical passionfruit and soft stone-fruit mist.',
        color: '#d92f7b',
        textColor: '#f7f3eb',
      },
      {
        title: 'OAT CLOUD',
        text: 'Velvet-smooth body with barely a whisper of bite.',
        color: '#1b1411',
        textColor: '#f7f3eb',
      },
    ],
    windUnit: 'MANGOS',
    motif: 'halftone',
    breath: 'juice',
    ingredients: ['mango', 'hop', 'oat'],
    colors: {
      can: '#f47238',
      canSecondary: '#eb387f',
      labelInk: '#1c1512',
      accent: '#ff7a45',
      deep: '#8e3212',
      bgWash: '#f7a582',
      swipePrimary: '#f26b35',
      swipeSecondary: '#fa9c76',
      lid: '#d6d9de',
      liquid: '#e88b26',
      foam: '#fcf1df',
      cardBg: '#d98f6b',
      cardEdge: '#803a1c',
      barcode: '8 901234 250054',
    },
  },
  {
    index: 5,
    number: '06',
    id: 'kokum',
    name: 'KOKUM',
    shortName: 'KOKUM',
    style: 'Pink-Salt Sour',
    release: 'Core Batch 06',
    abv: '4.2%',
    ibu: 8,
    volume: '500 ml',
    price: 220,
    serveTemp: 4,
    pourNote: 'kokum pours ruby electric',
    blurb: 'Kettle-soured and steeped with wild Konkan kokum, then seasoned with pink salt.',
    description:
      'Kettle-soured and steeped with wild Konkan kokum, then seasoned with pink salt. Tart, electric magenta and dangerously refreshing from the first puckering sip.',
    features: ['Sun-dried Konkan kokum petals', 'Himalayan pink salt finish', 'Crisp lacto kettle sour'],
    marks: [
      {
        phrase: 'Kettle-soured',
        title: 'Clean kettle sour',
        note: 'Soured overnight to pH 3.4 for bright, zippy citrus-like tang.',
        style: 'highlight',
      },
      {
        phrase: 'wild Konkan kokum,',
        title: 'Wild Konkan kokum',
        note: 'Steeped whole sun-dried petals give deep plum tang and natural ruby colour.',
        style: 'underline',
      },
      {
        phrase: 'pink salt.',
        title: 'Himalayan pink salt',
        note: 'Balances the acidity and makes the berry fruit pop like chaat masala.',
        style: 'ring',
      },
    ],
    tastingNotes: [
      {
        title: 'WILD KOKUM',
        text: 'Deep coastal plum tang with a floral perfume.',
        color: '#9b2f7c',
        textColor: '#f7f3eb',
      },
      {
        title: 'PINK SALT',
        text: 'Saline zip that rounds the tart edge cleanly.',
        color: '#f2a2c4',
        textColor: '#16120e',
      },
      {
        title: 'RED BERRIES',
        text: 'Juicy hibiscus-berry pop on a featherweight frame.',
        color: '#1b1118',
        textColor: '#f7f3eb',
      },
    ],
    windUnit: 'PETALS',
    motif: 'rings',
    breath: 'sour',
    ingredients: ['kokum', 'salt', 'berry'],
    colors: {
      can: '#7b1d6d',
      canSecondary: '#eb6ca9',
      labelInk: '#f9ebf5',
      accent: '#9b2f7c',
      deep: '#4e133e',
      bgWash: '#c584b3',
      swipePrimary: '#8c2370',
      swipeSecondary: '#c164a7',
      lid: '#d6d9de',
      liquid: '#9c225c',
      foam: '#f7d5e6',
      cardBg: '#9a658a',
      cardEdge: '#4d1940',
      barcode: '8 901234 220068',
    },
  },
];

export const MODEL_CREDITS = [
  { item: '500 ml Beverage Can Silhouette', credit: 'Procedural Lathe & Extrude Assembly (inspired by HexaBerry Soda Cans, CC BY 4.0)' },
  { item: 'Botanical & Fruit Garnishes', credit: 'Procedural Multi-Part 3D Meshes (Hop Cone, Citrus, Mango, Kokum, Coffee Bean, Cacao, Barley, Salt, Leaf)' },
  { item: 'Pint Glass & Ballistic Pour Stream', credit: 'Procedural Lathe Vessel + Custom GLSL Vertex-Deformed Liquid Shader' },
  { item: 'Dive Tide & Condensation Shaders', credit: 'Custom GLSL Dual-Plane Beer Shader + Seeded Droplet/Runner Normal Maps' },
  { item: 'Kraft Six-Pack Carrier', credit: 'Procedural Die-Cut Cardboard Carrier with Scalloped Front & Fibre Texture' },
  { item: 'Typography', credit: 'Anybody, Fraunces, Inter Tight, Fredoka, Sedgwick Ave Display, Big Shoulders Display, Instrument Serif (Google Fonts)' },
];
