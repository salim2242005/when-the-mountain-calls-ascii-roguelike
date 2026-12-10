// Shared constants for When the Mountain Calls: canvas size, map size, the nine
// regions, gear, hazards, enemies and the colours the renderer paints with.
// Nothing here touches the DOM; it is data the world, renderer and shots share.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const MAP_W = 54;
export const MAP_H = 36;
export const TILE = 16;
export const MAP_X = 8;
export const MAP_Y = 8;

// The pass is a 3x3 grid of regions. Each region is a room 16 wide, 10 tall,
// set inside an 18x12 cell, so rooms are joined by 2-tile corridors.
export const REGION_COLS = 3;
export const REGION_ROWS = 3;
export const CELL_W = 18;
export const CELL_H = 12;
export const ROOM_W = 16;
export const ROOM_H = 10;

export const REGION_NAMES = [
  'Trailhead',
  'Pinewood',
  'Frost Hollow',
  'Goat Crag',
  'Misty Shelf',
  'Sunken Tarn',
  'Old Shrine',
  'Wind Gap',
  'The Summit',
];

export const TILE_FLOOR = '.';
export const TILE_SCREE = ',';
export const TILE_WALL = '#';
export const TILE_PINE = 'T';
export const TILE_CHASM = '^';
export const TILE_ICE = '=';
export const TILE_BLIZZARD = '*';
export const TILE_MIST = '~';
export const TILE_HEARTH = 'H';
export const TILE_SHRINE = 'S';
export const TILE_SIGN = '?';
export const TILE_ALTAR = 'X';
export const TILE_RELIC = '$';

// Gear: each one opens the way past one hazard. The name is what the panel shows.
export const GEAR = {
  rope: { name: 'Rope', glyph: '!', hazard: TILE_CHASM, hazardName: 'chasm' },
  crampons: { name: 'Crampons', glyph: '!', hazard: TILE_ICE, hazardName: 'ice' },
  cloak: { name: 'Warm Cloak', glyph: '!', hazard: TILE_BLIZZARD, hazardName: 'blizzard' },
  lantern: { name: 'Lantern', glyph: '!', hazard: TILE_MIST, hazardName: 'mist' },
};
export const GEAR_KEYS = ['rope', 'crampons', 'cloak', 'lantern'];

// Enemies the pass holds. `glyph` is what the map shows; `dmg` is what one hit
// costs the adventurer; `fearsTorch` ones flee from a burning torch.
export const ENEMIES = {
  wolf: { name: 'Crag Wolf', glyph: 'w', hp: 6, dmg: 2, fearsTorch: true },
  crow: { name: 'Stone Crow', glyph: 'c', hp: 4, dmg: 1, fearsTorch: true },
  troll: { name: 'Stone Troll', glyph: 't', hp: 10, dmg: 3, fearsTorch: false },
  beast: { name: 'The Beast', glyph: 'B', hp: 22, dmg: 4, fearsTorch: true },
};

export const PLAYER_MAX_HP = 24;
export const PLAYER_ATK = 3;
export const PLAYER_HEAVY_ATK = 6;
export const TORCH_DMG = 3;
export const RATION_HEAL = 8;
export const WAIT_HEAL = 1;

export const COLORS = {
  bg: '#0d1117',
  panelBg: '#161b22',
  panelLine: '#30363d',
  text: '#e6edf3',
  dim: '#8b949e',
  faint: '#484f58',
  gold: '#e3b341',
  hp: '#3fb950',
  hpLow: '#f85149',
  player: '#ffd60a',
  floor: '#c9d1d9',
  scree: '#7d8590',
  wall: '#6e7681',
  pine: '#3fb950',
  chasm: '#ff7b72',
  ice: '#79c0ff',
  blizzard: '#a5d6ff',
  mist: '#bc8cff',
  hearth: '#ffa657',
  shrine: '#39c5cf',
  sign: '#d2a8ff',
  altar: '#ff7b72',
  relic: '#e3b341',
  gear: '#56d364',
  wolf: '#ff7b72',
  crow: '#d2a8ff',
  troll: '#ffa657',
  beast: '#ff453a',
  banner: '#ffd60a',
};
