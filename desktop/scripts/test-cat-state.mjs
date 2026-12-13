import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/cat-state-core.js', import.meta.url), 'utf8');
const context = vm.createContext({ console });
vm.runInContext(source, context, { filename: 'cat-state-core.js' });
const { CatStateController, STATES } = context.CatStateCore;

function make(options = {}) {
  return new CatStateController({
    now: 0,
    nextDecisionInMs: 0,
    rng: () => 0.5,
    ...options,
  });
}

function eventTypes(result) {
  return Array.from(result.events || [], (event) => event.type);
}

function test(name, fn) {
  fn();
  console.log('ok  ' + name);
}

test('needs drift in the expected direction while awake', () => {
  const controller = make({
    needs: {
      energy: 82,
      hunger: 20,
      boredom: 10,
      affection: 80,
      stress: 20,
      cleanliness: 90,
    },
  });
  controller.apply('USER_ACTIVITY', {}, 60001);
  controller.tick(120000, { userActive: false });
  const n = controller.needs;
  assert.ok(n.energy < 82, 'energy should fall');
  assert.ok(n.hunger > 20, 'hunger should rise');
  assert.ok(n.boredom > 10, 'boredom should rise');
  assert.ok(n.stress < 20, 'stress should recover');
  assert.ok(n.cleanliness < 90, 'cleanliness should fall');
  assert.ok(n.affection > 70, 'recent activity should support affection');
});

test('low energy enters sleep and wakes only above the hysteresis threshold', () => {
  const controller = make({
    needs: { energy: 20, hunger: 12, stress: 0, cleanliness: 90 },
  });
  controller.tick(0, { mode: 'normal' });
  assert.equal(controller.state, STATES.sleeping);

  controller.setNeeds({ energy: 37 }, 1000);
  controller.tick(10000);
  assert.equal(controller.state, STATES.sleeping, '37 energy must not wake the cat');

  const wake = controller.tick(80000);
  assert.equal(controller.state, STATES.waking);
  assert.equal(eventTypes(wake).includes('action-intent'), true);
  assert.equal(wake.events.find((event) => event.type === 'action-intent').command, 'WAKE');
});

test('strong hunger outranks boredom and picks seeking food', () => {
  const controller = make({
    needs: {
      energy: 80,
      hunger: 90,
      boredom: 90,
      affection: 80,
      stress: 0,
      cleanliness: 90,
    },
  });
  controller.tick(0, { mode: 'normal', userActive: true });
  assert.equal(controller.state, STATES.seeking_food);
  assert.equal(controller.reason, 'very-hungry');
  assert.equal(controller.snapshot().scores[0].state, STATES.seeking_food);
});

test('quick dragging raises stress and enters alert', () => {
  const controller = make();
  const stressBefore = controller.needs.stress;
  const result = controller.apply('QUICK_DRAG', { speed: 1400 }, 1000);
  assert.equal(result.accepted, true);
  assert.equal(controller.state, STATES.alert);
  assert.ok(controller.needs.stress > stressBefore + 40);
});

test('consecutive petting reaches irritated without replacing the reaction chain', () => {
  const controller = make();
  assert.equal(controller.apply('PET_START', {}, 1000).accepted, true);
  const result = controller.apply('PET_TICK', { amount: 1, patience: 6 }, 1200);
  assert.equal(result.accepted, true);
  assert.equal(controller.state, STATES.irritated);
  assert.equal(result.impacted, true);
  assert.equal(eventTypes(result).includes('action-intent'), false);
});

test('irritated has a minimum dwell and then returns to idle', () => {
  const controller = make();
  controller.apply('PET_START', {}, 1000);
  controller.apply('PET_TICK', { amount: 1, patience: 6 }, 1200);
  controller.tick(2500);
  assert.equal(controller.state, STATES.irritated);
  controller.tick(7000);
  assert.equal(controller.state, STATES.idle);
});

test('feeding and wand play reject conflicting high-level states', () => {
  const controller = make();
  assert.equal(controller.apply('FEED_STARTED', {}, 1000).accepted, true);
  const wand = controller.apply('WAND_STARTED', {}, 1100);
  assert.equal(wand.accepted, false);
  assert.equal(wand.reason, 'busy-eating');

  controller.apply('RESET', {}, 2000);
  assert.equal(controller.apply('WAND_STARTED', {}, 2100).accepted, true);
  const feed = controller.apply('FEED_STARTED', {}, 2200);
  assert.equal(feed.accepted, false);
  assert.equal(feed.reason, 'busy-playing');
});

