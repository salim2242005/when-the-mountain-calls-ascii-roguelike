// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh world, steered by an autopilot that walks the
// pass the way a careful player would — gear first, shrine second, quest
// third, home last — and fights only when it can win. The same seed always
// gives the same frame, because the pilot only reads the world, never luck.

import { ENEMIES, PLAYER_ATK } from './config.js';
import {
  findPath, walkableAt, enemyAt, tryMove, doWait, doFeint, useTorch, useRation,
} from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

const PLAY_LIMIT = 200;
const RETURN_EXTRA_TURNS = 14;
const END_LIMIT = 2000;

function adjacentEnemy(world) {
  const { x, y } = world.player;
  for (const enemy of world.enemies) {
    if (Math.abs(enemy.x - x) + Math.abs(enemy.y - y) === 1) return enemy;
  }
  return null;
}

/** Distance to the nearest living foe, or Infinity when the pass is quiet. */
function nearestEnemyDist(world) {
  const { x, y } = world.player;
  let nearest = Infinity;
  for (const enemy of world.enemies) {
    nearest = Math.min(nearest, Math.abs(enemy.x - x) + Math.abs(enemy.y - y));
  }
  return nearest;
}

/** The nearest walkable tile beside an impassable goal, by shortest path. */
function bestApproach(world, tx, ty) {
  const { x, y } = world.player;
  let best = null;
  let bestPath = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (!walkableAt(world, nx, ny)) continue;
    if (enemyAt(world, nx, ny)) continue;
    const path = findPath(world, x, y, nx, ny, true)
      ?? findPath(world, x, y, nx, ny, false);
    if (!path) continue;
    if (bestPath === null || path.length < bestPath.length) {
      best = { x: nx, y: ny };
      bestPath = path;
    }
  }
  return best;
}

/** What the pilot is walking toward right now. */
function currentGoal(world) {
  const player = world.player;
  if (!player.gear[world.gate.gearKey]) {
    const pickup = world.pickups.find(
      (p) => p.kind === 'gear' && p.gearKey === world.gate.gearKey,
    );
    if (pickup) return { x: pickup.x, y: pickup.y };
  }
  if (!world.clueKnown && world.shrine) {
    return { x: world.shrine.x, y: world.shrine.y, interact: true };
  }
  if (!world.quest.done) {
    if (world.quest.type === 'relic') {
      return { x: world.quest.target.x, y: world.quest.target.y };
    }
    if (world.quest.type === 'curse') {
      return { x: world.quest.target.x, y: world.quest.target.y, interact: true };
    }
    const beast = world.enemies.find((e) => e.kind === 'beast');
    if (beast) return { x: beast.x, y: beast.y, interact: true };
  }
  return { x: world.hearth.x, y: world.hearth.y };
}

/** One step away from the nearest foe, onto open ground. */
function stepAway(world) {
  const { x, y } = world.player;
  let best = null;
  let bestDist = -1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (!walkableAt(world, nx, ny)) continue;
    if (enemyAt(world, nx, ny)) continue;
    let nearest = Infinity;
    for (const enemy of world.enemies) {
      nearest = Math.min(nearest, Math.abs(enemy.x - nx) + Math.abs(enemy.y - ny));
    }
    if (nearest > bestDist) {
      bestDist = nearest;
      best = [dx, dy];
    }
  }
  return best;
}

/**
 * One turn of careful play. A foe beside you is a decision, not a reflex:
 * heal when hurt, burn a torch when outmatched, feint when the foe is tough,
 * strike when you can win, and walk away when you cannot.
 */
export function autopilotStep(world) {
  if (world.over) return;
  const player = world.player;
  const foe = adjacentEnemy(world);
  if (foe) {
    if (player.hp <= 6 && player.rations > 0) {
      useRation(world);
      return;
    }
    if (player.hp <= 8 && player.torches > 0 && ENEMIES[foe.kind].fearsTorch) {
      useTorch(world);
      return;
    }
    if (player.hp > 8 || player.feinted) {
      tryMove(world, Math.sign(foe.x - player.x), Math.sign(foe.y - player.y));
      return;
    }
    if (!player.feinted && foe.hp > PLAYER_ATK) {
      doFeint(world);
      return;
    }
    const away = stepAway(world);
    if (away) {
      tryMove(world, away[0], away[1]);
      return;
    }
    doWait(world);
    return;
  }
  // Hurt and safe: eat first, and mend by waiting while nothing is near.
  const nearestFoe = nearestEnemyDist(world);
  if (player.hp <= 12 && player.rations > 0 && nearestFoe > 2) {
    useRation(world);
    return;
  }
  if (player.hp <= 14 && nearestFoe > 4) {
    doWait(world);
    return;
  }
  const goal = currentGoal(world);
  if (!goal) {
    doWait(world);
    return;
  }
  const dist = Math.abs(goal.x - player.x) + Math.abs(goal.y - player.y);
  if (goal.interact && dist === 1) {
    tryMove(world, goal.x - player.x, goal.y - player.y);
    return;
  }
  const dest = goal.interact ? bestApproach(world, goal.x, goal.y) : goal;
  if (!dest) {
    doWait(world);
    return;
  }
  let path = findPath(world, player.x, player.y, dest.x, dest.y, true);
  if (!path) path = findPath(world, player.x, player.y, dest.x, dest.y, false);
  if (!path || path.length === 0) {
    doWait(world);
    return;
  }
  const [nx, ny] = path[0];
  tryMove(world, nx - player.x, ny - player.y);
}

/**
 * Set `world` to the named scene (start, play, return or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    for (let step = 0; step < PLAY_LIMIT && !world.over; step += 1) {
      autopilotStep(world);
      if (world.turns >= 8 && adjacentEnemy(world)) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    for (let step = 0; step < END_LIMIT && !world.over; step += 1) {
      autopilotStep(world);
      if (world.quest.done) break;
    }
    let extra = 0;
    while (!world.over && extra < RETURN_EXTRA_TURNS) {
      autopilotStep(world);
      extra += 1;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'end') {
    for (let step = 0; step < END_LIMIT && !world.over; step += 1) {
      autopilotStep(world);
    }
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_TITLE };
}
