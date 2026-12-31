// Where things are inside each background, in the pixels of the original picture.
// `top` is the upper edge of the shelter walls and `floor` the line the feet may not cross upwards;
// both run from left to right. Everything on or below `top` counts as being in the shelter.
// Zones are tested in order; the last one has no polygon and catches the rest.

export const SPRITES = {
  home: { core: 'core_home', act: 'act_home', shelter: 'shel_base' },
};

/** Frames of the shared "core" sheets. */
export const CORE = { idle: 0, walk: [1, 2], land: 3, dangle: [4, 5], confused: 6, happy: 7 };

/** Each activity alternates two frames: `f` frame numbers, `beat` ms per frame, `fx` a small effect. */
export const SHELTER_ACTS = {
  phone: { sheet: 'shelter', f: [0, 1], beat: [1500, 800], fx: 'laugh', sound: 'giggle' },
  snack: { sheet: 'shelter', f: [2, 3], beat: [420, 620], fx: 'crumbs', sound: 'crunch' },
  nap: { sheet: 'shelter', f: [4, 5], beat: [1100, 1100], fx: 'zzz', sound: 'snore', lie: true },
  radio: { sheet: 'shelter', f: [6, 7], beat: [1000, 900], fx: 'waves', sound: 'static' },
};

export const ACTS = {
  home: {
    news: { sheet: 'act', f: [0, 1], beat: [1300, 900], fx: 'shock', sound: 'paper' },
    eat: { sheet: 'act', f: [2, 3], beat: [560, 760], fx: 'yum', sound: 'slurp' },
    brush: { sheet: 'act', f: [4, 5], beat: [260, 260], fx: 'bubbles', sound: 'brush' },
    sleep: { sheet: 'act', f: [6, 7], beat: [1100, 1100], fx: 'zzz', sound: 'snore', lie: true },
  },
};

export const SCENES = {
  home: {
    sign: 'ממ"ד',
    start: 'living',
    portrait: {
      size: [1122, 1402], hero: 338, keep: 0.93,
      top: [[0, 902], [540, 643], [1122, 934]],
      floor: [[0, 1165], [330, 1015], [690, 1015], [1122, 1160]],
      sign: { at: [331, 804], size: 27 },
      shelter: { chair: [200, 1100], shelf: [560, 1050], mattress: [885, 985] },
      zones: [
        { id: 'living', act: 'news', at: [150, 668], roam: [330, 770], poly: [[0, 270], [245, 455], [565, 625], [540, 650], [0, 910]] },
        { id: 'kitchen', act: 'eat', at: [905, 742], roam: [690, 742], poly: [[565, 600], [1122, 255], [1122, 940], [540, 650]] },
        { id: 'bath', act: 'brush', at: [722, 492], roam: [625, 535], poly: [[245, 375], [1010, 0], [1122, 0], [1122, 265], [560, 605], [245, 460]] },
        { id: 'bedroom', act: 'sleep', at: [322, 222], roam: [205, 385] },
      ],
    },
    landscape: {
      size: [1536, 1024], hero: 308, keep: 1,
      top: [[0, 672], [795, 342], [1536, 660]],
      floor: [[0, 922], [470, 728], [920, 728], [1536, 915]],
      sign: { at: [458, 541], size: 30 },
      shelter: { chair: [265, 850], shelf: [770, 755], mattress: [1236, 738] },
      zones: [
        { id: 'living', act: 'news', at: [160, 448], roam: [560, 300], poly: [[0, 30], [250, 200], [735, 285], [880, 350], [795, 350], [0, 680]] },
        { id: 'kitchen', act: 'eat', at: [1290, 452], roam: [1000, 430], poly: [[880, 360], [1536, 45], [1536, 670], [795, 350]] },
        { id: 'bath', act: 'brush', at: [1040, 268], roam: [860, 330], poly: [[600, 95], [790, 0], [1536, 0], [1536, 55], [880, 362], [735, 290], [600, 130]] },
        { id: 'bedroom', act: 'sleep', at: [482, 150], roam: [640, 270] },
      ],
    },
  },
};
