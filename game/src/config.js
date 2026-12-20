// Ember Canyon Mail Run — every tuning number, colour and leg palette in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Distances in the world are
// metres, speeds metres per second unless a name says knots or feet.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLANE = {
  cruiseSpeed: 54, // m/s, about 105 knots
  boostSpeed: 82,
  brakeSpeed: 33,
  accel: 14, // m/s^2 toward the target speed
  maxLateral: 30, // m/s sideways at full bank
  maxClimb: 17, // m/s up or down at full pitch
  startAltitude: 64, // metres above the river
  ceiling: 190,
  hull: 100,
  fuel: 100,
  fuelBurn: 0.34, // per second at cruise: a full tank covers roughly three legs
  fuelBurnBoost: 0.8,
  invulnerable: 1.2, // seconds of grace after a hit, so one pillar cannot drain the hull twice
  stallSpeed: 26, // below this the nose drops on its own: the brake has a floor for a reason
};

export const LEG = {
  length: 9200, // metres from takeoff to the runway threshold: about three minutes a leg
  approachFrom: 1500, // metres before the threshold where the approach phase begins
  runwayLength: 560,
  runwayHalfWidth: 17, // metres either side of the centreline that still counts as on the strip
  repairOnLanding: 30, // hull patched between legs
};

export const SCORE = {
  ring: 100,
  ringComboStep: 25,
  parcel: 150,
  fuel: 25,
  landingPerfect: 500,
  landingGood: 300,
  landingRough: 120,
};

export const DAMAGE = {
  pillar: 18,
  dust: 6,
  wallScrapePerSecond: 9,
  roughLanding: 10,
};

export const ENTITY = {
  poolSize: 96,
  spawnAhead: 2600, // metres of world kept populated ahead of the plane
  spawnGapMin: 230,
  spawnGapMax: 400,
  ringRadius: 17, // metres from the ring centre that still counts as threaded
  collectRadius: 11,
};

export const KIND_RING = 0;
export const KIND_PILLAR = 1;
export const KIND_PARCEL = 2;
export const KIND_FUEL = 3;
export const KIND_DUST = 4;

/** Sky and rock palettes, one per leg phase: golden hour, dusk, then dawn again. */
export const PALETTES = [
  {
    name: 'Golden hour',
    skyTop: '#2e4a7a', skyMid: '#7a6a9e', skyLow: '#e8956d', sun: '#ffd98a',
    mesa: '#5d4a6e', wallFar: '#8a5a4a', wallNear: '#b06a44', strata: '#c97e52',
    bank: '#a9744f', river: '#3f7f9e', riverLight: '#7fc4d8',
    cloud: 'rgba(255,214,178,0.85)', panel: '#1d2436', text: '#f4ead8', muted: '#c9b896',
    accent: '#ffb454', good: '#7dd87d', bad: '#ff7a6b',
  },
  {
    name: 'Dusk',
    skyTop: '#141c3d', skyMid: '#3c2f5e', skyLow: '#b0526b', sun: '#ff9d7a',
    mesa: '#33294d', wallFar: '#5e3d4d', wallNear: '#7d4a52', strata: '#96605c',
    bank: '#6e4a4a', river: '#2c4f74', riverLight: '#5d8fb8',
    cloud: 'rgba(214,178,214,0.7)', panel: '#161b2e', text: '#efe6f2', muted: '#b3a3c4',
    accent: '#ff9d6b', good: '#7dd87d', bad: '#ff7a6b',
  },
  {
    name: 'Dawn',
    skyTop: '#3a5f8a', skyMid: '#8a9ec4', skyLow: '#f2c184', sun: '#ffe9a8',
    mesa: '#5a5f7e', wallFar: '#96755a', wallNear: '#bd855c', strata: '#d49a68',
    bank: '#b98a5e', river: '#4a8fa8', riverLight: '#94d2e0',
    cloud: 'rgba(255,240,214,0.9)', panel: '#1d2436', text: '#f6efdc', muted: '#cbbd9a',
    accent: '#ffb454', good: '#7dd87d', bad: '#ff7a6b',
  },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-canyon-mail-run.best';

/** Metres per second to knots, and metres to feet, for the instruments. */
export const MS_TO_KNOTS = 1.94384;
export const M_TO_FEET = 3.28084;
