// FishCat 需求与状态核心
// 该文件不依赖 DOM / Canvas / Tauri，负责回答“猫现在为什么想动”。
(function (root, factory) {
  const api = factory();
  if (root) root.CatStateCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const NEED_KEYS = Object.freeze([
    'energy', 'hunger', 'boredom', 'affection', 'stress', 'cleanliness',
  ]);

  const STATES = Object.freeze({
    idle: 'idle',
    sleeping: 'sleeping',
    waking: 'waking',
    grooming: 'grooming',
    seeking_food: 'seeking_food',
    eating: 'eating',
    wandering: 'wandering',
    observing: 'observing',
    seeking_affection: 'seeking_affection',
    playing: 'playing',
    irritated: 'irritated',
    alert: 'alert',
  });

  const STATE_LABELS = Object.freeze({
    idle: '闲着',
    sleeping: '睡觉',
    waking: '刚睡醒',
    grooming: '洗脸',
    seeking_food: '找吃的',
    eating: '吃饭',
    wandering: '巡场',
    observing: '观察',
    seeking_affection: '求贴贴',
    playing: '跑酷',
    irritated: '被摸烦了',
    alert: '警觉',
  });

  const STATE_COMMANDS = Object.freeze({
    sleeping: 'SLEEP',
    waking: 'WAKE',
    grooming: 'GROOM',
    seeking_food: 'SEEK_FOOD',
    wandering: 'WANDER',
    observing: 'OBSERVE',
    seeking_affection: 'SEEK_AFFECTION',
    playing: 'PLAY',
    irritated: 'IRRITATED',
    alert: 'ALERT',
  });

  const DEFAULT_NEEDS = Object.freeze({
    energy: 78,
    hunger: 24,
    boredom: 32,
    affection: 58,
    stress: 8,
    cleanliness: 84,
  });

  const DEFAULTS = Object.freeze({
    decisionIntervalMs: 10000,
    decisionJitterMs: 8000,
    busyRetryMs: 700,
    minStateMs: 2600,
    minSleepMs: 2500,
    sleepEnterEnergy: 22,
    sleepWakeEnergy: 38,
    alertStress: 74,
    irritatedStress: 62,
    randomJitter: 0.045,
    cooldowns: Object.freeze({
      grooming: 240000,
      seeking_food: 300000,
      wandering: 360000,
      observing: 360000,
      seeking_affection: 420000,
      playing: 600000,
      irritated: 420000,
      alert: 360000,
    }),
    rates: Object.freeze({
      energyAwakePerMs: 100 / 36000000,
      energySleepPerMs: 100 / 7200000,
      hungerPerMs: 100 / 28800000,
      hungerSleepMultiplier: 0.5,
      boredomPerMs: 100 / 2700000,
      affectionActivePerMs: 100 / 1800000,
      affectionIdlePerMs: 100 / 10800000,
      stressDecayPerMs: 100 / 120000,
      cleanlinessPerMs: 100 / 43200000,
    }),
  });

  const TRANSIENT_DEADLINES = Object.freeze({
    waking: 10000,
    grooming: 6500,
    seeking_food: 12000,
    wandering: 14000,
    observing: 7000,
    seeking_affection: 14000,
    playing: 9000,
    irritated: 5200,
    alert: 5200,
  });

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value) || 0));
  }

  function copyNeeds(needs) {
    const out = {};
    for (const key of NEED_KEYS) out[key] = clamp(needs[key], 0, 100);
    return out;
  }

  function clone(value) {
    if (Array.isArray(value)) return value.map((item) => ({ ...item }));
    return { ...value };
  }

  function isState(value) {
    return Object.prototype.hasOwnProperty.call(STATES, value);
  }

  class CatStateController {
    constructor(options = {}) {
      const now = Number(options.now) || 0;
      this.config = {
        ...DEFAULTS,
        ...(options.config || {}),
        cooldowns: { ...DEFAULTS.cooldowns, ...((options.config && options.config.cooldowns) || {}) },
        rates: { ...DEFAULTS.rates, ...((options.config && options.config.rates) || {}) },
      };
      this.needs = copyNeeds({ ...DEFAULT_NEEDS, ...(options.needs || {}) });
      this.state = isState(options.state) ? options.state : STATES.idle;
      this.mode = options.mode || 'normal';
      this.stateSince = now;
      this.stateDeadline = 0;
      this.lastTickAt = now;
      this.lastInteractionAt = now;
      this.lastUserActivityAt = now;
      this.nextDecisionAt = now + Math.max(0, Number(options.nextDecisionInMs) || 0);
      this.manualSleep = false;
      this.petting = false;
      this.currentScore = 0;
      this.reason = 'boot';
      this.reasonText = '刚醒过来';
      this.scores = [];
      this.cooldowns = {};
      this._stateMeta = {};
      this._events = [];
      this._rng = typeof options.rng === 'function' ? options.rng : Math.random;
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

    _setNeed(key, value) {
      if (!NEED_KEYS.includes(key)) return;
      this.needs[key] = clamp(value, 0, 100);
    }

    _addNeed(key, delta) {
      if (!NEED_KEYS.includes(key)) return;
      this.needs[key] = clamp(this.needs[key] + (Number(delta) || 0), 0, 100);
    }

    _advanceNeeds(dt, now, context) {
      if (!(dt > 0)) return;
      const rates = this.config.rates;
      const sleeping = this.state === STATES.sleeping;
      const waking = this.state === STATES.waking;
      const userActive = !!context.userActive;

      if (sleeping) this._addNeed('energy', dt * rates.energySleepPerMs);
      else if (!waking) this._addNeed('energy', -dt * rates.energyAwakePerMs);

      const hungerMultiplier = sleeping ? rates.hungerSleepMultiplier : 1;
      this._addNeed('hunger', dt * rates.hungerPerMs * hungerMultiplier);

      if (!sleeping && now - this.lastInteractionAt > 12000) {
        this._addNeed('boredom', dt * rates.boredomPerMs);
      } else if (sleeping) {
        this._addNeed('boredom', -dt * rates.boredomPerMs * 0.15);
      }

      if (!sleeping && (userActive || now - this.lastUserActivityAt < 120000)) {
        this._addNeed('affection', dt * rates.affectionActivePerMs);
      } else if (now - this.lastUserActivityAt >= 120000) {
        this._addNeed('affection', -dt * rates.affectionIdlePerMs);
      }

      this._addNeed('stress', -dt * rates.stressDecayPerMs);
      this._addNeed('cleanliness', -dt * rates.cleanlinessPerMs * (sleeping ? 0.45 : 1));
    }

    _cooldownReady(state, now) {
      return !(Number(this.cooldowns[state]) > now);
    }

    _scoreCandidates(now, context) {
      const n = this.needs;
      const energyDeficit = 1 - n.energy / 100;
      const hungerDeficit = n.hunger / 100;
      const boredom = n.boredom / 100;
      const affectionDeficit = 1 - n.affection / 100;
      const stress = n.stress / 100;
      const dirt = 1 - n.cleanliness / 100;
      const quiet = this.mode === 'quiet' || this.mode === 'away';
      const rest = this.mode === 'rest';
      const fish = this.mode === 'fish';
      const userActive = !!context.userActive;
      const candidates = [];

      if (n.energy <= this.config.sleepEnterEnergy + 9 && !quiet) {
        candidates.push({
          state: STATES.sleeping,
          reason: 'low-energy',
          score: energyDeficit * 1.12 + 0.08,
        });
      } else if (n.energy <= this.config.sleepEnterEnergy + 9 && quiet) {
        candidates.push({
          state: STATES.sleeping,
          reason: 'quiet-rest',
          score: energyDeficit * 0.92 + 0.22,
        });
      }

      candidates.push({
        state: STATES.grooming,
        reason: n.cleanliness < 55 ? 'dirty' : 'self-care',
        score: dirt * 0.82 + 0.06 + (quiet ? -0.12 : 0),
      });

      candidates.push({
        state: STATES.seeking_food,
        reason: n.hunger >= 78 ? 'very-hungry' : 'hungry',
        score: n.hunger < 32 ? -1 : hungerDeficit * 1.08 + (n.hunger >= 78 ? 0.2 : 0),
      });

      candidates.push({
        state: STATES.seeking_affection,
        reason: n.affection < 35 ? 'missing-you' : 'social',
        score: n.affection > 82
          ? -1
          : affectionDeficit * 0.64 + boredom * 0.24 + (userActive ? 0.12 : 0) + (rest ? 0.2 : 0) + (quiet ? -0.35 : 0),
      });

      candidates.push({
        state: STATES.playing,
        reason: n.boredom > 68 ? 'pent-up-energy' : 'playful',
        score: n.energy < 42 || quiet
          ? -1
          : n.energy / 100 * 0.38 + boredom * 0.7 + (n.stress < 25 ? 0.08 : -0.1),
      });

      candidates.push({
        state: STATES.wandering,
        reason: 'restless',
        score: boredom * 0.5 + n.energy / 100 * 0.08 - stress * 0.08 + (quiet || this.mode === 'away' ? -0.4 : 0),
      });

      candidates.push({
        state: STATES.observing,
        reason: fish ? 'watching-screen' : 'curious',
        score: boredom * 0.34 + (fish ? 0.34 : 0) + (userActive ? 0.06 : 0) + (quiet ? -0.22 : 0),
      });

      candidates.push({
        state: STATES.idle,
        reason: 'content',
        score: 0.28 + (n.stress < 15 ? 0.04 : 0),
      });

      const usable = candidates.filter((candidate) => {
        if (candidate.score < 0) return false;
        if (candidate.state === STATES.idle) return true;
        return this._cooldownReady(candidate.state, now);
      });

      usable.sort((a, b) => b.score - a.score);
      if (usable.length > 1 && usable[0].score - usable[1].score < this.config.randomJitter) {
        for (const candidate of usable) {
          candidate.score += (this._rng() - 0.5) * this.config.randomJitter;
        }
        usable.sort((a, b) => b.score - a.score);
      }
      return usable.map((candidate) => ({
        ...candidate,
        score: Math.max(0, Number(candidate.score.toFixed(4))),
        available: true,
      }));
    }

    _reasonText(reason, state) {
      const n = this.needs;
      if (reason === 'low-energy') return '精力快见底了';
      if (reason === 'quiet-rest') return '安静下来，正好打个盹';
      if (reason === 'dirty') return '毛有点乱了，想洗脸';
      if (reason === 'self-care') return '顺手舔两下爪子';
      if (reason === 'very-hungry') return '饿得一直看饭盆';
      if (reason === 'hungry') return '肚子有点空';
      if (reason === 'missing-you') return '有点想你，想靠近一点';
      if (reason === 'social') return '想来找你待一会儿';
      if (reason === 'pent-up-energy') return '憋了一身劲，想跑两圈';
      if (reason === 'playful') return '精力很足，想找点乐子';
      if (reason === 'watching-screen') return '在看你屏幕上的动静';
      if (reason === 'curious') return '无聊，想看看周围';
      if (reason === 'restless') return '坐不住，想巡一圈';
      if (reason === 'pet-woke') return '被摸醒了，先缓一缓';
      if (reason === 'overstimulated') return '被摸得有点过头了';
      if (reason === 'quick-drag') return '被猛地拖动，吓了一跳';
      if (reason === 'meal') return '吃饱了，心情缓下来';
      if (reason === 'wand') return '逗猫棒耗掉了不少精力';
      if (reason === 'groom-complete') return '洗得干干净净';
      if (reason === 'wake-complete') return '睡醒伸了个懒腰';
      if (reason === 'timeout') return STATE_LABELS[state] + '告一段落';
      if (reason === 'action-blocked') return '想做点什么，但眼下不方便';
      if (reason === 'content') return n.stress > 35 ? '表面上很平静' : '惬意地待着';
      return this.getStatusText();
    }

    _enter(state, now, reason, meta = {}, emitIntent = true) {
      if (!isState(state) || state === this.state) return false;
      const previous = this.state;
      this.state = state;
      this.stateSince = now;
      this.stateDeadline = 0;
      this.reason = reason || 'decision';
      this.reasonText = this._reasonText(this.reason, state);
      this._stateMeta = { ...(meta || {}) };
      if (state === STATES.idle) {
        this.currentScore = 0;
        this.nextDecisionAt = now + this.config.decisionIntervalMs + this._rng() * this.config.decisionJitterMs;
      } else if (TRANSIENT_DEADLINES[state]) {
        this.stateDeadline = now + TRANSIENT_DEADLINES[state];
      }
      if (state === STATES.sleeping) this.manualSleep = false;
      this._emit('state-changed', {
        at: now,
        from: previous,
        to: state,
        reason: this.reason,
        reasonText: this.reasonText,
        score: this.currentScore,
        meta: { ...this._stateMeta },
      });
      const command = STATE_COMMANDS[state];
      if (emitIntent && command) {
        this._emit('action-intent', {
          at: now,
          state,
          command,
          reason: this.reason,
          reasonText: this.reasonText,
        });
      }
      return true;
    }

    _setCooldown(state, now) {
      const duration = Number(this.config.cooldowns[state]) || 0;
      if (duration > 0) this.cooldowns[state] = now + duration;
    }

    _finishToIdle(now, reason = 'complete') {
      if (this.state !== STATES.idle) {
        const finished = this.state;
        if (finished !== STATES.waking && finished !== STATES.eating) {
          this._setCooldown(finished, now);
        }
        this._enter(STATES.idle, now, reason, { finished });
      }
    }

    _touchInteraction(now, amount = 1) {
      this.lastInteractionAt = now;
      this.lastUserActivityAt = now;
      this._addNeed('boredom', -2.2 * amount);
      this._addNeed('affection', 0.45 * amount);
    }

    tick(now, context = {}) {
      now = Number(now) || 0;
      const ctx = {
        userActive: !!context.userActive,
        busy: !!context.busy,
        mode: context.mode || this.mode,
        canRest: context.canRest !== false,
        paused: !!context.paused,
      };
      this.mode = ctx.mode;
      if (ctx.paused) {
        // 暂停只冻结自主推进；手动事件仍可改变需求和状态。
        this.lastTickAt = now;
        return {
          events: this._flush(),
          state: this.state,
          needs: { ...this.needs },
          paused: true,
        };
      }
      if (now < this.lastTickAt) this.lastTickAt = now;
      const dt = Math.max(0, now - this.lastTickAt);
      this.lastTickAt = now;
      if (ctx.userActive) this.lastUserActivityAt = now;

      this._advanceNeeds(dt, now, ctx);

      if (this.needs.stress >= this.config.alertStress &&
          [STATES.idle, STATES.wandering, STATES.observing, STATES.grooming, STATES.seeking_affection].includes(this.state) &&
          this._cooldownReady(STATES.alert, now)) {
        this.currentScore = 1;
        this._enter(STATES.alert, now, 'stress-overload');
      }

      if (this.state === STATES.sleeping) {
        // 有 napMs 定时的小睡：只看睡醒时限；无时限的低能量睡眠：看精力恢复
        const energyRested = !this.manualSleep && this.stateDeadline <= 0 &&
          this.needs.energy >= this.config.sleepWakeEnergy &&
          now - this.stateSince >= this.config.minSleepMs;
        const napOver = this.stateDeadline > 0 && now >= this.stateDeadline;
        if (energyRested || napOver) {
          this._enter(STATES.waking, now, 'rested');
        }
      } else if (this.state === STATES.idle) {
        if (ctx.busy) {
          this.nextDecisionAt = Math.max(this.nextDecisionAt, now + this.config.busyRetryMs);
        } else if (now >= this.nextDecisionAt) {
          const ranked = this._scoreCandidates(now, ctx);
          this.scores = ranked;
          const choice = ranked[0];
          if (choice && choice.state !== STATES.idle && choice.score > 0.38) {
            this.currentScore = choice.score;
            this._enter(choice.state, now, choice.reason, { score: choice.score, ranked: ranked.slice(0, 4) });
          } else {
            this.currentScore = choice ? choice.score : 0;
            this.nextDecisionAt = now + this.config.decisionIntervalMs +
              this._rng() * this.config.decisionJitterMs;
          }
        }
      }

      if (this.stateDeadline && now >= this.stateDeadline) {
        if (this.state === STATES.waking) this._finishToIdle(now, 'wake-timeout');
        else this._finishToIdle(now, 'timeout');
      }

      return { events: this._flush(), state: this.state, needs: { ...this.needs } };
    }

    apply(type, payload = {}, now = 0) {
      now = Number(now) || 0;
      if (now > this.lastTickAt) {
        this._advanceNeeds(now - this.lastTickAt, now, { userActive: false });
        this.lastTickAt = now;
      }

      switch (type) {
        case 'USER_ACTIVITY': {
          if (now - this.lastUserActivityAt < 1400) return this._result(true, 'already-active');
          this._touchInteraction(now, 1);
          return this._result(true);
        }
        case 'PET_START': {
          if (this.state === STATES.eating) {
            return this._result(false, 'busy', { blocker: this.state });
          }
          const interruptedState = [
            STATES.grooming,
            STATES.wandering,
            STATES.observing,
            STATES.seeking_affection,
            STATES.playing,
          ].includes(this.state) ? this.state : '';
          const woke = this.state === STATES.sleeping || this.state === STATES.waking;
          this.petting = true;
          this._touchInteraction(now, 1.2);
          this._addNeed('stress', 1.6);
          if (woke) {
            this._enter(STATES.idle, now, 'pet-woke', { woke: true }, false);
          } else if (interruptedState) {
            this._enter(STATES.idle, now, 'pet-interrupted', { interruptedState }, false);
          }
          return this._result(true, '', { woke, interruptedState });
        }
        case 'PET_TICK': {
          if (!this.petting) return this._result(false, 'pet-not-active');
          const amount = clamp(payload.amount == null ? 1 : payload.amount, 0.1, 5);
          const patience = Number(payload.patience) || 0;
          this.lastInteractionAt = now;
          this.lastUserActivityAt = now;
          this._addNeed('affection', amount * 0.32);
          this._addNeed('boredom', -amount * 1.5);
          this._addNeed('stress', amount * 0.72 + (patience >= 6 ? 2.4 : 0));
          if (patience >= 6 || this.needs.stress >= this.config.irritatedStress) {
            if (this._cooldownReady(STATES.irritated, now)) {
              this._enter(STATES.irritated, now, 'overstimulated', { patience }, false);
            }
          }
          return this._result(true, '', {
            stress: this.needs.stress,
            impacted: this.state === STATES.irritated,
          });
        }
        case 'PET_END': {
          this.petting = false;
          this.lastInteractionAt = now;
          return this._result(true);
        }
        case 'QUICK_DRAG': {
          this.petting = false;
          this.lastInteractionAt = now;
          this._addNeed('stress', 58);
          this._addNeed('boredom', -4);
          this._addNeed('affection', -7);
          if ([STATES.eating, STATES.playing].includes(this.state)) {
            return this._result(false, 'busy', { blocker: this.state, stress: this.needs.stress });
          }
          this.currentScore = 1;
          this._enter(STATES.alert, now, 'quick-drag', { speed: Number(payload.speed) || 0 });
          return this._result(true, '', { stress: this.needs.stress });
        }
        case 'FEED_STARTED': {
          if (this.state === STATES.playing && this._stateMeta.source === 'wand') {
            return this._result(false, 'busy-playing');
          }
          this.petting = false;
          this.lastInteractionAt = now;
          this._addNeed('stress', -3);
          this._enter(STATES.eating, now, 'meal', { source: payload.source || 'user' }, false);
          return this._result(true);
        }
        case 'MEAL_FINISHED': {
          this._addNeed('hunger', -38);
          this._addNeed('cleanliness', -9);
          this._addNeed('stress', -8);
          this._addNeed('affection', 2);
          this._addNeed('boredom', -6);
          this._setCooldown(STATES.seeking_food, now);
          if (this.state === STATES.eating) this._finishToIdle(now, 'meal');
          else this._enter(STATES.idle, now, 'meal');
          return this._result(true);
        }
        case 'WAND_STARTED': {
          if (this.state === STATES.eating) return this._result(false, 'busy-eating');
          this.petting = false;
          this.lastInteractionAt = now;
          this._enter(STATES.playing, now, 'wand', { source: 'wand' }, false);
          return this._result(true);
        }
        case 'WAND_FINISHED': {
          this._addNeed('energy', -8);
          this._addNeed('boredom', -32);
          this._addNeed('stress', -4);
          this._addNeed('affection', 4);
          this._setCooldown(STATES.playing, now);
          if (this.state === STATES.playing) this._finishToIdle(now, 'wand');
          else this._enter(STATES.idle, now, 'wand');
          return this._result(true);
        }
        case 'GROOM_FINISHED': {
          this._addNeed('cleanliness', 34);
          this._addNeed('stress', -3);
          if (this.state === STATES.grooming) this._finishToIdle(now, 'groom-complete');
          return this._result(true);
        }
        case 'WAKE_FINISHED': {
          if (this.state === STATES.waking || this.state === STATES.sleeping) {
            this._finishToIdle(now, 'wake-complete');
          }
          return this._result(true);
        }
        case 'WALK_FINISHED':
        case 'OBSERVE_FINISHED':
        case 'AFFECTION_FINISHED':
        case 'PLAY_FINISHED': {
          this._finishToIdle(now, 'complete');
          return this._result(true);
        }
        case 'SLEEP_STARTED': {
          // _enter 会把 manualSleep 重置为 false，必须在 _enter 之后再设置
          const manual = payload.manual !== false;
          if (this.state !== STATES.sleeping) {
            this._enter(STATES.sleeping, now, manual ? 'manual-sleep' : 'low-energy', {}, false);
          }
          this.manualSleep = manual;
          const napMs = Number(payload.napMs) || 0;
          if (napMs > 0) {
            this.stateDeadline = now + Math.max(napMs, this.config.minSleepMs);
          } else if (manual) {
            // 手动哄睡：25~45 分钟后自然醒（随时可点醒）
            this.stateDeadline = now + (25 + this._rng() * 20) * 60000;
          }
          return this._result(true);
        }
        case 'WAKE_REQUESTED': {
          if (this.state !== STATES.sleeping) return this._result(false, 'not-sleeping');
          this.manualSleep = false;
          this._enter(STATES.waking, now, 'wake-requested');
          return this._result(true);
        }
        case 'INTERRUPTED': {
          if ([STATES.sleeping, STATES.waking].includes(this.state)) {
            this.manualSleep = false;
            this._enter(STATES.idle, now, payload.reason || 'interrupted', { by: payload.by || '' }, false);
          }
          return this._result(true);
        }
        case 'ACTION_REJECTED': {
          const expected = payload.state || this.state;
          if (this.state === expected) this._finishToIdle(now, 'action-blocked');
          else this._setCooldown(expected, now);
          return this._result(true);
        }
        case 'SET_NEEDS': {
          for (const key of NEED_KEYS) {
            if (payload[key] != null) this._setNeed(key, payload[key]);
          }
          return this._result(true, '', { needs: { ...this.needs } });
        }
        case 'RESET': {
          const previous = this.state;
          this.needs = copyNeeds({ ...DEFAULT_NEEDS, ...(payload.needs || {}) });
          this.state = STATES.idle;
          this.stateSince = now;
          this.stateDeadline = 0;
          this.lastTickAt = now;
          this.lastInteractionAt = now;
          this.lastUserActivityAt = now;
          this.nextDecisionAt = now + Math.max(0, Number(payload.nextDecisionInMs) || this.config.decisionIntervalMs);
          this.manualSleep = false;
          this.petting = false;
          this.currentScore = 0;
          this.reason = 'reset';
          this.reasonText = '重新回到安静状态';
          this.scores = [];
          this.cooldowns = {};
          this._stateMeta = {};
          this._emit('reset', { at: now, from: previous });
          this._emit('state-changed', {
            at: now,
            from: previous,
            to: STATES.idle,
            reason: 'reset',
            reasonText: this.reasonText,
            score: 0,
            meta: {},
          });
          return this._result(true);
        }
        case 'TICK': return this.tick(now, payload.context || payload);
        default: return this._result(false, 'unknown-event');
      }
    }

    forceDecision(now, context = {}) {
      this.nextDecisionAt = Number(now) || this.lastTickAt;
      return this.tick(now, context);
    }

    fastForward(ms, context = {}) {
      return this.tick(this.lastTickAt + Math.max(0, Number(ms) || 0), context);
    }

    setNeeds(patch, now = this.lastTickAt) {
      return this.apply('SET_NEEDS', patch, now);
    }

    getStatusText(state = this.state) {
      const n = this.needs;
      if (state === STATES.sleeping) return this.manualSleep ? '被你哄睡了，正打着小呼噜' : '困得不行，已经睡着了';
      if (state === STATES.waking) return '刚睡醒，还没完全回神';
      if (state === STATES.grooming) return '正在认真舔爪子洗脸';
      if (state === STATES.seeking_food) return n.hunger >= 78 ? '饿得直看饭盆，正在找吃的' : '有点饿，正在找吃的';
      if (state === STATES.eating) return '正在专心吃饭';
      if (state === STATES.wandering) return '无聊得坐不住，正在巡场';
      if (state === STATES.observing) return this.mode === 'fish' ? '正盯着屏幕上的动静' : '有点无聊，正观察周围';
      if (state === STATES.seeking_affection) return n.affection < 35 ? '想你了，正往你身边凑' : '想找你待一会儿';
      if (state === STATES.playing) return '精力过剩，正想跑两圈';
      if (state === STATES.irritated) return '被摸烦了，正在忍你';
      if (state === STATES.alert) return '刚被吓了一下，正压低身体戒备';

      const parts = [];
      if (n.hunger >= 78) parts.push('饿得直看饭盆');
      else if (n.hunger >= 52) parts.push('肚子有点空');
      if (n.energy <= 28) parts.push('困得睁不开眼');
      else if (n.energy <= 42) parts.push('有点犯困');
      if (n.stress >= 55) parts.push('神经绷得有点紧');
      if (n.boredom >= 68) parts.push('无聊得想找事做');
      if (n.affection <= 32) parts.push('有点想你');
      if (n.cleanliness <= 34) parts.push('该洗脸了');
      if (!parts.length) {
        if (n.affection >= 72 && n.stress <= 20) return '靠着你，很放松';
        return '惬意地待着';
      }
      return parts.slice(0, 2).join('，');
    }

    snapshot() {
      return {
        state: this.state,
        stateLabel: STATE_LABELS[this.state],
        stateSince: this.stateSince,
        stateAge: Math.max(0, this.lastTickAt - this.stateSince),
        stateDeadline: this.stateDeadline,
        manualSleep: this.manualSleep,
        petting: this.petting,
        mode: this.mode,
        needs: { ...this.needs },
        reason: this.reason,
        reasonText: this.reasonText,
        score: this.currentScore,
        scores: clone(this.scores),
        nextDecisionAt: this.nextDecisionAt,
        lastInteractionAt: this.lastInteractionAt,
        lastUserActivityAt: this.lastUserActivityAt,
        cooldowns: clone(this.cooldowns),
        statusText: this.getStatusText(),
      };
    }
  }

  return Object.freeze({
    CatStateController,
    NEED_KEYS,
    STATES,
    STATE_LABELS,
    STATE_COMMANDS,
    DEFAULT_NEEDS,
    DEFAULTS,
  });
});