// The world: a seeded mountain pass of nine connected regions, one quest per
// seed, gear that gates danger, and a pass that changes on the way back.
// Pure logic, no DOM: the renderer draws this state, the autopilot drives it,
// and Node can import it to test the rules headlessly.

import {
  MAP_W, MAP_H, CELL_W, CELL_H, ROOM_W, ROOM_H, REGION_NAMES,
  TILE_FLOOR, TILE_SCREE, TILE_WALL, TILE_PINE, TILE_CHASM, TILE_ICE,
  TILE_BLIZZARD, TILE_MIST, TILE_HEARTH, TILE_SHRINE, TILE_SIGN, TILE_ALTAR,
  TILE_RELIC, GEAR, GEAR_KEYS, ENEMIES, PLAYER_MAX_HP, PLAYER_ATK,
  PLAYER_HEAVY_ATK, TORCH_DMG, RATION_HEAL, WAIT_HEAL,
} from './config.js';
import { createRandom } from './random.js';

const QUEST_KINDS = ['relic', 'curse', 'beast'];
const QUEST_LABEL = {
  relic: 'Recover the Sun Relic',
  curse: 'Break the mountain curse',
  beast: 'Drive out the Beast',
};

/** Room rectangle of region `index` (0..8) in the 3x3 grid. */
export function regionRect(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x: col * CELL_W + 1, y: row * CELL_H + 1, w: ROOM_W, h: ROOM_H };
}

/** Which region a tile belongs to, or -1 for corridors and the outer rock. */
export function regionAt(x, y) {
  const col = Math.floor(x / CELL_W);
  const row = Math.floor(y / CELL_H);
  if (col < 0 || col > 2 || row < 0 || row > 2) return -1;
  const rect = regionRect(row * 3 + col);
  if (x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h) {
    return row * 3 + col;
  }
  return -1;
}

function key(x, y) {
  return `${x},${y}`;
}

/** Breadth-first path over tiles the player can cross with `gear`. */
export function findPath(world, sx, sy, tx, ty, avoidEnemies = false) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map();
  const queue = [[sx, sy]];
  prev.set(key(sx, sy), null);
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      if (!walkableAt(world, nx, ny)) continue;
      if (avoidEnemies && enemyAt(world, nx, ny)) continue;
      if (nx === tx && ny === ty) {
        const path = [[nx, ny]];
        let cur = [cx, cy];
        while (cur) {
          path.unshift(cur);
          cur = prev.get(key(cur[0], cur[1])) ?? null;
        }
        path.shift();
        return path;
      }
      prev.set(k, [cx, cy]);
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** True when the player, carrying `gear`, may step on the tile. */
export function walkableAt(world, x, y) {
  if (x < 0 || x >= MAP_W || y < 0 || y >= MAP_H) return false;
  const tile = world.grid[y][x];
  if (tile === TILE_WALL || tile === TILE_PINE || tile === TILE_SHRINE
    || tile === TILE_SIGN || tile === TILE_ALTAR) return false;
  if (tile === TILE_CHASM) return world.player.gear.rope;
  if (tile === TILE_ICE) return world.player.gear.crampons;
  if (tile === TILE_BLIZZARD) return world.player.gear.cloak;
  if (tile === TILE_MIST) return world.player.gear.lantern;
  return true;
}

export function enemyAt(world, x, y) {
  for (const enemy of world.enemies) {
    if (enemy.x === x && enemy.y === y) return enemy;
  }
  return null;
}

function log(world, message) {
  world.log.push(message);
  if (world.log.length > 60) world.log.shift();
}

