// FishCat 行为仲裁核心
// 这个文件不依赖 DOM / Canvas，浏览器和正式 App 共用同一套动作优先级。
(function (root, factory) {
  const api = factory();
  if (root) root.CatActionCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ACTION_PRIORITY = Object.freeze({
    idle: 0,
    sleep: 5,
    groom: 30,
    yawn: 35,
    wake: 50,
    petReaction: 60,
    pet: 80,
    wand: 90,
    feed: 100,
  });

  const ACTION_IDS = Object.freeze({
    idle: 'idle',
    sleep: 'sleep',
    groom: 'groom',
    yawn: 'yawn',
    wakeYawn: 'wake-yawn',
    wakeStretch: 'wake-stretch',
    petReaction: 'pet-reaction',
    pet: 'pet',
    wand: 'wand',
    feed: 'feed',
  });

  const DEFAULTS = Object.freeze({
    annoyedAt: 6,
    turnbackAt: 9,
    crouchAt: 10,
    maxPatience: 15,
    patienceDecayDelayMs: 1900,
    patienceDecayStepMs: 1600,
    wakeYawnMs: 1250,
    wakeStretchMs: 1350,
    groomMs: 2600,
    yawnMs: 1250,
    wandMs: 15000,
  });

  const MICRO_ACTIONS = new Set([
    ACTION_IDS.groom,
    ACTION_IDS.yawn,
    ACTION_IDS.wakeYawn,
    ACTION_IDS.wakeStretch,
  ]);

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value) || 0));
  }

  const ACTION_ID_PRIORITY = Object.freeze({
    [ACTION_IDS.idle]: ACTION_PRIORITY.idle,
    [ACTION_IDS.sleep]: ACTION_PRIORITY.sleep,
    [ACTION_IDS.groom]: ACTION_PRIORITY.groom,
    [ACTION_IDS.yawn]: ACTION_PRIORITY.yawn,
    [ACTION_IDS.wakeYawn]: ACTION_PRIORITY.wake,
    [ACTION_IDS.wakeStretch]: ACTION_PRIORITY.wake,
    [ACTION_IDS.petReaction]: ACTION_PRIORITY.petReaction,
    [ACTION_IDS.pet]: ACTION_PRIORITY.pet,
    [ACTION_IDS.wand]: ACTION_PRIORITY.wand,
    [ACTION_IDS.feed]: ACTION_PRIORITY.feed,
  });

  function priorityFor(id) {
    return ACTION_ID_PRIORITY[id] == null ? 0 : ACTION_ID_PRIORITY[id];
  }

  function copyAction(action) {
    return action ? { ...action, meta: action.meta ? { ...action.meta } : null } : null;
  }

  class ActionController {
    constructor(options = {}) {
      const now = Number(options.now) || 0;
      this.config = { ...DEFAULTS, ...(options.config || {}) };
      this.mode = options.mode || 'normal';
      this.manualSleep = false;
      this.current = {
        id: ACTION_IDS.idle,
        priority: 0,
        startAt: now,
        endsAt: 0,
        duration: 0,
        meta: null,
      };
      this.pet = {
        active: false,
        patience: 0,
        reaction: '',
        decayAt: 0,
        decayStepAt: 0,
        thresholdAnnounced: 0,
        wokeFromSleep: false,
      };
      this._events = [];
    }

    _emit(type, data = {}) {
      this._events.push({ type, at: data.at, ...data });
    }

    _flush() {
      const events = this._events;
      this._events = [];
      return events;
    }

    _result(accepted, reason = '', extra = {}) {
      return { accepted, reason, events: this._flush(), ...extra };
    }

    _makeAction(id, now, duration = 0, meta = null) {
      return {
        id,
        priority: priorityFor(id),
        startAt: now,
        endsAt: duration > 0 ? now + duration : 0,
        duration: Math.max(0, duration || 0),
        meta: meta ? { ...meta } : null,
      };
    }

    _startAction(id, now, options = {}) {
      const duration = Math.max(0, Number(options.duration) || 0);
      const next = this._makeAction(id, now, duration, options.meta || null);
      if (this.current.id === id) {
        this.current.startAt = next.startAt;
        this.current.endsAt = next.endsAt;
        this.current.duration = next.duration;
        this.current.meta = next.meta;
        return true;
      }
      if (!options.force && next.priority < this.current.priority) return false;
      const previous = copyAction(this.current);
      this.current = next;
      this._emit('action-ended', { at: now, action: previous });
      this._emit('action-started', { at: now, action: copyAction(next) });
      if (id === ACTION_IDS.sleep) {
        this._emit('sleep-entered', {
          at: now,
          manual: !!(next.meta && next.meta.manual),
          napMs: (next.meta && next.meta.napMs) || 0,
        });
      }
      if (id === ACTION_IDS.petReaction) {
        this._emit('pet-reaction-started', {
          at: now,
          reaction: this.pet.reaction,
          patience: this.pet.patience,
        });
      }
      return true;
    }

    _toIdle(now, reason = '') {
      if (this.current.id === ACTION_IDS.idle) return false;
      const previous = copyAction(this.current);
      this.current = this._makeAction(ACTION_IDS.idle, now);
      this._emit('action-ended', { at: now, action: previous, reason });
      this._emit('action-started', { at: now, action: copyAction(this.current), reason });
      if (previous.id === ACTION_IDS.sleep) {
        this._emit('sleep-exited', { at: now, manual: !!(previous.meta && previous.meta.manual) });
      }
      return true;
    }

    _reactionFor(level) {
      if (level >= this.config.crouchAt) return 'crouch';
      if (level >= this.config.turnbackAt) return 'turnback';
      if (level >= this.config.annoyedAt) return 'annoyed';
      return '';
    }

    _thresholdFor(reaction) {
      if (reaction === 'crouch') return this.config.crouchAt;
      if (reaction === 'turnback') return this.config.turnbackAt;
      if (reaction === 'annoyed') return this.config.annoyedAt;
      return 0;
    }

    _applyReaction(now, announce) {
      const next = this._reactionFor(this.pet.patience);
      let changed = false;
      if (next !== this.pet.reaction) {
        this.pet.reaction = next;
        changed = true;
        this._emit('pet-reaction-changed', {
          at: now,
          reaction: next,
          patience: this.pet.patience,
        });
      }
      if (this.pet.patience < this.config.annoyedAt) this.pet.thresholdAnnounced = 0;

      let announced = '';
      const threshold = this._thresholdFor(next);
      if (announce && next && threshold > this.pet.thresholdAnnounced) {
        this.pet.thresholdAnnounced = threshold;
        announced = next;
        this._emit('pet-reaction-announced', {
          at: now,
          reaction: next,
          patience: this.pet.patience,
        });
      }
      return { changed, announced };
    }

    _transitionPetToReaction(now) {
      if (!this.pet.reaction) {
        if (this.current.id === ACTION_IDS.pet) this._toIdle(now, 'pet-ended');
        return;
      }
      this._startAction(ACTION_IDS.petReaction, now, {
        force: true,
        meta: { reaction: this.pet.reaction, patience: this.pet.patience },
      });
    }

    _releasePetContact(now, reason) {
      if (!this.pet.active) return false;
      this.pet.active = false;
      this._emit('pet-ended', {
        at: now,
        reason,
        patience: this.pet.patience,
        reaction: this.pet.reaction,
      });
      return true;
    }

    beginPet(now, payload = {}) {
      now = Number(now) || 0;
      if (this.current.id === ACTION_IDS.feed || this.current.id === ACTION_IDS.wand) {
        return this._result(false, 'blocked-by-higher-priority', {
          blocker: this.current.id,
        });
      }
      const from = this.current.id;
      const wokeFromSleep = from === ACTION_IDS.sleep;
      if (!this._startAction(ACTION_IDS.pet, now, {
        force: true,
        meta: { zone: payload.zone || '', source: payload.source || '' },
      })) {
        return this._result(false, 'blocked');
      }
      this.pet.active = true;
      this.pet.wokeFromSleep = wokeFromSleep;
      if (!this.pet.decayAt) this.pet.decayAt = now + this.config.patienceDecayDelayMs;
      this._emit('pet-started', { at: now, zone: payload.zone || '', source: payload.source || '' });
      if (wokeFromSleep) this._emit('pet-woke-cat', { at: now });
      return this._result(true, '', { wokeFromSleep });
    }

    bumpPetPatience(now, amount = 1, options = {}) {
      now = Number(now) || 0;
      if (!this.pet.active) return this._result(false, 'pet-not-active');
      const max = this.config.crouchAt + 5;
      this.pet.patience = clamp(this.pet.patience + (Number(amount) || 1), 0, max);
      this.pet.decayAt = now + this.config.patienceDecayDelayMs;
      this.pet.decayStepAt = 0;
      const reaction = this._applyReaction(now, options.announce !== false);
      return this._result(true, '', {
        patience: this.pet.patience,
        reaction: this.pet.reaction,
        reactionChanged: reaction.changed,
        announced: reaction.announced,
      });
    }

    setPetPatience(level, now, options = {}) {
      now = Number(now) || 0;
      const max = this.config.crouchAt + 5;
      this.pet.patience = clamp(level, 0, max);
      if (options.decayAt != null) this.pet.decayAt = Number(options.decayAt) || 0;
      else if (this.pet.patience > 0) this.pet.decayAt = now + this.config.patienceDecayDelayMs;
      if (this.pet.patience === 0) {
        if (this.pet.reaction) {
          this.pet.reaction = '';
          this._emit('pet-reaction-changed', { at: now, reaction: '', patience: 0 });
        }
        this.pet.thresholdAnnounced = 0;
      } else {
        this._applyReaction(now, options.announce === true);
      }
      if (!this.pet.active && this.current.id !== ACTION_IDS.feed && this.current.id !== ACTION_IDS.wand) {
        if (this.pet.reaction) {
          this._startAction(ACTION_IDS.petReaction, now, {
            force: true,
            meta: { reaction: this.pet.reaction, patience: this.pet.patience },
          });
        } else if (this.current.id === ACTION_IDS.petReaction) {
          this._toIdle(now, 'pet-calm');
        }
      }
      return this._result(true, '', {
        patience: this.pet.patience,
        reaction: this.pet.reaction,
      });
    }

    applyPetReaction(level, now, options = {}) {
      return this.setPetPatience(level, now, options);
    }

    endPet(now) {
      now = Number(now) || 0;
      if (!this.pet.active) return this._result(false, 'pet-not-active');
      this.pet.active = false;
      this._emit('pet-ended', { at: now, patience: this.pet.patience, reaction: this.pet.reaction });
      this._transitionPetToReaction(now);
      return this._result(true, '', {
        patience: this.pet.patience,
        reaction: this.pet.reaction,
      });
    }

    setReactionPose(reaction, now, options = {}) {
      now = Number(now) || 0;
      const level = this._thresholdFor(reaction);
      if (!level) return this._result(false, 'unknown-reaction');
      this.pet.active = false;
      this.pet.patience = level;
      this.pet.reaction = reaction;
      this.pet.thresholdAnnounced = level;
      this.pet.decayAt = options.hold === false
        ? now + this.config.patienceDecayDelayMs
        : Number.POSITIVE_INFINITY;
      this.pet.decayStepAt = 0;
      this._emit('pet-reaction-changed', { at: now, reaction, patience: level });
      this._startAction(ACTION_IDS.petReaction, now, {
        force: true,
        meta: { reaction, patience: level, debugHold: options.hold !== false },
      });
      return this._result(true, '', { reaction, patience: level });
    }

    resetPet(now, options = {}) {
      now = Number(now) || 0;
      const hadReaction = !!this.pet.reaction;
      const wasPetting = this.pet.active;
      this.pet.active = false;
      this.pet.patience = 0;
      this.pet.reaction = '';
      this.pet.decayAt = 0;
      this.pet.decayStepAt = 0;
      this.pet.thresholdAnnounced = 0;
      this.pet.wokeFromSleep = false;
      if (this.current.id === ACTION_IDS.pet || this.current.id === ACTION_IDS.petReaction) {
        this._toIdle(now, options.reason || 'pet-reset');
      }
      this._emit('pet-reset', { at: now });
      if (hadReaction) this._emit('pet-reaction-ended', { at: now, reason: 'reset' });
      return this._result(true, '', { wasPetting, hadReaction });
    }

    beginGroom(now, options = {}) {
      now = Number(now) || 0;
      if (this.current.id === ACTION_IDS.feed || this.current.id === ACTION_IDS.wand) {
        return this._result(false, 'blocked-by-higher-priority', { blocker: this.current.id });
      }
      if (!options.force && this.current.id !== ACTION_IDS.idle) {
        return this._result(false, 'not-idle', { blocker: this.current.id });
      }
      const duration = Number(options.duration) || this.config.groomMs;
      if (!this._startAction(ACTION_IDS.groom, now, {
        duration,
        force: !!options.force,
        meta: { idle: options.idle !== false, demo: !!options.demo },
      })) {
        return this._result(false, 'blocked');
      }
      this._emit('groom-started', { at: now });
      return this._result(true, '', { endsAt: this.current.endsAt });
    }

    beginWake(now, options = {}) {
      now = Number(now) || 0;
      if (this.current.id === ACTION_IDS.feed || this.current.id === ACTION_IDS.wand || this.pet.active) {
        return this._result(false, 'blocked-by-higher-priority', { blocker: this.current.id || 'pet' });
      }
      if (this.current.id === ACTION_IDS.wakeYawn || this.current.id === ACTION_IDS.wakeStretch) {
        return this._result(true, 'already-waking');
      }
      if (!this._startAction(ACTION_IDS.wakeYawn, now, {
        duration: Number(options.yawnMs) || this.config.wakeYawnMs,
        meta: { walk: options.walk !== false, manual: !!options.manual },
      })) {
        return this._result(false, 'blocked-by-higher-priority', { blocker: this.current.id });
      }
      this.manualSleep = false;
      this._emit('wake-started', { at: now, phase: 'yawn' });
      return this._result(true, '', { endsAt: this.current.endsAt });
    }

    beginFeed(now, options = {}) {
      now = Number(now) || 0;
      if (this.current.id === ACTION_IDS.feed) return this._result(false, 'already-feeding');
      this._releasePetContact(now, 'feed-started');
      if (!this._startAction(ACTION_IDS.feed, now, {
        force: options.force !== false,
        meta: { pending: !!options.pending },
      })) {
        return this._result(false, 'blocked-by-higher-priority', { blocker: this.current.id });
      }
      return this._result(true);
    }

    endFeed(now) {
      now = Number(now) || 0;
      if (this.current.id !== ACTION_IDS.feed) return this._result(false, 'not-feeding');
      this._toIdle(now, 'feed-ended');
      return this._result(true);
    }

    beginWand(now, options = {}) {
      now = Number(now) || 0;
      if (this.current.id === ACTION_IDS.feed) {
        return this._result(false, 'blocked-by-feed', { blocker: ACTION_IDS.feed });
      }
      if (this.current.id === ACTION_IDS.wand) return this._result(false, 'already-playing');
      this._releasePetContact(now, 'wand-started');
      this._startAction(ACTION_IDS.wand, now, {
        duration: Number(options.duration) || this.config.wandMs,
        force: true,
      });
      return this._result(true, '', { endsAt: this.current.endsAt });
    }

    endWand(now) {
      now = Number(now) || 0;
      if (this.current.id !== ACTION_IDS.wand) return this._result(false, 'not-playing');
      this._toIdle(now, 'wand-ended');
      return this._result(true);
    }

    beginSleep(now, options = {}) {
      now = Number(now) || 0;
      if (this.current.id === ACTION_IDS.feed || this.current.id === ACTION_IDS.wand) {
        return this._result(false, 'blocked-by-higher-priority', { blocker: this.current.id });
      }
      this._releasePetContact(now, 'sleep-started');
      this.manualSleep = options.manual !== false;
      if (!this._startAction(ACTION_IDS.sleep, now, {
        force: !!options.force,
        meta: { manual: this.manualSleep, auto: options.manual === false, napMs: Number(options.napMs) || 0 },
      })) {
        return this._result(false, 'blocked-by-higher-priority', { blocker: this.current.id });
      }
      return this._result(true);
    }

    cancelMicroAction(now, reason = 'micro-cancelled') {
      now = Number(now) || 0;
      if (!MICRO_ACTIONS.has(this.current.id)) return this._result(false, 'no-micro-action');
      this._toIdle(now, reason);
      return this._result(true, '', { cancelled: true });
    }

    startMicroAction(id, now, duration, meta = null) {
      if (id === ACTION_IDS.groom) {
        return this.beginGroom(now, { duration, force: !!(meta && meta.demo), demo: !!(meta && meta.demo) });
      }
      if (id === ACTION_IDS.wakeYawn) {
        return this.beginWake(now, { walk: !meta || meta.walk !== false });
      }
      if (id === ACTION_IDS.yawn) {
        const durationMs = Number(duration) || this.config.yawnMs;
        if (!this._startAction(ACTION_IDS.yawn, now, { duration: durationMs, meta })) {
          return this._result(false, 'blocked');
        }
        return this._result(true);
      }
      return this._result(false, 'unknown-micro-action');
    }

    setMode(mode, now) {
      now = Number(now) || 0;
      const next = mode || 'normal';
      const previous = this.mode;
      if (next !== previous) {
        this.mode = next;
        this._emit('mode-changed', { at: now, previous, mode: next });
      }
      if ((next === 'quiet' || next === 'away') && this.current.id === ACTION_IDS.groom) {
        this._toIdle(now, 'mode-interrupted-groom');
      }
      return this._result(true, '', { previous, mode: next });
    }

    _decayPet(now) {
      if (this.pet.active || this.pet.patience <= 0 || !Number.isFinite(this.pet.decayAt) || now < this.pet.decayAt) {
        return;
      }
      if (!this.pet.decayStepAt) this.pet.decayStepAt = this.pet.decayAt;
      const hadReaction = !!this.pet.reaction;
      let changed = false;
      while (now - this.pet.decayStepAt >= this.config.patienceDecayStepMs && this.pet.patience > 0) {
        this.pet.decayStepAt += this.config.patienceDecayStepMs;
        this.pet.patience = Math.max(0, this.pet.patience - 1);
        changed = true;

        const nextReaction = this._reactionFor(this.pet.patience);
        if (nextReaction !== this.pet.reaction) {
          this.pet.reaction = nextReaction;
          this._emit('pet-reaction-changed', {
            at: now,
            reaction: nextReaction,
            patience: this.pet.patience,
            reason: 'decay',
          });
          if (nextReaction && this.current.id === ACTION_IDS.petReaction) {
            this._startAction(ACTION_IDS.petReaction, now, {
              force: true,
              meta: { reaction: nextReaction, patience: this.pet.patience },
            });
          }
        }

        this._emit('pet-patience-decayed', {
          at: now,
          patience: this.pet.patience,
          reaction: this.pet.reaction,
        });
      }
      if (!changed) return;
      if (this.pet.patience < this.config.annoyedAt) this.pet.thresholdAnnounced = 0;
      if (this.pet.patience === 0) {
        this.pet.decayAt = 0;
        this.pet.decayStepAt = 0;
        if (hadReaction) this._emit('pet-reaction-ended', { at: now, reason: 'decay' });
        if (this.current.id === ACTION_IDS.petReaction) this._toIdle(now, 'reaction-decayed');
      }
    }

    tick(now) {
      now = Number(now) || 0;
      let guard = 0;
      while (guard++ < 8 && this.current.endsAt && now >= this.current.endsAt) {
        const finished = copyAction(this.current);
        if (finished.id === ACTION_IDS.wakeYawn) {
          this._startAction(ACTION_IDS.wakeStretch, now, {
            force: true,
            duration: this.config.wakeStretchMs,
            meta: { ...(finished.meta || {}), phase: 'stretch' },
          });
          this._emit('wake-phase', { at: now, phase: 'stretch' });
          continue;
        }
        if (finished.id === ACTION_IDS.wakeStretch) {
          const walk = !finished.meta || finished.meta.walk !== false;
          this._toIdle(now, 'wake-complete');
          this._emit('wake-complete', { at: now, walk });
          continue;
        }
        if (finished.id === ACTION_IDS.groom) {
          this._toIdle(now, 'groom-complete');
          this._emit('groom-complete', { at: now, meta: finished.meta || null });
          continue;
        }
        if (finished.id === ACTION_IDS.yawn) {
          this._toIdle(now, 'yawn-complete');
          this._emit('yawn-complete', { at: now });
          continue;
        }
        break;
      }

      this._decayPet(now);
      return { events: this._flush() };
    }

    reset(now, options = {}) {
      now = Number(now) || 0;
      const previous = copyAction(this.current);
      const wasPetting = this.pet.active;
      const hadReaction = !!this.pet.reaction;
      this.pet.active = false;
      this.pet.patience = 0;
      this.pet.reaction = '';
      this.pet.decayAt = 0;
      this.pet.decayStepAt = 0;
      this.pet.thresholdAnnounced = 0;
      this.pet.wokeFromSleep = false;
      this.manualSleep = false;
      this._toIdle(now, options.reason || 'reset');
      if (wasPetting) this._emit('pet-ended', { at: now, reason: 'reset', patience: 0, reaction: '' });
      if (hadReaction) this._emit('pet-reaction-ended', { at: now, reason: 'reset' });
      this._emit('reset', { at: now, previous });
      return this._result(true, '', { wasPetting, hadReaction });
    }

    dispatch(type, payload = {}, now = 0) {
      switch (type) {
        case 'PET_START': return this.beginPet(now, payload);
        case 'PET_BUMP': return this.bumpPetPatience(now, payload.amount, payload);
        case 'PET_END': return this.endPet(now);
        case 'PET_RESET': return this.resetPet(now, payload);
        case 'RESET': return this.reset(now, payload);
        case 'PET_SET_PATIENCE': return this.setPetPatience(payload.level, now, payload);
        case 'GROOM_START': return this.beginGroom(now, payload);
        case 'WAKE_START': return this.beginWake(now, payload);
        case 'MODE_CHANGED': return this.setMode(payload.mode, now);
        case 'FEED_START': return this.beginFeed(now, payload);
        case 'FEED_END': return this.endFeed(now);
        case 'WAND_START': return this.beginWand(now, payload);
        case 'WAND_END': return this.endWand(now);
        case 'SLEEP_START': return this.beginSleep(now, payload);
        case 'MICRO_CANCEL': return this.cancelMicroAction(now, payload.reason);
        case 'TICK': return this.tick(now);
        default: return this._result(false, 'unknown-event');
      }
    }

    isIdle() {
      return this.current.id === ACTION_IDS.idle;
    }

    hasMicroAction() {
      return MICRO_ACTIONS.has(this.current.id);
    }

    isBusy() {
      return this.current.id !== ACTION_IDS.idle;
    }

    snapshot() {
      return {
        mode: this.mode,
        manualSleep: this.manualSleep,
        current: copyAction(this.current),
        pet: { ...this.pet },
      };
    }
  }

  return Object.freeze({
    ActionController,
    ACTION_IDS,
    ACTION_PRIORITY,
    DEFAULTS,
    priorityFor,
  });
});