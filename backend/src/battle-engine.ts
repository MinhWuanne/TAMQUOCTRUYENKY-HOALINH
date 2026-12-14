export type BattleSide = "A" | "B";
export type ControlEffect = "STUN" | "SEAL" | "SILENCE";

export interface BattleSkill {
  name: string;
  powerPercent: number;
  rageCost?: number;
  effect?: "DAMAGE" | "HEAL" | "REVIVE" | "STUN" | "SEAL" | "SILENCE" | "RAGE_DRAIN";
  effectValue?: number;
  durationActions?: number;
  target?: "SELF" | "ALLY_LOWEST_HP" | "ENEMY_FRONT" | "ENEMY_ALL";
}

export interface BattlePassive {
  trigger: "START" | "ON_ATTACK" | "ON_HIT";
  effect: "ATTACK_UP" | "DEFENSE_UP" | "HP_UP" | "START_RAGE" | "RAGE_GAIN_UP" | "DAMAGE_REDUCTION";
  value: number;
}

export interface BattleUnit {
  instanceId: string;
  name: string;
  slot: number;
  maxHp: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  rage: number;
  skill: BattleSkill | null;
  passives?: BattlePassive[];
  effects: Array<{ type: ControlEffect; remainingActions: number }>;
  revived: boolean;
}

export interface BattleUnitSnapshot {
  instanceId: string;
  hp: number;
  rage: number;
  effects: Array<{ type: ControlEffect; remainingActions: number }>;
  revived: boolean;
}

export interface BattleStateSnapshot {
  sideA: Array<BattleUnitSnapshot | null>;
  sideB: Array<BattleUnitSnapshot | null>;
}

export interface BattleLogEntry {
  sequence: number;
  cycle: number;
  side: BattleSide;
  slot: number;
  actor: string;
  action: "NORMAL" | "SKILL" | "SKIP" | "DEFEAT" | "REVIVE";
  target?: string;
  targetSlots?: number[];
  damage?: number;
  healing?: number;
  rageAfter?: number;
  message: string;
  state: BattleStateSnapshot;
}

export interface BattleSimulationInput {
  sideA: Array<BattleUnit | null>;
  sideB: Array<BattleUnit | null>;
  teamPowerA: number;
  teamPowerB: number;
  /** Slot priority from the acting unit's perspective; defaults to same lane, then upper lanes. */
  targetPriority?: (side: BattleSide, actorSlot: number) => number[];
  maxCycles?: number;
}

export interface BattleSimulationResult {
  status: "VICTORY" | "DEFEAT" | "DRAW";
  winner: BattleSide | null;
  firstSide: BattleSide;
  effectivePowerA: number;
  effectivePowerB: number;
  cycles: number;
  initialState: BattleStateSnapshot;
  sideA: Array<BattleUnit | null>;
  sideB: Array<BattleUnit | null>;
  log: BattleLogEntry[];
}

const MAX_RAGE = 200;
const SKILL_THRESHOLD = 100;
const NORMAL_RAGE_GAIN = 25;

function snapshotBattleState(sideA: Array<BattleUnit | null>, sideB: Array<BattleUnit | null>): BattleStateSnapshot {
  const capture = (units: Array<BattleUnit | null>) => units.map((unit) => unit ? ({
    instanceId: unit.instanceId,
    hp: unit.hp,
    rage: unit.rage,
    effects: unit.effects.map((effect) => ({ ...effect })),
    revived: unit.revived,
  }) : null);
  return { sideA: capture(sideA), sideB: capture(sideB) };
}

function living(unit: BattleUnit | null): unit is BattleUnit {
  return Boolean(unit && unit.hp > 0);
}

function defaultTargetPriority(side: BattleSide, actorSlot: number): number[] {
  const lane = (actorSlot - 1) % 3;
  const frontSlot = side === "A"
    ? (actorSlot <= 3 ? lane + 1 : lane + 4)
    : (actorSlot <= 3 ? lane + 4 : lane + 1);
  const preferredRow = frontSlot <= 3 ? [1, 2, 3] : [4, 5, 6];
  const otherRow = frontSlot <= 3 ? [4, 5, 6] : [1, 2, 3];
  return [frontSlot, ...preferredRow.filter((slot) => slot !== frontSlot), ...otherRow];
}

function nextTarget(units: Array<BattleUnit | null>, priority: number[]): BattleUnit | null {
  for (const slot of priority) {
    const candidate = units[slot - 1] ?? null;
    if (living(candidate)) return candidate;
  }
  return null;
}

