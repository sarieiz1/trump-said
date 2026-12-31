// Where things are inside each background, in the pixels of the original picture.
// `top` is the upper edge of the shelter walls and `floor` the line the feet may not cross upwards;
// both run from left to right. Everything on or below `top` counts as being in the shelter.
// Zones are tested in order; the last one has no polygon and catches the rest.

export const SPRITES = {
  home: { core: 'core_home', act: 'act_home', shelter: 'shel_base' },
  work: { core: 'core_home', act: 'act_work', shelter: 'shel_base' },
  market: { core: 'core_home', act: 'act_market', shelter: 'shel_base' },
  wedding: { core: 'core_wedding', act: 'act_wedding', shelter: 'shel_wedding' },
  vacation: { core: 'core_vacation', act: 'act_vacation', shelter: 'shel_vacation' },
};

/** Frames of the shared "core" sheets. */
export const CORE = { idle: 0, walk: [1, 2], land: 3, dangle: [4, 5], confused: 6, happy: 7 };

/** Each activity alternates two frames: `f` frame numbers, `beat` ms per frame, `fx` a small effect. */
const act = (n, beat, fx, sound, extra) => ({ sheet: 'act', f: [n, n + 1], beat, fx, sound, ...extra });

export const SHELTER_ACTS = {
  phone: { ...act(0, [1500, 800], 'laugh', 'giggle'), sheet: 'shelter' },
  snack: { ...act(2, [420, 620], 'crumbs', 'crunch'), sheet: 'shelter' },
  nap: { ...act(4, [1100, 1100], 'zzz', 'snore', { lie: true }), sheet: 'shelter' },
  radio: { ...act(6, [1000, 900], 'waves', 'static'), sheet: 'shelter' },
};

export const ACTS = {
  home: {
    news: act(0, [1300, 900], 'shock', 'paper'),
    eat: act(2, [560, 760], 'yum', 'slurp'),
    brush: act(4, [260, 260], 'bubbles', 'brush'),
    sleep: act(6, [1100, 1100], 'zzz', 'snore', { lie: true }),
  },
  work: {
    type: act(0, [170, 170], 'keys', 'keys'),
    coffee: act(2, [1100, 800], 'steam', 'sip'),
    present: act(4, [1100, 1000], 'idea', 'chart'),
    copy: act(6, [1000, 750], 'flash', 'copy'),
  },
  market: {
    melon: act(0, [420, 380], 'knock', 'knock'),
    cans: act(2, [430, 430], 'wobble', 'cans'),
    cart: act(4, [460, 460], 'speed', 'wheels', { ride: true }),
    paper: act(6, [1200, 900], 'laugh', 'beep'),
  },
  wedding: {
    dance: act(0, [330, 330], 'notes', 'clap', { bounce: true }),
    dinner: act(2, [560, 800], 'yum', 'crunch'),
    sweets: act(4, [900, 1000], 'crumbs', 'crunch'),
    pose: act(6, [900, 900], 'flash', 'shutter'),
  },
  vacation: {
    duck: act(0, [900, 700], 'splash', 'splash', { float: true }),
    tan: act(2, [1700, 1100], 'sun', 'sip', { lie: true }),
    luggage: act(4, [900, 900], 'effort', 'ding'),
    buffet: act(6, [800, 700], 'crumbs', 'cans'),
  },
};

// All backgrounds follow the same drawn plan, so walls and zones are shared.
const PORTRAIT = {
  size: [1122, 1402], hero: 338, keep: 0.93,
  top: [[0, 902], [540, 648], [1122, 932]],
  floor: [[0, 1165], [330, 1015], [690, 1015], [1122, 1160]],
  sign: [331, 804, 27],
  shelter: { chair: [200, 1130], shelf: [560, 1050], mattress: [887, 1000] },
};
const LANDSCAPE = {
  size: [1536, 1024], hero: 308, keep: 1,
  top: [[0, 676], [793, 342], [1536, 658]],
  floor: [[0, 922], [470, 728], [920, 728], [1536, 915]],
  sign: [457, 541, 30],
  shelter: { chair: [265, 860], shelf: [770, 755], mattress: [1236, 738] },
};
const POLYS = {
  portrait: {
    left: [[0, 270], [245, 455], [565, 625], [540, 655], [0, 910]],
    right: [[565, 600], [1122, 255], [1122, 940], [540, 655]],
    middle: [[245, 375], [1010, 0], [1122, 0], [1122, 265], [560, 605], [245, 460]],
  },
  landscape: {
    left: [[0, 30], [250, 200], [470, 345], [793, 350], [0, 684]],
    right: [[880, 360], [1536, 45], [1536, 668], [793, 350]],
    middle: [[600, 95], [790, 0], [1536, 0], [1536, 55], [880, 362], [735, 290], [600, 130]],
  },
};