function randomFloorTile(world, rng, region) {
  const rect = regionRect(region);
  for (let tries = 0; tries < 60; tries += 1) {
    const x = rect.x + 1 + rng.int(rect.w - 2);
    const y = rect.y + 1 + rng.int(rect.h - 2);
    const tile = world.grid[y][x];
    if (tile !== TILE_FLOOR && tile !== TILE_SCREE) continue;
    if (world.player && world.player.x === x && world.player.y === y) continue;
    if (enemyAt(world, x, y)) continue;
    if (world.pickups.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return null;
}

/** Carve the corridor between two neighbouring regions; return its tiles. */
function carveCorridor(world, a, b) {
  const ra = regionRect(a);
  const rb = regionRect(b);
  const tiles = [];
  if (ra.y === rb.y) {
    // Side by side: a horizontal corridor at mid-height.
    const y = ra.y + Math.floor(ROOM_H / 2);
    const left = Math.min(ra.x + ra.w, rb.x + rb.w);
    const right = Math.max(ra.x, rb.x) - 1;
    for (let x = left; x <= right; x += 1) {
      world.grid[y][x] = TILE_FLOOR;
      tiles.push([x, y]);
    }
  } else {
    // One above the other: a vertical corridor at mid-width.
    const x = ra.x + Math.floor(ROOM_W / 2);
    const top = Math.min(ra.y + ra.h, rb.y + rb.h);
    const bottom = Math.max(ra.y, rb.y) - 1;
    for (let y = top; y <= bottom; y += 1) {
      world.grid[y][x] = TILE_FLOOR;
      tiles.push([x, y]);
    }
  }
  return tiles;
}

/** Build a fresh world from a seed. Every seed sets one quest. */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const world = {
    seed,
    grid: Array.from({ length: MAP_H }, () => Array(MAP_W).fill(TILE_WALL)),
    regions: Array.from({ length: 9 }, (_, i) => regionRect(i)),
    edges: [],
    quest: null,
    gate: null,
    player: {
      x: 0, y: 0, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP,
      torches: 2, rations: 2, feinted: false,
      gear: { rope: false, crampons: false, cloak: false, lantern: false },
    },
    enemies: [],
    pickups: [],
    shrine: null,
    sign: null,
    hearth: null,
    phase: 'out',
    changed: false,
    turns: 0,
    kills: 0,
    visited: new Set([0]),
    log: [],
    over: false,
    won: false,
    cause: '',
    clueKnown: false,
  };

  // Rooms.
  for (let i = 0; i < 9; i += 1) {
    const r = regionRect(i);
    for (let y = r.y; y < r.y + r.h; y += 1) {
      for (let x = r.x; x < r.x + r.w; x += 1) world.grid[y][x] = TILE_FLOOR;
    }
  }

  // Connect the regions: a random spanning tree, plus two extra loops so the
  // pass is never a single corridor — the return journey always has a choice.
  const neighbours = [];
  for (let i = 0; i < 9; i += 1) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    if (col < 2) neighbours.push([i, i + 1]);
    if (row < 2) neighbours.push([i, i + 3]);
  }
  const shuffled = rng.shuffle(neighbours);
  const parent = Array.from({ length: 9 }, (_, i) => i);
  function find(v) {
    while (parent[v] !== v) {
      parent[v] = parent[parent[v]];
      v = parent[v];
    }
    return v;
  }
  const treeEdges = [];
  const extraEdges = [];
  for (const [a, b] of shuffled) {
    if (find(a) !== find(b)) {
      parent[find(a)] = find(b);
      treeEdges.push([a, b]);
    } else {
      extraEdges.push([a, b]);
    }
  }
  const allEdges = treeEdges.concat(rng.shuffle(extraEdges).slice(0, 2));
  for (const [a, b] of allEdges) {
    const tiles = carveCorridor(world, a, b);
    world.edges.push({ a, b, tiles });
  }

  // Tree distances from the trailhead, for placing gear on the safe side.
  const dist = new Array(9).fill(-1);
  dist[0] = 0;
  const frontier = [0];
  while (frontier.length > 0) {
    const cur = frontier.shift();
    for (const [a, b] of treeEdges) {
      const next = a === cur ? b : b === cur ? a : -1;
      if (next !== -1 && dist[next] === -1) {
        dist[next] = dist[cur] + 1;
        frontier.push(next);
      }
    }
  }
  world.treeDist = dist;

  // The quest: one region (never the trailhead, and at least two corridors
  // from it, so the gate gear always has a safe-side home) and one of three tasks.
  const farRegions = [];
  for (let i = 1; i < 9; i += 1) {
    if (dist[i] >= 2) farRegions.push(i);
  }
  const questRegion = farRegions.length > 0 ? rng.pick(farRegions) : 1 + rng.int(8);
  const questKind = rng.pick(QUEST_KINDS);
  const questRoom = regionRect(questRegion);
  const questTarget = {
    x: questRoom.x + questRoom.w - 2,
    y: questRoom.y + questRoom.h - 2,
  };
  world.quest = {
    type: questKind,
    region: questRegion,
    label: QUEST_LABEL[questKind],
    target: questTarget,
    done: false,
  };

  // The gate: every corridor into the quest region runs over one hazard, and
  // the gear that crosses it waits in a region nearer the trailhead.
  const gateHazard = rng.pick(GEAR_KEYS);
  const gateGear = GEAR[gateHazard];
  for (const edge of world.edges) {
    if (edge.a !== questRegion && edge.b !== questRegion) continue;
    for (const [x, y] of edge.tiles) world.grid[y][x] = gateGear.hazard;
  }
  const nearRegions = [];
  for (let i = 1; i < 9; i += 1) {
    if (i !== questRegion && dist[i] !== -1 && dist[i] < dist[questRegion]) nearRegions.push(i);
  }
  const gearRegion = nearRegions.length > 0 ? rng.pick(nearRegions) : 0;
  const gearTile = randomFloorTile(world, rng, gearRegion);
  if (gearTile) {
    world.pickups.push({ kind: 'gear', gearKey: gateHazard, x: gearTile.x, y: gearTile.y });
  }
  world.gate = { hazard: gateGear.hazard, hazardName: gateGear.hazardName, gearKey: gateHazard, gearName: gateGear.name };

  // The other three gear pieces wait in the pass, each behind a small patch of
  // the hazard it crosses, guarding a ration or a torch.
  for (const gearKey of GEAR_KEYS) {
    if (gearKey === gateHazard) continue;
    const region = 1 + rng.int(8);
    if (region === questRegion) continue;
    const tile = randomFloorTile(world, rng, region);
    if (!tile) continue;
    world.pickups.push({ kind: 'gear', gearKey, x: tile.x, y: tile.y });
    const patchTile = randomFloorTile(world, rng, region);
    if (patchTile) {
      world.grid[patchTile.y][patchTile.x] = GEAR[gearKey].hazard;
      const stash = randomFloorTile(world, rng, region);
      if (stash) {
        world.pickups.push({
          kind: rng.chance(0.5) ? 'ration' : 'torch',
          x: stash.x, y: stash.y,
        });
      }
    }
  }

  // Scatter pines, rocks and scree inside the rooms, clear of the doors.
  for (let i = 0; i < 9; i += 1) {
    const r = regionRect(i);
    const pines = 2 + rng.int(3);
    for (let n = 0; n < pines; n += 1) {
      const x = r.x + 1 + rng.int(r.w - 2);
      const y = r.y + 1 + rng.int(r.h - 2);
      if (world.pickups.some((p) => p.x === x && p.y === y)) continue;
      if (world.grid[y][x] === TILE_FLOOR) world.grid[y][x] = TILE_PINE;
    }
    const rocks = 2 + rng.int(2);
    for (let n = 0; n < rocks; n += 1) {
      const x = r.x + 1 + rng.int(r.w - 2);
      const y = r.y + 1 + rng.int(r.h - 2);
      if (world.pickups.some((p) => p.x === x && p.y === y)) continue;
      if (world.grid[y][x] === TILE_FLOOR) world.grid[y][x] = TILE_WALL;
    }
    const scree = 4 + rng.int(5);
    for (let n = 0; n < scree; n += 1) {
      const x = r.x + rng.int(r.w);
      const y = r.y + rng.int(r.h);
      if (world.grid[y][x] === TILE_FLOOR) world.grid[y][x] = TILE_SCREE;
    }
  }

  // The quest's mark in its region.
  if (questKind === 'relic') {
    world.grid[questTarget.y][questTarget.x] = TILE_RELIC;
  } else if (questKind === 'curse') {
    world.grid[questTarget.y][questTarget.x] = TILE_ALTAR;
  } else {
    world.enemies.push({
      kind: 'beast', x: questTarget.x, y: questTarget.y,
      hp: ENEMIES.beast.hp, maxHp: ENEMIES.beast.hp,
    });
  }

  // The shrine holds the one true clue, early in the pass — in a region the
  // tree reaches before the quest region, so it is readable without any gear.
  const shrineCandidates = [];
  for (let i = 1; i < 9; i += 1) {
    if (dist[i] !== -1 && dist[i] < dist[questRegion]) shrineCandidates.push(i);
  }
  const shrineRegion = shrineCandidates.length > 0 ? rng.pick(shrineCandidates) : 1;
  const shrineTile = randomFloorTile(world, rng, shrineRegion);
  if (shrineTile) {
    world.grid[shrineTile.y][shrineTile.x] = TILE_SHRINE;
    world.shrine = { x: shrineTile.x, y: shrineTile.y, region: shrineRegion, read: false };
  }

  // A weathered sign carries a traveller's guess — a wrong region, on purpose.
  const wrongRegion = rng.pick([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => i !== questRegion));
  const signRegion = rng.pick([3, 4, 5, 6, 7, 8].filter((i) => i !== questRegion));
  const signTile = randomFloorTile(world, rng, signRegion);
  if (signTile) {
    world.grid[signTile.y][signTile.x] = TILE_SIGN;
    world.sign = { x: signTile.x, y: signTile.y, region: signRegion, read: false, wrongRegion };
  }

  // The hearth at the trailhead: home, and where a finished run must return.
  const home = regionRect(0);
  const hx = home.x + Math.floor(home.w / 2);
  const hy = home.y + Math.floor(home.h / 2);
  world.grid[hy][hx] = TILE_HEARTH;
  world.grid[hy + 1][hx] = TILE_FLOOR;
  world.hearth = { x: hx, y: hy };
  world.player.x = hx;
  world.player.y = hy + 1;

  // The things that live in the pass: wolves, crows and trolls, never at home.
  for (let i = 1; i < 9; i += 1) {
    const count = 1 + rng.int(2);
    for (let n = 0; n < count; n += 1) {
      const tile = randomFloorTile(world, rng, i);
      if (!tile) continue;
      let kind = 'wolf';
      if (i >= 6 && rng.chance(0.5)) kind = 'troll';
      else if (i >= 2 && rng.chance(0.4)) kind = 'crow';
      world.enemies.push({
        kind, x: tile.x, y: tile.y, hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp,
      });
    }
  }
  if (questKind !== 'beast') {
    const tile = randomFloorTile(world, rng, questRegion);
    if (tile) {
      world.enemies.push({
        kind: 'troll', x: tile.x, y: tile.y, hp: ENEMIES.troll.hp, maxHp: ENEMIES.troll.hp,
      });
    }
  }

  // A few spare rations and torches scattered in the pass.
  for (let n = 0; n < 3; n += 1) {
    const region = 1 + rng.int(8);
    const tile = randomFloorTile(world, rng, region);
    if (tile) world.pickups.push({ kind: n === 2 ? 'torch' : 'ration', x: tile.x, y: tile.y });
  }

  log(world, `Seed ${seed}. ${world.quest.label} — somewhere in the pass.`);
  log(world, 'Find the shrine. Its clue tells true.');
  return world;
}

