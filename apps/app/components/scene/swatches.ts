import type { HeroId } from "./catalog";

/**
 * Three display colours per palette for the editor's swatches (a dark top,
 * a light floor, an accent), and a frame colour for the no-WebGL fallback.
 * The scenes' own palettes live in scenes/village.ts, scenes/cake.ts,
 * scenes/flowers.ts and scenes/lighthouse.ts.
 */
export const SWATCHES: Record<
  HeroId,
  Record<string, [string, string, string]>
> = {
  village: {
    mixed: ["#7c3020", "#f7f1e3", "#3c4a66"],
    terracotta: ["#7a2e1c", "#f7f1e3", "#24602a"],
    slate: ["#3c4a66", "#f7f1e3", "#24602a"],
  },
  cake: {
    chocolate: ["#44200f", "#f7f1e3", "#5a1022"],
    berry: ["#5e152c", "#f7f1e3", "#1f3a24"],
    pistachio: ["#2e3e13", "#f7f1e3", "#5a1422"],
  },
  flowers: {
    rose: ["#9a1c48", "#f7f1e3", "#ffb0c8"],
    lilac: ["#5e3a9a", "#f7f1e3", "#d8c4ff"],
    sunset: ["#b0421a", "#f7f1e3", "#ffc090"],
  },
  lighthouse: {
    classic: ["#1c4882", "#f7f1e3", "#c82428"],
    teal: ["#125e6a", "#f7f1e3", "#1c8684"],
    sunset: ["#2a2a62", "#f7f1e3", "#e4683c"],
  },

  samosa: {
    brass: ["#66420f", "#f7f1e3", "#1f4a1c"],
    chutney: ["#24461f", "#f7f1e3", "#5a1c10"],
    tamarind: ["#5c1e1a", "#f7f1e3", "#1f4a1c"],
  },
  pizza: {
    tomato: ["#862418", "#f7f1e3", "#2a8a3a"],
    basil: ["#3c5a1c", "#f7f1e3", "#c82a2a"],
    truffle: ["#4a2e1e", "#f7f1e3", "#b07a2a"],
  },
  diwali: {
    kumkum: ["#6e1220", "#f7f1e3", "#ffb82e"],
    peacock: ["#0e3e4e", "#f7f1e3", "#20b0b4"],
    marigold: ["#7a3608", "#f7f1e3", "#ff8a14"],
  },
  bengaluru: {
    raintree: ["#1e622e", "#f7f1e3", "#e84a1e"],
    gulmohar: ["#a02a16", "#f7f1e3", "#f2b01e"],
    jacaranda: ["#523296", "#f7f1e3", "#8a62e0"],
    tabebuia: ["#96225e", "#f7f1e3", "#f07ab0"],
    lake: ["#126072", "#f7f1e3", "#f07ab0"],
    dusk: ["#263e8e", "#f7f1e3", "#f2b01e"],
  },
  backwaters: {
    monsoon: ["#0c4e56", "#f7f1e3", "#d04a8a"],
    lagoon: ["#1a4c80", "#f7f1e3", "#d04a8a"],
    paddy: ["#2a4e16", "#f7f1e3", "#e8c84a"],
  },
  bonsai: {
    juniper: ["#1a6236", "#f7f1e3", "#f06a5a"],
    maple: ["#a42e14", "#f7f1e3", "#f2b01e"],
    blossom: ["#9a2662", "#f7f1e3", "#f46aa4"],
  },
  biryani: {
    saffron: ["#5a2c0e", "#f7f1e3", "#1f4a1c"],
    mint: ["#243a18", "#f7f1e3", "#5a2610"],
    kokum: ["#521426", "#f7f1e3", "#1f4a1c"],
  },
  dosa: {
    leaf: ["#4c2e0e", "#f7f1e3", "#5a1c10"],
    ghee: ["#5a3a0c", "#f7f1e3", "#1f4a1c"],
    chilli: ["#5a1c0e", "#f7f1e3", "#1f4a1c"],
  },
  chai: {
    masala: ["#4c2a11", "#f7f1e3", "#1f4a1c"],
    elaichi: ["#2e3c13", "#f7f1e3", "#5a2610"],
    kulhad: ["#5d2611", "#f7f1e3", "#1f4a1c"],
  },
  burger: {
    classic: ["#4e2a12", "#f7f1e3", "#5e1410"],
    garden: ["#2a3e14", "#f7f1e3", "#5e1410"],
    smoky: ["#3a2a24", "#f7f1e3", "#6a1810"],
  },
  ramen: {
    shoyu: ["#462612", "#f7f1e3", "#5a1414"],
    miso: ["#4e3612", "#f7f1e3", "#1f3a24"],
    spicy: ["#5a180e", "#f7f1e3", "#1f3a24"],
  },
  sweets: {
    kesar: ["#5a3410", "#f7f1e3", "#6a1440"],
    pista: ["#2e4418", "#f7f1e3", "#6a1440"],
    rose: ["#5e1a32", "#f7f1e3", "#1f4a1c"],
  },
  holi: {
    gulal: ["#6e103e", "#f7f1e3", "#e82a7a"],
    sunshine: ["#7a4006", "#f7f1e3", "#ffc81a"],
    teal: ["#0c4a4c", "#f7f1e3", "#1ab0a0"],
  },
  eid: {
    sapphire: ["#1e409a", "#f7f1e3", "#ffd03a"],
    turquoise: ["#0e6468", "#f7f1e3", "#ffd03a"],
    amethyst: ["#5e2a92", "#f7f1e3", "#ffd03a"],
  },
  pongal: {
    terracotta: ["#6e2610", "#f7f1e3", "#f09a1e"],
    turmeric: ["#7a4c06", "#f7f1e3", "#d02a2a"],
    leaf: ["#1e4a1c", "#f7f1e3", "#f09a1e"],
  },
  onam: {
    marigold: ["#7a4214", "#f7f1e3", "#ffaa1a"],
    chethi: ["#8a2626", "#f7f1e3", "#e8342a"],
    vadamalli: ["#562a6a", "#f7f1e3", "#9a4ad0"],
  },
  lunar: {
    crimson: ["#9a1a1e", "#f7f1e3", "#ffdc70"],
    amber: ["#703a06", "#f7f1e3", "#d0202a"],
    jade: ["#126a44", "#f7f1e3", "#d0202a"],
  },
  halloween: {
    pumpkin: ["#8a3c08", "#f7f1e3", "#e06a10"],
    midnight: ["#3c2a82", "#f7f1e3", "#e06a10"],
    moss: ["#3e6226", "#f7f1e3", "#e06a10"],
  },
  wedding: {
    rose: ["#9e1e46", "#f7f1e3", "#ffde72"],
    marigold: ["#964a10", "#f7f1e3", "#f08a1c"],
    ivory: ["#866216", "#f7f1e3", "#e8c870"],
  },
  balloons: {
    candy: ["#a81a44", "#f7f1e3", "#ffc82e"],
    ocean: ["#1a4e96", "#f7f1e3", "#3ac8c4"],
    citrus: ["#a0560a", "#f7f1e3", "#9ad83a"],
  },

  monsoon: {
    rain: ["#1a5236", "#f7f1e3", "#8ea8ba"],
    emerald: ["#0e5a3e", "#f7f1e3", "#52bc52"],
    slate: ["#2a3a4a", "#f7f1e3", "#88b45c"],
  },
  beach: {
    lagoon: ["#12566c", "#f7f1e3", "#c82424"],
    coral: ["#862828", "#f7f1e3", "#1a5a8a"],
    deep: ["#172e74", "#f7f1e3", "#f0c01e"],
  },

  sunflower: {
    meadow: ["#1e5622", "#f7f1e3", "#ffdc3a"],
    gold: ["#7a4a0c", "#f7f1e3", "#ffdc3a"],
    sky: ["#174474", "#f7f1e3", "#ffdc3a"],
  },

  lotus: {
    teal: ["#15606e", "#f7f1e3", "#f26a9c"],
    jade: ["#1e6a52", "#f7f1e3", "#c82a5e"],
    dusk: ["#44388a", "#f7f1e3", "#e07ac8"],
  },

  cactus: {
    desert: ["#7a3c18", "#f7f1e3", "#2e8a42"],
    sage: ["#2c5236", "#f7f1e3", "#ff7ab0"],
    sunset: ["#842230", "#f7f1e3", "#2e8a42"],
  },
  banyan: {
    forest: ["#184e26", "#f7f1e3", "#d83a22"],
    olive: ["#444e14", "#f7f1e3", "#d83a22"],
    rust: ["#7e3212", "#f7f1e3", "#5ac84a"],
  },
  rajasthan: {
    sandstone: ["#92540e", "#f7f1e3", "#e83a8a"],
    rose: ["#9e2642", "#f7f1e3", "#ffe46a"],
    indigo: ["#263e92", "#f7f1e3", "#ffe46a"],
  },
  kashmir: {
    saffron: ["#a84210", "#f7f1e3", "#ffaa3a"],
    dawn: ["#961e1e", "#f7f1e3", "#f45a4a"],
    summer: ["#1e5a28", "#f7f1e3", "#92c858"],
  },
  goa: {
    sea: ["#1a5290", "#f7f1e3", "#ffe462"],
    lagoon: ["#105a66", "#f7f1e3", "#ff9a6a"],
    palm: ["#145a3c", "#f7f1e3", "#ffe462"],
  },
  gujarat: {
    sandstone: ["#92540e", "#f7f1e3", "#e83a8a"],
    indigo: ["#263e92", "#f7f1e3", "#e83a8a"],
    rose: ["#9e2642", "#f7f1e3", "#4a7ad0"],
  },
  "tamil-nadu": {
    earth: ["#9e3a16", "#f7f1e3", "#ffffff"],
    indigo: ["#263e92", "#f7f1e3", "#f4c82a"],
    leaf: ["#1a6636", "#f7f1e3", "#f4c82a"],
  },
  punjab: {
    soil: ["#864e12", "#f7f1e3", "#ffe03a"],
    indigo: ["#263e92", "#f7f1e3", "#ffe03a"],
    phulkari: ["#9a1e62", "#f7f1e3", "#ffe03a"],
  },
  "sikkim-tea": {
    tea: ["#1e5a28", "#f7f1e3", "#94cc5a"],
    mist: ["#1a4e44", "#f7f1e3", "#82c090"],
    rhododendron: ["#1e5a28", "#f7f1e3", "#e82c3e"],
  },
  himachal: {
    pine: ["#165a3a", "#f7f1e3", "#e05a8a"],
    snow: ["#164e40", "#f7f1e3", "#eaf0f6"],
    autumn: ["#1a4e30", "#f7f1e3", "#c4aa4a"],
  },
  delhi: {
    sandstone: ["#9e3214", "#f7f1e3", "#5aa83a"],
    lawn: ["#1a6636", "#f7f1e3", "#d04a2a"],
    indigo: ["#263e92", "#f7f1e3", "#d04a2a"],
    dusk: ["#662686", "#f7f1e3", "#d04a2a"],
    winter: ["#12626e", "#f7f1e3", "#d04a2a"],
    marigold: ["#a4420e", "#f7f1e3", "#5aa83a"],
  },
  "west-bengal": {
    leaf: ["#1a6636", "#f7f1e3", "#c83a22"],
    indigo: ["#263e92", "#f7f1e3", "#c83a22"],
    teal: ["#12626e", "#f7f1e3", "#c83a22"],
  },
  mumbai: {
    dusk: ["#662686", "#f7f1e3", "#1458a8"],
    slate: ["#3e4a58", "#f7f1e3", "#1458a8"],
    palm: ["#1a6636", "#f7f1e3", "#1458a8"],
    coral: ["#9e3232", "#f7f1e3", "#1458a8"],
    ochre: ["#8e620c", "#f7f1e3", "#1458a8"],
    teal: ["#12626e", "#f7f1e3", "#e0c082"],
  },
  jaipur: {
    sky: ["#1e5eb0", "#f7f1e3", "#ea8472"],
    indigo: ["#263e92", "#f7f1e3", "#ea8472"],
    teal: ["#12626e", "#f7f1e3", "#ea8472"],
    emerald: ["#1a6636", "#f7f1e3", "#ea8472"],
    saffron: ["#a4420e", "#f7f1e3", "#ea8472"],
    plum: ["#662686", "#f7f1e3", "#ea8472"],
  },
  paris: {
    slate: ["#26427e", "#f7f1e3", "#ffdc72"],
    garden: ["#166242", "#f7f1e3", "#ffdc72"],
    bordeaux: ["#9a2a56", "#f7f1e3", "#ffdc72"],
    bronze: ["#9a4a0e", "#f7f1e3", "#f25a8a"],
    plum: ["#7a308e", "#f7f1e3", "#ffdc72"],
    teal: ["#12626e", "#f7f1e3", "#f25a8a"],
  },
  "new-york": {
    midnight: ["#223676", "#f7f1e3", "#ffe252"],
    brownstone: ["#924216", "#f7f1e3", "#ffe252"],
    hudson: ["#12626e", "#f7f1e3", "#ffe252"],
    park: ["#166242", "#f7f1e3", "#ffe252"],
    theatre: ["#9a2a56", "#f7f1e3", "#ffe252"],
    dusk: ["#7a308e", "#f7f1e3", "#ffe252"],
  },
  tokyo: {
    indigo: ["#243a7e", "#f7f1e3", "#ffc2dc"],
    matcha: ["#166242", "#f7f1e3", "#ffc2dc"],
    sakura: ["#9a2a56", "#f7f1e3", "#ffe26a"],
    persimmon: ["#9a4a0e", "#f7f1e3", "#ffc2dc"],
    wisteria: ["#7a308e", "#f7f1e3", "#ffc2dc"],
    celadon: ["#12626e", "#f7f1e3", "#ffc2dc"],
  },
  london: {
    thames: ["#12626e", "#f7f1e3", "#d81e1e"],
    rain: ["#26427e", "#f7f1e3", "#d81e1e"],
    brick: ["#9a2a56", "#f7f1e3", "#ffe26a"],
    park: ["#166242", "#f7f1e3", "#d81e1e"],
    ale: ["#9a4a0e", "#f7f1e3", "#bce0f8"],
    dusk: ["#7a308e", "#f7f1e3", "#ffe26a"],
  },
  carousel: {
    ruby: ["#b02a30", "#f7f1e3", "#f0c040"],
    lagoon: ["#12626e", "#f7f1e3", "#f0c040"],
    plum: ["#7a308e", "#f7f1e3", "#f0c040"],
  },

  "hot-air-balloons": {
    sky: ["#1e4a96", "#f7f1e3", "#ffc82e"],
    dawn: ["#a8224e", "#f7f1e3", "#ffa83a"],
    harvest: ["#9a4a0e", "#f7f1e3", "#3a8a4a"],
  },

  castle: {
    royal: ["#243a7e", "#f7f1e3", "#d83a2e"],
    rose: ["#9a2a56", "#f7f1e3", "#3a62d0"],
    teal: ["#12626e", "#f7f1e3", "#8e4ad0"],
  },

  rocket: {
    night: ["#243a7e", "#f7f1e3", "#dc3228"],
    mars: ["#9a4a0e", "#f7f1e3", "#3262d8"],
    nebula: ["#7a308e", "#f7f1e3", "#f27a1e"],
  },

  "treasure-island": {
    lagoon: ["#12626e", "#f7f1e3", "#f6b81a"],
    ocean: ["#243a7e", "#f7f1e3", "#f6b81a"],
    sunset: ["#9a2a56", "#f7f1e3", "#f6b81a"],
  },

  seasons: {
    spring: ["#a02456", "#f7f1e3", "#f4a6c2"],
    summer: ["#1e6e3c", "#f7f1e3", "#86c24a"],
    autumn: ["#a24a12", "#f7f1e3", "#f6b82c"],
    winter: ["#165a3a", "#f7f1e3", "#c82028"],
  },
};