function applyDamage(attacker: BattleUnit, target: BattleUnit, multiplier = 100): number {
  const raw = Math.floor(attacker.attack * multiplier / 100);
  const baseDamage = Math.max(1, raw - Math.floor(target.defense * 0.35));
  const reduction = Math.min(90, (target.passives ?? [])
    .filter((passive) => passive.trigger === "ON_HIT" && passive.effect === "DAMAGE_REDUCTION")
    .reduce((sum, passive) => sum + passive.value, 0));
  const damage = Math.max(1, Math.floor(baseDamage * (1 - reduction / 100)));
  target.hp = Math.max(0, target.hp - damage);
  return damage;
}

function applyStartPassives(units: Array<BattleUnit | null>): number {
  let powerDelta = 0;
  for (const unit of units) {
    if (!unit) continue;
    for (const passive of unit.passives ?? []) {
      if (passive.trigger !== "START") continue;
      if (passive.effect === "ATTACK_UP") {
        const bonus = Math.floor(unit.attack * passive.value / 100);
        unit.attack += bonus;
        powerDelta += bonus;
      } else if (passive.effect === "DEFENSE_UP") {
        const bonus = Math.floor(unit.defense * passive.value / 100);
        unit.defense += bonus;
        powerDelta += bonus;
      } else if (passive.effect === "HP_UP") {
        const bonus = Math.floor(unit.maxHp * passive.value / 100);
        unit.maxHp += bonus;
        unit.hp += bonus;
        powerDelta += bonus;
      } else if (passive.effect === "START_RAGE") {
        unit.rage = Math.min(MAX_RAGE, Math.max(unit.rage, Math.floor(passive.value)));
      }
    }
  }
  return powerDelta;
}

function activeControl(unit: BattleUnit): ControlEffect | null {
  return unit.effects.find((effect) => effect.remainingActions > 0)?.type ?? null;
}

/**
 * Deterministic six-position battle resolver.
 * Power comparison selects the opening side; every position is checked once per cycle.
 * Effects and skill behavior are data-driven so hero-specific effects can be added without
 * changing turn sequencing. Target lane mapping is injectable until the VGP board mapping is verified.
 */
