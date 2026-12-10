// The renderer: one canvas, one monospace font, the whole game drawn as ASCII.
// The map sits on the left, a panel on the right names the seed, the region,
// the quest, the clue and the gear, and the log underneath tells the story.
// Title and end screens are overlays on the same canvas, so a screenshot of
// any screen shows the game as it really looks.

import {
  VIEW_W, VIEW_H, MAP_W, MAP_H, TILE, MAP_X, MAP_Y, REGION_NAMES,
  TILE_FLOOR, TILE_SCREE, TILE_WALL, TILE_PINE, TILE_CHASM, TILE_ICE,
  TILE_BLIZZARD, TILE_MIST, TILE_HEARTH, TILE_SHRINE, TILE_SIGN, TILE_ALTAR,
  TILE_RELIC, GEAR, GEAR_KEYS, ENEMIES, COLORS,
} from './config.js';
import { regionAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL_X = 884;
const PANEL_W = VIEW_W - PANEL_X - 8;
const LOG_Y = 596;
const FONT = '16px "DejaVu Sans Mono", "Liberation Mono", monospace';
const FONT_BOLD = 'bold 16px "DejaVu Sans Mono", "Liberation Mono", monospace';

const TERRAIN_COLORS = {
  [TILE_FLOOR]: COLORS.floor,
  [TILE_SCREE]: COLORS.scree,
  [TILE_WALL]: COLORS.wall,
  [TILE_PINE]: COLORS.pine,
  [TILE_CHASM]: COLORS.chasm,
  [TILE_ICE]: COLORS.ice,
  [TILE_BLIZZARD]: COLORS.blizzard,
  [TILE_MIST]: COLORS.mist,
  [TILE_HEARTH]: COLORS.hearth,
  [TILE_SHRINE]: COLORS.shrine,
  [TILE_SIGN]: COLORS.sign,
  [TILE_ALTAR]: COLORS.altar,
  [TILE_RELIC]: COLORS.relic,
};

function drawTile(ctx, x, y, ch, color, bold = false) {
  ctx.fillStyle = color;
  ctx.font = bold ? FONT_BOLD : FONT;
  ctx.fillText(ch, MAP_X + x * TILE, MAP_Y + y * TILE);
}

function enemyNextToPlayer(world) {
  const { x, y } = world.player;
  for (const enemy of world.enemies) {
    if (Math.abs(enemy.x - x) + Math.abs(enemy.y - y) === 1) return enemy;
  }
  return null;
}

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  function drawMap(world) {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textBaseline = 'top';
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const tile = world.grid[y][x];
        drawTile(ctx, x, y, tile, TERRAIN_COLORS[tile] ?? COLORS.floor);
      }
    }
    // Region numbers in each room's top-left corner, so the nine regions read.
    for (let i = 0; i < 9; i += 1) {
      const rect = world.regions[i];
      drawTile(ctx, rect.x, rect.y, String(i + 1), COLORS.faint);
    }
    // A gold frame around the quest region, once the clue has named it.
    if (world.clueKnown && !world.quest.done) {
      const rect = world.regions[world.quest.region];
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        MAP_X + rect.x * TILE - 2, MAP_Y + rect.y * TILE - 2,
        rect.w * TILE + 4, rect.h * TILE + 4,
      );
    }
    for (const pickup of world.pickups) {
      if (pickup.kind === 'gear') drawTile(ctx, pickup.x, pickup.y, '!', COLORS.gear, true);
      else if (pickup.kind === 'ration') drawTile(ctx, pickup.x, pickup.y, '%', COLORS.gold);
      else drawTile(ctx, pickup.x, pickup.y, '/', COLORS.hearth);
    }
    for (const enemy of world.enemies) {
      const def = ENEMIES[enemy.kind];
      drawTile(ctx, enemy.x, enemy.y, def.glyph, COLORS[enemy.kind] ?? COLORS.wolf, enemy.kind === 'beast');
    }
    drawTile(ctx, world.player.x, world.player.y, '@', COLORS.player, true);
  }

  function line(ctx2, x, y, text, color = COLORS.text, bold = false) {
    ctx2.fillStyle = color;
    ctx2.font = bold ? FONT_BOLD : FONT;
    ctx2.fillText(text, x, y);
    return y + 20;
  }

  function drawPanel(world, screen) {
    let y = 16;
    ctx.fillStyle = COLORS.panelBg;
    ctx.fillRect(PANEL_X, 8, PANEL_W, VIEW_H - 16);
    ctx.strokeStyle = COLORS.panelLine;
    ctx.strokeRect(PANEL_X + 0.5, 8.5, PANEL_W, VIEW_H - 16);
    const x = PANEL_X + 14;
    y = line(ctx, x, y, 'WHEN THE MOUNTAIN CALLS', COLORS.gold, true);
    y = line(ctx, x, y + 6, `SEED ${world.seed}`, COLORS.dim);
    const region = regionAt(world.player.x, world.player.y);
    const regionText = region === -1
      ? 'REGION — the pass between'
      : `REGION ${region + 1}/9 — ${REGION_NAMES[region]}`;
    y = line(ctx, x, y, regionText, COLORS.text, true);
    y = line(ctx, x, y + 8, `QUEST: ${world.quest.label}`, COLORS.text, true);
    y = line(ctx, x, y, world.quest.done
      ? '  DONE — return to the hearth!'
      : `  in ${REGION_NAMES[world.quest.region]} (region ${world.quest.region + 1})`,
    world.quest.done ? COLORS.gold : COLORS.dim);
    y = line(ctx, x, y + 4, world.clueKnown
      ? `CLUE: it waits in ${REGION_NAMES[world.quest.region]}.`
      : 'CLUE: seek the shrine.', COLORS.shrine);
    y += 8;
    y = line(ctx, x, y, 'GEAR', COLORS.dim, true);
    for (const gearKey of GEAR_KEYS) {
      const owned = world.player.gear[gearKey];
      y = line(ctx, x, y, `  ${owned ? '✓' : '·'} ${GEAR[gearKey].name} — crosses ${GEAR[gearKey].hazardName}`,
        owned ? COLORS.gear : COLORS.dim);
    }
    y += 8;
    const hpRatio = world.player.hp / world.player.maxHp;
    y = line(ctx, x, y, `HP ${world.player.hp}/${world.player.maxHp}`, hpRatio < 0.35 ? COLORS.hpLow : COLORS.hp, true);
    ctx.fillStyle = COLORS.panelLine;
    ctx.fillRect(x, y, 200, 8);
    ctx.fillStyle = hpRatio < 0.35 ? COLORS.hpLow : COLORS.hp;
    ctx.fillRect(x, y, Math.max(0, 200 * hpRatio), 8);
    y += 16;
    y = line(ctx, x, y, `Torches ${world.player.torches}   Rations ${world.player.rations}${world.player.feinted ? '   FEINT READY' : ''}`, COLORS.text);
    y = line(ctx, x, y, `Turns ${world.turns}   Foes felled ${world.kills}   Regions ${world.visited.size}/9`, COLORS.dim);
    if (world.phase === 'return') {
      y = line(ctx, x, y + 4, 'THE PASS HAS CHANGED', COLORS.banner, true);
      y = line(ctx, x, y, 'find a new way home.', COLORS.banner);
    } else {
      y = line(ctx, x, y + 4, 'Outward: the quest waits ahead.', COLORS.dim);
    }
    y += 12;
    y = line(ctx, x, y, 'TACTICS — one key, one turn', COLORS.dim, true);
    y = line(ctx, x, y, '  move   arrows / WASD / hjkl');
    y = line(ctx, x, y, '  attack bump into a foe');
    y = line(ctx, x, y, '  x      feint — next hit is heavy');
    y = line(ctx, x, y, '  t      torch — 3 dmg, foes flee');
    y = line(ctx, x, y, '  r      ration — heal 8 HP');
    y = line(ctx, x, y, '  .      wait — heal 1 HP');
    y = line(ctx, x, y, '  p      pause    N  new mountain');
    const foe = enemyNextToPlayer(world);
    if (foe && screen === SCREEN_PLAY && !world.over) {
      y += 10;
      y = line(ctx, x, y, 'ENCOUNTER!', COLORS.banner, true);
      y = line(ctx, x, y, `  ${ENEMIES[foe.kind].name} (HP ${foe.hp}) stands close.`, COLORS.text);
      y = line(ctx, x, y, '  bump: strike · x: feint · t: torch', COLORS.text);
      y = line(ctx, x, y, '  r: ration · .: wait · or walk away', COLORS.text);
    }
    y = VIEW_H - 64;
    y = line(ctx, x, y, 'Art: original ASCII, drawn in code.', COLORS.faint);
    y = line(ctx, x, y, 'No external assets. No itch.io pack.', COLORS.faint);
  }

  function drawLog(world) {
    ctx.fillStyle = COLORS.panelBg;
    ctx.fillRect(MAP_X, LOG_Y, MAP_W * TILE, VIEW_H - LOG_Y - 8);
    ctx.strokeStyle = COLORS.panelLine;
    ctx.strokeRect(MAP_X + 0.5, LOG_Y + 0.5, MAP_W * TILE, VIEW_H - LOG_Y - 8);
    let y = LOG_Y + 10;
    const shown = world.log.slice(-7);
    for (const message of shown) {
      y = line(ctx, MAP_X + 12, y, message.length > 100 ? message.slice(0, 100) : message, COLORS.dim);
    }
  }

  function overlay(title, lines, titleColor) {
    ctx.fillStyle = 'rgba(13, 17, 23, 0.88)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // The overlay's words stay over the map, never over the side panel.
    const centreX = MAP_X + (MAP_W * TILE) / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = titleColor;
    ctx.font = 'bold 44px "DejaVu Sans Mono", monospace';
    ctx.fillText(title, centreX, 190);
    ctx.font = FONT;
    ctx.fillStyle = COLORS.text;
    let y = 280;
    for (const text of lines) {
      ctx.fillText(text, centreX, y);
      y += 30;
    }
    ctx.textAlign = 'left';
  }

  function draw(world, screen) {
    drawMap(world);
    drawPanel(world, screen);
    drawLog(world);
    if (screen === SCREEN_TITLE) {
      overlay('WHEN THE MOUNTAIN CALLS', [
        `SEED ${world.seed} — one mountain, one quest, nine regions.`,
        `QUEST: ${world.quest.label}.`,
        'Find the shrine. Its clue tells true. Gear opens the way past danger.',
        'Death ends the run. Come home to the hearth to win.',
        '',
        'Move: arrows / WASD / hjkl — one key, one turn.',
        'Attack by bumping a foe. x feints, t burns a torch, r eats a ration, . waits.',
        '',
        'Press Enter to climb.   N starts a new mountain.',
      ], COLORS.gold);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', [
        'The mountain waits. Press p or Enter to go on.',
      ], COLORS.text);
    } else if (screen === SCREEN_OVER) {
      if (world.won) {
        overlay('YOU CAME HOME', [
          `${world.quest.label} — done.`,
          `Turns ${world.turns} · foes felled ${world.kills} · regions seen ${world.visited.size}/9.`,
          'The mountain lets you go. The fire is warm.',
          '',
          'Enter — climb again on this seed.   N — a new mountain.',
        ], COLORS.gold);
      } else {
        overlay('THE MOUNTAIN KEEPS YOU', [
          `You die — ${world.cause}.`,
          `${world.quest.done ? 'The quest was done, but the way home was not.' : `${world.quest.label} — unfinished.`}`,
          `Turns ${world.turns} · foes felled ${world.kills} · regions seen ${world.visited.size}/9.`,
          'Death ends the run. The pass forgets you.',
          '',
          'Enter — climb again on this seed.   N — a new mountain.',
        ], COLORS.hpLow);
      }
    }
  }

  return { draw };
}