// ---- the quest's end, and the pass changing behind you ----

function objectiveDone(world) {
  world.quest.done = true;
  world.phase = 'return';
  changePass(world);
  if (world.quest.type === 'relic') log(world, 'The Sun Relic is yours. Now get home.');
  else if (world.quest.type === 'curse') log(world, 'The curse breaks like ice. Now get home.');
  else log(world, 'The Beast is driven out. Now get home.');
}

/**
 * The return journey is never the same pass: rockfall blocks old ground, a
 * new shortcut opens, a storm moves in and fresh wolves stir. Every change is
 * checked against a path home with the gear the player carries; a change that
 * would seal the way back is taken back.
 */
export function changePass(world) {
  const rng = createRandom(world.seed * 7919 + 13);
  log(world, 'THE PASS HAS CHANGED behind you. The way back is not the way in.');
  world.changed = true;

  const rubble = [];
  for (let n = 0; n < 9; n += 1) {
    const region = 1 + rng.int(8);
    const tile = randomFloorTile(world, rng, region);
    if (!tile) continue;
    if (Math.abs(tile.x - world.player.x) + Math.abs(tile.y - world.player.y) < 3) continue;
    world.grid[tile.y][tile.x] = TILE_WALL;
    rubble.push(tile);
  }
  while (rubble.length > 0 && !findPath(world, world.player.x, world.player.y, world.hearth.x, world.hearth.y)) {
    const tile = rubble.pop();
    world.grid[tile.y][tile.x] = TILE_FLOOR;
  }

  // A new shortcut: carve a corridor between two regions that had none.
  const linked = new Set(world.edges.map((e) => `${Math.min(e.a, e.b)}-${Math.max(e.a, e.b)}`));
  const candidates = [];
  for (let i = 0; i < 9; i += 1) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    if (col < 2 && !linked.has(`${i}-${i + 1}`)) candidates.push([i, i + 1]);
    if (row < 2 && !linked.has(`${i}-${i + 3}`)) candidates.push([i, i + 3]);
  }
  if (candidates.length > 0) {
    const [a, b] = rng.pick(candidates);
    const tiles = carveCorridor(world, a, b);
    world.edges.push({ a, b, tiles });
    log(world, `A fresh scar opens between ${REGION_NAMES[a]} and ${REGION_NAMES[b]}.`);
  }

  // A storm moves into two rooms of the pass.
  const storm = [];
  for (let n = 0; n < 2; n += 1) {
    const region = 1 + rng.int(8);
    for (let m = 0; m < 4; m += 1) {
      const tile = randomFloorTile(world, rng, region);
      if (!tile) continue;
      world.grid[tile.y][tile.x] = TILE_BLIZZARD;
      storm.push(tile);
    }
  }
  while (storm.length > 0 && !findPath(world, world.player.x, world.player.y, world.hearth.x, world.hearth.y)) {
    const tile = storm.pop();
    world.grid[tile.y][tile.x] = TILE_FLOOR;
  }

  // Fresh wolves stir in the rooms between the quest and home.
  let spawned = 0;
  for (let tries = 0; tries < 20 && spawned < 2; tries += 1) {
    const region = 1 + rng.int(8);
    if (region === world.quest.region) continue;
    const tile = randomFloorTile(world, rng, region);
    if (!tile) continue;
    world.enemies.push({
      kind: 'wolf', x: tile.x, y: tile.y, hp: ENEMIES.wolf.hp, maxHp: ENEMIES.wolf.hp,
    });
    spawned += 1;
  }
  if (spawned > 0) log(world, 'Fresh wolves stir in the dark. They smell the relic on you.');
}

