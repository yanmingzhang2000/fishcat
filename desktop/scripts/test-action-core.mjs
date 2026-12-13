import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/cat-action-core.js', import.meta.url), 'utf8');
const context = vm.createContext({ console });
vm.runInContext(source, context, { filename: 'cat-action-core.js' });
const { ActionController, ACTION_IDS, priorityFor } = context.CatActionCore;
const { petReaction, wakeYawn, wakeStretch, idle, pet, groom, feed, wand, sleep } = ACTION_IDS;

function make(options = {}) {
  return new ActionController({ now: 0, ...options });
}

function eventTypes(result) {
  return Array.from(result.events, (event) => event.type);
}

function test(name, fn) {
  fn();
  console.log('ok  ' + name);
}

test('grooming is interrupted immediately by petting', () => {
  const controller = make();
  assert.equal(controller.beginGroom(0, { duration: 2600 }).accepted, true);
  const result = controller.beginPet(100, { zone: 'head', source: 'pointer' });
  assert.equal(result.accepted, true);
  assert.equal(result.wokeFromSleep, false);
  assert.equal(controller.current.id, pet);
  assert.equal(controller.pet.active, true);
  assert.deepEqual(eventTypes(result), ['action-ended', 'action-started', 'pet-started']);
  assert.equal(result.events[0].action.id, groom);
});

test('away mode does not hide an annoyed cat behind a sleep action', () => {
  const controller = make();
  controller.setReactionPose('annoyed', 0);
  controller.setMode('away', 10);
  const result = controller.tick(20);
  assert.equal(controller.current.id, petReaction);
  assert.equal(controller.pet.reaction, 'annoyed');
  assert.equal(eventTypes(result).includes('auto-sleep-started'), false);
});

test('away mode does not auto-sleep an idle cat', () => {
  const controller = make();
  controller.setMode('away', 0);
  const result = controller.tick(60000);
  assert.equal(controller.current.id, idle);
  assert.equal(controller.manualSleep, false);
  assert.equal(eventTypes(result).includes('auto-sleep-started'), false);
  assert.equal(result.events.some((event) => event.type === 'sleep-entered'), false);
});

test('leaving away mode does not auto-wake an idle cat', () => {
  const controller = make();
  controller.setMode('away', 0);
  controller.tick(60000);
  controller.setMode('normal', 70000);
  const result = controller.tick(80000);
  assert.equal(controller.current.id, idle);
  assert.equal(eventTypes(result).includes('wake-started'), false);
  assert.equal(eventTypes(result).includes('auto-wake-started'), false);
});

test('action arbitration never originates sleep or wake decisions', () => {
  const controller = make();
  for (const mode of ['normal', 'quiet', 'away', 'rest']) {
    controller.setMode(mode, 0);
    const result = controller.tick(90000);
    assert.equal(result.events.some((event) => /^(auto-)?(sleep|wake)-/.test(event.type)), false);
  }
  assert.equal(controller.current.id, idle);
});
test('reset clears contact and returns a crouched cat to idle', () => {
  const controller = make();
  controller.setReactionPose('crouch', 0);
  const result = controller.reset(50, { reason: 'manual-reset' });
  assert.equal(result.accepted, true);
  assert.equal(controller.current.id, idle);
  assert.equal(controller.pet.patience, 0);
  assert.equal(controller.pet.reaction, '');
  assert.equal(controller.manualSleep, false);
  assert.deepEqual(eventTypes(result), ['action-ended', 'action-started', 'pet-reaction-ended', 'reset']);
});

test('feeding wins over a yawn and starts at the highest priority', () => {
  const controller = make();
  controller.startMicroAction('yawn', 0, 1000);
  const result = controller.beginFeed(50, { feed: 'fish' });
  assert.equal(result.accepted, true);
  assert.equal(controller.current.id, feed);
  assert.equal(priorityFor(feed), 100);
});

test('petting is rejected while the wand is active', () => {
  const controller = make();
  assert.equal(controller.beginWand(0, { duration: 1000 }).accepted, true);
  const result = controller.beginPet(20, { zone: 'back' });
  assert.equal(result.accepted, false);
  assert.equal(result.reason, 'blocked-by-higher-priority');
  assert.equal(controller.pet.active, false);
  assert.equal(controller.current.id, wand);
});

test('wake chain transitions from yawn to stretch and back to idle', () => {
  const controller = make();
  assert.equal(controller.beginWake(0, { yawnMs: 100 }).accepted, true);
  const stretchResult = controller.tick(100);
  assert.deepEqual(eventTypes(stretchResult), ['action-ended', 'action-started', 'wake-phase']);
  assert.equal(controller.current.id, wakeStretch);
  const doneResult = controller.tick(1450);
  assert.equal(controller.current.id, idle);
  assert.equal(eventTypes(doneResult).includes('wake-complete'), true);
  assert.equal(doneResult.events.find((event) => event.type === 'wake-complete').walk, true);
});

test('patience decays through crouch, turnback, annoyed, then calms down', () => {
  const controller = make();
  controller.setReactionPose('crouch', 0, { hold: false });

  let result = controller.tick(3500);
  assert.equal(controller.pet.patience, 9);
  assert.equal(controller.pet.reaction, 'turnback');
  assert.equal(result.events.some((event) => event.type === 'pet-reaction-changed' && event.reaction === 'turnback'), true);

  result = controller.tick(8300);
  assert.equal(controller.pet.patience, 6);
  assert.equal(controller.pet.reaction, 'annoyed');
  assert.equal(result.events.some((event) => event.type === 'pet-reaction-changed' && event.reaction === 'annoyed'), true);

  result = controller.tick(17900);
  assert.equal(controller.pet.patience, 0);
  assert.equal(controller.pet.reaction, '');
  assert.equal(controller.current.id, idle);
  assert.equal(result.events.some((event) => event.type === 'pet-reaction-ended'), true);
  assert.equal(result.events.filter((event) => event.type === 'pet-patience-decayed').length, 6);
});

test('starting the same micro-action restarts its timer', () => {
  const controller = make();
  controller.beginGroom(0, { force: true, duration: 1000 });
  controller.beginGroom(75, { force: true, duration: 500 });
  assert.equal(controller.current.id, groom);
  assert.equal(controller.current.startAt, 75);
  assert.equal(controller.current.duration, 500);
  assert.equal(controller.current.endsAt, 575);
});

test('feed and wand both release active pet contact', () => {
  const controller = make();
  controller.beginPet(0);
  let result = controller.beginFeed(10);
  assert.equal(result.events.some((event) => event.type === 'pet-ended' && event.reason === 'feed-started'), true);
  controller.reset(20);
  controller.beginPet(30);
  result = controller.beginWand(40);
  assert.equal(result.events.some((event) => event.type === 'pet-ended' && event.reason === 'wand-started'), true);
});

test('unknown actions are rejected and priorities stay stable', () => {
  assert.equal(priorityFor(idle), 0);
  assert.equal(priorityFor(sleep), 5);
  assert.equal(priorityFor(groom), 30);
  assert.equal(priorityFor(petReaction), 60);
  assert.equal(priorityFor(wakeYawn), 50);
  assert.equal(priorityFor(wand), 90);
  assert.equal(priorityFor(feed), 100);
  assert.equal(priorityFor('not-a-real-action'), 0);
  const result = make().dispatch('NOPE', {}, 0);
  assert.equal(result.accepted, false);
  assert.equal(result.reason, 'unknown-event');
  assert.equal(result.events.length, 0);
});