// Boot and the turn loop: the game is turn-based, so nothing moves until the
// player acts — one keypress, one turn, then the pass answers. The renderer
// paints after every action, and the screen reader hears the same changes.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createWorld, tryMove, doWait, doFeint, useTorch, useRation } from './world.js';
import {
  ACTION_MOVE, ACTION_WAIT, ACTION_FEINT, ACTION_TORCH, ACTION_RATION,
  ACTION_CONFIRM, ACTION_PAUSE, ACTION_NEW_SEED, createInput,
} from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(seed);
const renderer = createRenderer(canvas);
let screen = SCREEN_TITLE;

function announce(message) {
  status.textContent = message;
}

function paint() {
  renderer.draw(world, screen);
}

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  let painted = 0;
  function paintFrame() {
    paint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintFrame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintFrame);
}

function runGame() {
  createInput((action) => {
    if (screen === SCREEN_TITLE) {
      if (action.type === ACTION_CONFIRM) {
        screen = SCREEN_PLAY;
        announce('Playing. Find the shrine; its clue tells true.');
        paint();
      } else if (action.type === ACTION_NEW_SEED) {
        world = createWorld(Math.floor(Math.random() * 4294967296));
        paint();
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if (action.type === ACTION_CONFIRM) {
        world = createWorld(seed);
        screen = SCREEN_PLAY;
        announce('Playing. Find the shrine; its clue tells true.');
        paint();
      } else if (action.type === ACTION_NEW_SEED) {
        world = createWorld(Math.floor(Math.random() * 4294967296));
        screen = SCREEN_PLAY;
        paint();
      }
      return;
    }
    if (action.type === ACTION_PAUSE) {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      paint();
      return;
    }
    if (screen !== SCREEN_PLAY || world.over) return;
    const wasOutward = world.phase === 'out';
    if (action.type === ACTION_MOVE) tryMove(world, action.dx, action.dy);
    else if (action.type === ACTION_WAIT) doWait(world);
    else if (action.type === ACTION_FEINT) doFeint(world);
    else if (action.type === ACTION_TORCH) useTorch(world);
    else if (action.type === ACTION_RATION) useRation(world);
    else return;
    if (wasOutward && world.phase === 'return' && !world.over) {
      announce('Quest done. The pass has changed. Return to the hearth.');
    }
    if (world.over) {
      screen = SCREEN_OVER;
      announce(world.won
        ? `You came home. ${world.quest.label} — done in ${world.turns} turns.`
        : `You die — ${world.cause}. The mountain keeps you.`);
    }
    paint();
  });

  announce('When the Mountain Calls. Press Enter to climb.');
  paint();
}

if (shot) runShot(shot);
else runGame();