// ---- turns ----

function die(world, cause) {
  world.over = true;
  world.won = false;
  world.cause = cause;
  log(world, `You die — ${cause}. The mountain keeps you.`);
}

function win(world) {
  world.over = true;
  world.won = true;
  log(world, 'You reach the hearth at the trailhead. The mountain lets you go.');
}

function endPlayerTurn(world) {
  world.turns += 1;
  if (world.over) return;
  enemyTurn(world);
}

function attackEnemy(world, enemy, heavy) {
  const dmg = heavy ? PLAYER_HEAVY_ATK : PLAYER_ATK;
  enemy.hp -= dmg;
  world.player.feinted = false;
  log(world, heavy
    ? `Heavy strike! You hit the ${ENEMIES[enemy.kind].name} for ${dmg}.`
    : `You strike the ${ENEMIES[enemy.kind].name} for ${dmg}.`);
  if (enemy.hp <= 0) {
    world.enemies = world.enemies.filter((e) => e !== enemy);
    world.kills += 1;
    log(world, `The ${ENEMIES[enemy.kind].name} falls.`);
    if (enemy.kind === 'beast' && world.quest.type === 'beast' && !world.quest.done) {
      objectiveDone(world);
    }
  }
  endPlayerTurn(world);
}

function pickUp(world) {
  const { x, y } = world.player;
  const index = world.pickups.findIndex((p) => p.x === x && p.y === y);
  if (index === -1) return;
  const pickup = world.pickups[index];
  world.pickups.splice(index, 1);
  if (pickup.kind === 'gear') {
    world.player.gear[pickup.gearKey] = true;
    log(world, `You take the ${GEAR[pickup.gearKey].name}. The ${GEAR[pickup.gearKey].hazardName} will not stop you now.`);
  } else if (pickup.kind === 'ration') {
    world.player.rations = Math.min(5, world.player.rations + 1);
    log(world, 'You pocket a ration. (+1 ration)');
  } else {
    world.player.torches = Math.min(5, world.player.torches + 1);
    log(world, 'You pocket a torch. (+1 torch)');
  }
}