test('meal completion lowers hunger and uses a seeking-food cooldown', () => {
  const controller = make({ needs: { hunger: 82 } });
  controller.apply('FEED_STARTED', {}, 1000);
  controller.apply('MEAL_FINISHED', {}, 5000);
  assert.equal(controller.state, STATES.idle);
  assert.ok(controller.needs.hunger < 50);
  assert.ok(controller.snapshot().cooldowns.seeking_food > 5000);
});

test('completed grooming enters cooldown instead of repeating immediately', () => {
  const controller = make({ needs: { cleanliness: 15, stress: 0 } });
  controller.tick(0, { mode: 'normal' });
  assert.equal(controller.state, STATES.grooming);
  controller.apply('GROOM_FINISHED', {}, 2600);
  assert.equal(controller.state, STATES.idle);
  controller.setNeeds({ cleanliness: 0, hunger: 15, energy: 70, boredom: 5 }, 3000);
  controller.forceDecision(3000, { mode: 'normal', userActive: true });
  assert.notEqual(controller.state, STATES.grooming);
});

test('a completed action does not immediately jump into the next state', () => {
  const controller = make({ needs: { hunger: 80 } });
  controller.apply('FEED_STARTED', {}, 1000);
  controller.apply('MEAL_FINISHED', {}, 4000);
  controller.tick(4050, { mode: 'normal' });
  assert.equal(controller.state, STATES.idle);
  assert.ok(controller.snapshot().nextDecisionAt > 4050);
});

test('reset clears needs, cooldowns, and transient state', () => {
  const controller = make();
  controller.apply('QUICK_DRAG', {}, 1000);
  const result = controller.apply('RESET', { needs: { hunger: 40 } }, 2000);
  assert.equal(result.accepted, true);
  assert.equal(controller.state, STATES.idle);
  assert.equal(controller.needs.hunger, 40);
  assert.equal(Object.keys(controller.snapshot().cooldowns).length, 0);
  assert.equal(controller.snapshot().statusText.length > 0, true);
});

test('pausing freezes needs, intents, and elapsed autonomous time', () => {
  const controller = make({
    needs: { energy: 55, hunger: 40, boredom: 60, affection: 40, stress: 30, cleanliness: 70 },
  });
  const before = { ...controller.needs };
  const paused = controller.tick(60000, {
    paused: true,
    userActive: true,
    mode: 'normal',
  });
  assert.equal(paused.paused, true);
  assert.equal(JSON.stringify(controller.needs), JSON.stringify(before));
  assert.equal(eventTypes(paused).includes('action-intent'), false);

  controller.tick(60001, { paused: false, mode: 'normal' });
  const n = controller.needs;
  assert.ok(n.energy < 55 && n.energy > 54.99, 'only one normal frame should advance energy');
  assert.ok(n.hunger > 40 && n.hunger < 40.01, 'only one normal frame should advance hunger');
});

test('petting interrupts an autonomous activity before showing pet feedback', () => {
  const controller = make({
    needs: { energy: 40, hunger: 10, boredom: 100, affection: 80, stress: 0, cleanliness: 90 },
  });
  controller.tick(0, { mode: 'normal' });
  assert.equal(controller.state, STATES.wandering);

  const result = controller.apply('PET_START', {}, 1000);
  assert.equal(result.accepted, true);
  assert.equal(controller.state, STATES.idle);
  assert.equal(result.interruptedState, STATES.wandering);
  assert.equal(eventTypes(result).includes('action-intent'), false);
});

test('unknown events are rejected', () => {
  const result = make().apply('NOT_REAL', {}, 0);
  assert.equal(result.accepted, false);
  assert.equal(result.reason, 'unknown-event');
});
test('autonomous play can be interrupted by petting', () => {
  const controller = make();
  controller._enter(STATES.playing, 1000, 'auto', { source: 'auto' }, false);
  const result = controller.apply('PET_START', {}, 1100);
  assert.equal(result.accepted, true);
  assert.equal(controller.state, STATES.idle);
  assert.equal(result.interruptedState, STATES.playing);
});

test('autonomous play yields to a meal, but wand play does not', () => {
  const controller = make();
  controller._enter(STATES.playing, 1000, 'auto', { source: 'auto' }, false);
  assert.equal(controller.apply('FEED_STARTED', {}, 1100).accepted, true);

  controller._enter(STATES.playing, 2000, 'wand', { source: 'wand' }, false);
  const blocked = controller.apply('FEED_STARTED', {}, 2100);
  assert.equal(blocked.accepted, false);
  assert.equal(blocked.reason, 'busy-playing');
});