export function simulateBattle(input: BattleSimulationInput): BattleSimulationResult {
  if (input.sideA.length !== 6 || input.sideB.length !== 6) {
    throw new Error("Each battle side must contain exactly six positions.");
  }
  const sideA = input.sideA.map((unit) => unit ? structuredClone(unit) : null);
  const sideB = input.sideB.map((unit) => unit ? structuredClone(unit) : null);
  const passivePowerA = applyStartPassives(sideA);
  const passivePowerB = applyStartPassives(sideB);
  const effectivePowerA = input.teamPowerA + passivePowerA;
  const effectivePowerB = input.teamPowerB + passivePowerB;
  const firstSide: BattleSide = effectivePowerA >= effectivePowerB ? "A" : "B";
  const order: BattleSide[] = firstSide === "A" ? ["A", "B"] : ["B", "A"];
  const priority = input.targetPriority ?? defaultTargetPriority;
  const log: BattleLogEntry[] = [];
  const initialState = snapshotBattleState(sideA, sideB);
  const maxCycles = Math.max(1, input.maxCycles ?? 100);
  let sequence = 0;
  let cycles = 0;

  const unitsFor = (side: BattleSide) => side === "A" ? sideA : sideB;
  const enemiesFor = (side: BattleSide) => side === "A" ? sideB : sideA;
  const livingCount = (units: Array<BattleUnit | null>) => units.filter(living).length;

  for (let cycle = 1; cycle <= maxCycles; cycle += 1) {
    cycles = cycle;
    for (let slot = 1; slot <= 6; slot += 1) {
      for (const side of order) {
        const own = unitsFor(side);
        const enemies = enemiesFor(side);
        const actor = own[slot - 1];
        if (!living(actor) || livingCount(enemies) === 0) continue;
        sequence += 1;

        const control = activeControl(actor);
        if (control) {
          const effect = actor.effects.find((item) => item.type === control && item.remainingActions > 0);
          if (effect) effect.remainingActions -= 1;
          log.push({ sequence, cycle, side, slot, actor: actor.name, action: "SKIP", rageAfter: actor.rage, message: `${actor.name} bị ${control} khống chế nên bỏ lượt.`, state: snapshotBattleState(sideA, sideB) });
          continue;
        }

        const skill = actor.skill;
        if (skill && actor.rage >= SKILL_THRESHOLD) {
          actor.rage = 0;
          const effect = skill.effect ?? "DAMAGE";
          if (effect === "HEAL" || effect === "REVIVE") {
            const allies = own.filter((unit): unit is BattleUnit => Boolean(unit && (effect === "REVIVE" ? unit.hp <= 0 && !unit.revived : unit.hp > 0)));
            const target = effect === "REVIVE"
              ? allies[0]
              : skill.target === "SELF" ? actor : [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
            if (target) {
              const amount = Math.max(1, Math.floor(target.maxHp * (skill.effectValue ?? skill.powerPercent) / 100));
              if (effect === "REVIVE") {
                target.hp = Math.min(target.maxHp, amount);
                target.revived = true;
                log.push({ sequence, cycle, side, slot, actor: actor.name, action: "REVIVE", target: target.name, targetSlots: [target.slot], healing: target.hp, rageAfter: actor.rage, message: `${actor.name} dùng ${skill.name}, hồi sinh ${target.name}.`, state: snapshotBattleState(sideA, sideB) });
              } else {
                const before = target.hp;
                target.hp = Math.min(target.maxHp, target.hp + amount);
                log.push({ sequence, cycle, side, slot, actor: actor.name, action: "SKILL", target: target.name, targetSlots: [target.slot], healing: target.hp - before, rageAfter: actor.rage, message: `${actor.name} dùng ${skill.name}, hồi ${target.hp - before} HP cho ${target.name}.`, state: snapshotBattleState(sideA, sideB) });
              }
            } else {
              log.push({ sequence, cycle, side, slot, actor: actor.name, action: "SKILL", rageAfter: actor.rage, message: `${actor.name} dùng ${skill.name} nhưng không có mục tiêu phù hợp.`, state: snapshotBattleState(sideA, sideB) });
            }
          } else {
            const targets = skill.target === "ENEMY_ALL"
              ? enemies.filter(living)
              : [nextTarget(enemies, priority(side, slot))].filter((unit): unit is BattleUnit => Boolean(unit));
            let totalDamage = 0;
            for (const target of targets) {
              const damage = applyDamage(actor, target, skill.powerPercent);
              totalDamage += damage;
              if ((effect === "STUN" || effect === "SEAL" || effect === "SILENCE") && target.hp > 0) target.effects.push({ type: effect, remainingActions: Math.max(1, skill.durationActions ?? skill.effectValue ?? 1) });
              if (effect === "RAGE_DRAIN") target.rage = Math.max(0, target.rage - Math.max(1, skill.effectValue ?? 25));
            }
            log.push({ sequence, cycle, side, slot, actor: actor.name, action: "SKILL", target: targets.map((unit) => unit.name).join(", ") || undefined, targetSlots: targets.map((unit) => unit.slot), damage: totalDamage, rageAfter: actor.rage, message: `${actor.name} thi triển ${skill.name}, gây tổng ${totalDamage} sát thương.`, state: snapshotBattleState(sideA, sideB) });
            for (const target of targets) {
              if (target.hp === 0) {
                log.push({ sequence: ++sequence, cycle, side: side === "A" ? "B" : "A", slot: target.slot, actor: target.name, action: "DEFEAT", message: `${target.name} bị đánh bại.`, state: snapshotBattleState(sideA, sideB) });
              }
            }
          }
        } else {
          const target = nextTarget(enemies, priority(side, slot));
          if (!target) continue;
          const damage = applyDamage(actor, target);
          const rageBonus = (actor.passives ?? [])
            .filter((passive) => passive.trigger === "ON_ATTACK" && passive.effect === "RAGE_GAIN_UP")
            .reduce((sum, passive) => sum + passive.value, 0);
          actor.rage = Math.min(MAX_RAGE, actor.rage + NORMAL_RAGE_GAIN + rageBonus);
          log.push({ sequence, cycle, side, slot, actor: actor.name, action: "NORMAL", target: target.name, targetSlots: [target.slot], damage, rageAfter: actor.rage, message: `${actor.name} tấn công ${target.name}, gây ${damage} sát thương.`, state: snapshotBattleState(sideA, sideB) });
          if (target.hp === 0) {
            log.push({ sequence: ++sequence, cycle, side: side === "A" ? "B" : "A", slot: target.slot, actor: target.name, action: "DEFEAT", message: `${target.name} bị đánh bại.`, state: snapshotBattleState(sideA, sideB) });
          }
        }
      }
    }

    const aliveA = livingCount(sideA);
    const aliveB = livingCount(sideB);
    if (aliveA === 0 || aliveB === 0) {
      const winner = aliveA > 0 ? "A" : aliveB > 0 ? "B" : null;
      return { status: winner === "A" ? "VICTORY" : winner === "B" ? "DEFEAT" : "DRAW", winner, firstSide, effectivePowerA, effectivePowerB, cycles, initialState, sideA, sideB, log };
    }
  }

  // Safety cap: never award a win while any opposing unit is still alive.
  return { status: "DRAW", winner: null, firstSide, effectivePowerA, effectivePowerB, cycles, initialState, sideA, sideB, log };
}