function readShrine(world) {
  world.shrine.read = true;
  world.clueKnown = true;
  log(world, `The shrine whispers: the ${world.quest.type === 'relic' ? 'Sun Relic' : world.quest.type === 'curse' ? 'curse' : 'Beast'} waits in ${REGION_NAMES[world.quest.region]} — region ${world.quest.region + 1}.`);
}

function readSign(world) {
  world.sign.read = true;
  log(world, `An old sign claims the quest hides in ${REGION_NAMES[world.sign.wrongRegion]} — a traveller's guess, not the shrine's word.`);
}

/** One step, one turn: move, bump-attack, or bump-read what stands there. */
export function tryMove(world, dx, dy) {
  if (world.over) return 'over';
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) return 'blocked';
  const enemy = enemyAt(world, nx, ny);
  if (enemy) {
    attackEnemy(world, enemy, world.player.feinted);
    return 'attack';
  }
  const tile = world.grid[ny][nx];
  if (tile === TILE_SHRINE) {
    if (!world.shrine.read) readShrine(world);
    else log(world, 'The shrine is silent now. Its clue is yours.');
    endPlayerTurn(world);
    return 'read';
  }
  if (tile === TILE_SIGN) {
    if (!world.sign.read) readSign(world);
    else log(world, 'The old sign says nothing new.');
    endPlayerTurn(world);
    return 'read';
  }
  if (tile === TILE_ALTAR) {
    if (world.quest.type === 'curse' && !world.quest.done) {
      world.grid[ny][nx] = TILE_FLOOR;
      log(world, 'You lay a hand on the altar. The curse breaks like ice.');
      objectiveDone(world);
    } else {
      log(world, 'The altar stands cold and empty.');
    }
    endPlayerTurn(world);
    return 'read';
  }
  if (!walkableAt(world, nx, ny)) {
    if (tile === TILE_CHASM || tile === TILE_ICE || tile === TILE_BLIZZARD || tile === TILE_MIST) {
      const gearKey = GEAR_KEYS.find((k) => GEAR[k].hazard === tile);
      log(world, `The ${GEAR[gearKey].hazardName} blocks the way — you need the ${GEAR[gearKey].name}.`);
    } else {
      log(world, 'Rock. No way through.');
    }
    return 'blocked';
  }
  world.player.x = nx;
  world.player.y = ny;
  const region = regionAt(nx, ny);
  if (region !== -1 && !world.visited.has(region)) {
    world.visited.add(region);
    log(world, `You enter ${REGION_NAMES[region]} — region ${region + 1} of 9.`);
  }
  if (tile === TILE_RELIC && world.quest.type === 'relic' && !world.quest.done) {
    world.grid[ny][nx] = TILE_FLOOR;
    log(world, 'You lift the Sun Relic. It is warm as a coal.');
    objectiveDone(world);
  }
  pickUp(world);
  if (world.phase === 'return' && nx === world.hearth.x && ny === world.hearth.y) {
    win(world);
    return 'win';
  }
  endPlayerTurn(world);
  return 'move';
}