/** `at` is where the feet stand (or the middle of the body when lying); `roam` a spot for a short stroll. */
function build(base, polys, zones, extra) {
  const ids = ['left', 'right', 'middle', 'back'];
  return {
    ...base,
    ...extra,
    zones: ids.map((id) => {
      const [name, at, roam, flip = 1] = zones[id];
      return { id, act: name, at, roam, flip, poly: polys[id] };
    }),
  };
}
const place = (sign, portrait, landscape) => ({
  sign,
  portrait: build(PORTRAIT, POLYS.portrait, portrait, { people: portrait.people ?? [] }),
  landscape: build(LANDSCAPE, POLYS.landscape, landscape, { people: landscape.people ?? [] }),
});

/** Background people: [sheet, frame, x, y, movement, share of the body that is visible]. */
export const SCENES = {
  home: place('ממ"ד', {
    left: ['news', [150, 668], [75, 800]], right: ['eat', [905, 742], [700, 690]],
    middle: ['brush', [722, 492], [625, 535]], back: ['sleep', [300, 214], [205, 385]],
  }, {
    left: ['news', [160, 448], [560, 300]], right: ['eat', [1290, 452], [1060, 400]],
    middle: ['brush', [900, 322], [860, 335]], back: ['sleep', [482, 150], [640, 270]],
  }),
  work: place('מרחב מוגן', {
    left: ['type', [318, 728], [85, 790], -1], right: ['present', [900, 745], [1040, 800]],
    middle: ['copy', [712, 440], [620, 520]], back: ['coffee', [238, 346], [205, 395]],
    people: [['npc_day', 0, 1062, 690, 'sway'], ['npc_day', 1, 75, 730, 'sway']],
  }, {
    left: ['type', [435, 462], [90, 560], -1], right: ['present', [1250, 492], [1440, 540]],
    middle: ['copy', [905, 322], [850, 335]], back: ['coffee', [610, 325], [530, 340]],
    people: [['npc_day', 0, 1440, 440, 'sway'], ['npc_day', 1, 330, 345, 'sway']],
  }),
  market: place('מרחב מוגן', {
    left: ['melon', [110, 800], [300, 730]], right: ['paper', [905, 748], [1050, 790]],
    middle: ['cart', [670, 482], [600, 535]], back: ['cans', [190, 378], [330, 330]],
    people: [['npc_day', 2, 965, 592, 'sway', 0.6], ['npc_day', 3, 672, 690, 'sway']],
  }, {
    left: ['melon', [90, 500], [560, 420]], right: ['paper', [1400, 500], [1180, 480]],
    middle: ['cart', [900, 322], [850, 335]], back: ['cans', [560, 332], [420, 290]],
    people: [['npc_day', 2, 1345, 400, 'sway', 0.6], ['npc_day', 3, 1075, 440, 'sway']],
  }),
  wedding: place('מרחב מוגן', {
    left: ['dance', [275, 700], [330, 620]], right: ['dinner', [960, 742], [1050, 790]],
    middle: ['sweets', [690, 486], [600, 540]], back: ['pose', [285, 345], [205, 395]],
    people: [['npc_wedding', 0, 985, 338, 'sway'], ['npc_wedding', 1, 85, 800, 'dance'], ['npc_wedding', 2, 470, 618, 'dance'], ['npc_wedding', 4, 105, 345, 'sway'], ['npc_wedding', 5, 135, 612, 'sway', 0.55]],
  }, {
    left: ['dance', [430, 440], [560, 330]], right: ['dinner', [1340, 480], [1180, 480]],
    middle: ['sweets', [905, 322], [850, 335]], back: ['pose', [600, 325], [560, 335]],
    people: [['npc_wedding', 0, 180, 450, 'dance'], ['npc_wedding', 3, 320, 340, 'dance'], ['npc_wedding', 2, 640, 402, 'dance'], ['npc_wedding', 4, 475, 300, 'sway']],
  }),
  vacation: place('מרחב מוגן', {
    left: ['duck', [215, 650], [420, 690]], right: ['buffet', [900, 720], [1040, 790]],
    middle: ['luggage', [650, 480], [600, 540]], back: ['tan', [322, 250], [300, 370]],
    people: [['npc_day', 4, 875, 350, 'sway', 0.6], ['npc_day', 5, 190, 395, 'sway']],
  }, {
    left: ['duck', [320, 478], [560, 350]], right: ['buffet', [1290, 480], [1180, 480]],
    middle: ['luggage', [905, 325], [850, 335]], back: ['tan', [350, 205], [560, 250]],
    people: [['npc_day', 4, 1165, 252, 'sway', 0.6], ['npc_day', 5, 600, 325, 'sway']],
  }),
};