/** Wait a turn: catch your breath, heal a little, let the pass move. */
export function doWait(world) {
  if (world.over) return;
  if (world.player.hp < world.player.maxHp) {
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + WAIT_HEAL);
    log(world, 'You wait, breathe, and mend a little. (+1 HP)');
  } else {
    log(world, 'You wait, listening to the mountain.');
  }
  endPlayerTurn(world);
}

/** Feint: spend a turn so the next strike lands heavy. */
export function doFeint(world) {
  if (world.over) return;
  world.player.feinted = true;
  log(world, 'You feint — your next strike will be heavy.');
  endPlayerTurn(world);
}

/** Burn a torch at the nearest adjacent enemy: damage, and the fearful flee. */
export function useTorch(world) {
  if (world.over) return 'over';
  if (world.player.torches <= 0) {
    log(world, 'No torches left.');
    return 'none';
  }
  const { x, y } = world.player;
  let target = null;
  for (const enemy of world.enemies) {
    if (Math.abs(enemy.x - x) + Math.abs(enemy.y - y) === 1) {
      if (!target || enemy.hp < target.hp) target = enemy;
    }
  }
  if (!target) {
    log(world, 'Nothing close enough to burn.');
    return 'none';
  }
  world.player.torches -= 1;
  target.hp -= TORCH_DMG;
  log(world, `The torch flares. The ${ENEMIES[target.kind].name} takes ${TORCH_DMG}.`);
  if (target.hp <= 0) {
    world.enemies = world.enemies.filter((e) => e !== target);
    world.kills += 1;
    log(world, `The ${ENEMIES[target.kind].name} falls, burning.`);
    if (target.kind === 'beast' && world.quest.type === 'beast' && !world.quest.done) {
      objectiveDone(world);
    }
  } else if (ENEMIES[target.kind].fearsTorch) {
    flee(world, target, 2);
    log(world, `The ${ENEMIES[target.kind].name} flees from the flame.`);
  }
  endPlayerTurn(world);
  return 'torch';
}

/** Eat a ration: a turn spent healing instead of fighting. */
export function useRation(world) {
  if (world.over) return 'over';
  if (world.player.rations <= 0) {
    log(world, 'No rations left.');
    return 'none';
  }
  if (world.player.hp >= world.player.maxHp) {
    log(world, 'You are already hale. Save the ration.');
    return 'none';
  }
  world.player.rations -= 1;
  world.player.hp = Math.min(world.player.maxHp, world.player.hp + RATION_HEAL);
  log(world, `You eat a ration. (+${RATION_HEAL} HP)`);
  endPlayerTurn(world);
  return 'ration';
}

/** Push an enemy away from the player, one tile at a time, while it can move. */
function flee(world, enemy, steps) {
  for (let n = 0; n < steps; n += 1) {
    const dx = Math.sign(enemy.x - world.player.x);
    const dy = Math.sign(enemy.y - world.player.y);
    const options = [];
    if (dx !== 0) options.push([dx, 0]);
    if (dy !== 0) options.push([0, dy]);
    if (dx !== 0 && dy !== 0) options.push([dx, dy]);
    let moved = false;
    for (const [sx, sy] of options) {
      const nx = enemy.x + sx;
      const ny = enemy.y + sy;
      if (!walkableAt(world, nx, ny)) continue;
      if (enemyAt(world, nx, ny)) continue;
      if (world.player.x === nx && world.player.y === ny) continue;
      enemy.x = nx;
      enemy.y = ny;
      moved = true;
      break;
    }
    if (!moved) break;
  }
}

/** Every living thing in the pass takes its turn after yours. */
export function enemyTurn(world) {
  const rng = createRandom(world.seed * 31 + world.turns * 7 + 5);
  for (const enemy of world.enemies.slice()) {
    if (world.over) return;
    const dist = Math.abs(enemy.x - world.player.x) + Math.abs(enemy.y - world.player.y);
    if (dist === 1) {
      world.player.hp -= ENEMIES[enemy.kind].dmg;
      log(world, `The ${ENEMIES[enemy.kind].name} hits you for ${ENEMIES[enemy.kind].dmg}.`);
      if (world.player.hp <= 0) {
        world.player.hp = 0;
        die(world, `slain by the ${ENEMIES[enemy.kind].name}`);
        return;
      }
      continue;
    }
    let step = null;
    if (dist <= 5) {
      // Hunt: close the gap, wider axis first.
      const dx = Math.sign(world.player.x - enemy.x);
      const dy = Math.sign(world.player.y - enemy.y);
      const options = Math.abs(world.player.x - enemy.x) >= Math.abs(world.player.y - enemy.y)
        ? [[dx, 0], [0, dy], [0, -dy], [-dx, 0]]
        : [[0, dy], [dx, 0], [-dx, 0], [0, -dy]];
      for (const [sx, sy] of options) {
        if (sx === 0 && sy === 0) continue;
        const nx = enemy.x + sx;
        const ny = enemy.y + sy;
        if (!enemyWalkable(world, nx, ny)) continue;
        step = [sx, sy];
        break;
      }
    } else if (rng.chance(0.5)) {
      // Wander: drift, never into rock or hazard.
      const options = rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      for (const [sx, sy] of options) {
        const nx = enemy.x + sx;
        const ny = enemy.y + sy;
        if (!enemyWalkable(world, nx, ny)) continue;
        step = [sx, sy];
        break;
      }
    }
    if (step) {
      enemy.x += step[0];
      enemy.y += step[1];
    }
  }
}

/** Tiles an enemy may step on: open ground, never a hazard, never occupied. */
function enemyWalkable(world, x, y) {
  if (x < 0 || x >= MAP_W || y < 0 || y >= MAP_H) return false;
  const tile = world.grid[y][x];
  if (tile !== TILE_FLOOR && tile !== TILE_SCREE && tile !== TILE_HEARTH && tile !== TILE_RELIC) return false;
  if (enemyAt(world, x, y)) return false;
  if (world.player.x === x && world.player.y === y) return false;
  return true;
}
