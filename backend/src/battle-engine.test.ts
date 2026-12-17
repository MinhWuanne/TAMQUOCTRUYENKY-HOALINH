import test from "node:test";
import assert from "node:assert/strict";
import { simulateBattle, type BattleUnit } from "./battle-engine.js";

function unit(name: string, slot: number, attack = 40): BattleUnit {
  return { instanceId: name, name, slot, maxHp: 100, hp: 100, attack, defense: 0, speed: 10, rage: 0, skill: null, effects: [], revived: false };
}

test("higher team power takes the first action and alternates positions", () => {
  const a = [unit("A1", 1), null, unit("A3", 3), null, null, null];
  const b = [unit("B1", 1), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100, maxCycles: 1 });
  assert.equal(result.firstSide, "A");
  assert.deepEqual(result.log.filter((entry) => entry.action === "NORMAL").map((entry) => entry.actor), ["A1", "B1", "A3"]);
});

test("controlled hero is skipped and next position is evaluated", () => {
  const a = [unit("A1", 1), null, unit("A3", 3), null, null, null];
  a[0]!.effects = [{ type: "STUN", remainingActions: 1 }];
  const b = [unit("B1", 1), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100, maxCycles: 1 });
  assert.equal(result.log[0]?.action, "SKIP");
  assert.equal(result.log[0]?.actor, "A1");
  assert.equal(result.log.find((entry) => entry.actor === "A3")?.action, "NORMAL");
});

test("full teams alternate exactly A1, B1, A2, B2 through slot 6", () => {
  const a = Array.from({ length: 6 }, (_, index) => unit(`A${index+1}`, index+1, 1));
  const b = Array.from({ length: 6 }, (_, index) => unit(`B${index+1}`, index+1, 1));
  for (const hero of [...a, ...b]) hero!.maxHp = hero!.hp = 500;
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 900, teamPowerB: 800, maxCycles: 1 });
  assert.deepEqual(
    result.log.filter((entry) => entry.action !== "DEFEAT").map((entry) => entry.actor),
    ["A1","B1","A2","B2","A3","B3","A4","B4","A5","B5","A6","B6"],
  );
});

test("weaker side takes the first action and B4 control does not delay A5", () => {
  const a = Array.from({ length: 6 }, (_, index) => unit(`A${index+1}`, index+1, 1));
  const b = Array.from({ length: 6 }, (_, index) => unit(`B${index+1}`, index+1, 1));
  for (const hero of [...a, ...b]) hero!.maxHp = hero!.hp = 500;
  b[3]!.effects = [{ type: "STUN", remainingActions: 1 }];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 800, teamPowerB: 900, maxCycles: 1 });
  assert.equal(result.firstSide, "B");
  const actions = result.log.filter((entry) => entry.action !== "DEFEAT");
  assert.deepEqual(actions.slice(0, 10).map((entry) => entry.actor), ["B1","A1","B2","A2","B3","A3","B4","A4","B5","A5"]);
  assert.equal(actions.find((entry) => entry.actor === "B4")?.action, "SKIP");
});

test("skill is cast at 100 rage and consumes all current rage", () => {
  const a = [unit("A1", 1, 100), null, null, null, null, null];
  a[0]!.rage = 145;
  a[0]!.skill = { name: "Test Skill", powerPercent: 150 };
  const b = [unit("B1", 1, 20), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100, maxCycles: 1 });
  const skillLog = result.log.find((entry) => entry.action === "SKILL");
  assert.ok(skillLog);
  assert.equal(skillLog?.rageAfter, 0);
});

test("passive stat bonuses affect initiative and passive triggers affect rage and damage", () => {
  const a = [unit("A1", 1, 100), null, null, null, null, null];
  a[0]!.passives = [
    { trigger: "START", effect: "ATTACK_UP", value: 20 },
    { trigger: "ON_ATTACK", effect: "RAGE_GAIN_UP", value: 10 },
  ];
  const b = [unit("B1", 1, 10), null, null, null, null, null];
  b[0]!.passives = [{ trigger: "ON_HIT", effect: "DAMAGE_REDUCTION", value: 50 }];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 100, teamPowerB: 105, maxCycles: 1 });
  assert.equal(result.firstSide, "A");
  assert.equal(result.sideA[0]!.attack, 120);
  assert.equal(result.sideA[0]!.rage, 35);
  assert.equal(result.sideB[0]!.hp, 40);
});

test("configured stun effect makes the target skip its next position check", () => {
  const a = [unit("A1", 1, 80), null, null, null, null, null];
  a[0]!.rage = 100;
  a[0]!.skill = { name: "Seal", powerPercent: 100, effect: "STUN", durationActions: 1 };
  const b = [unit("B1", 1, 20), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100, maxCycles: 1 });
  assert.equal(result.log.find((entry) => entry.actor === "A1")?.action, "SKILL");
  assert.equal(result.log.find((entry) => entry.actor === "B1")?.action, "SKIP");
});

test("a configured revive returns a defeated ally who can act later in the same cycle", () => {
  const a = [unit("A1", 1, 20), null, unit("A3", 3, 20), null, null, null];
  a[0]!.rage = 100;
  a[0]!.skill = { name: "Revive", powerPercent: 50, effect: "REVIVE", effectValue: 50 };
  a[2]!.hp = 0;
  const b = [unit("B1", 1, 10), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100, maxCycles: 1 });
  assert.ok(result.sideA[2]!.hp > 0);
  assert.equal(result.sideA[2]!.revived, true);
  assert.ok(result.log.some((entry) => entry.actor === "A3" && entry.action === "NORMAL"));
});

test("empty positions are ignored and battle ends when one side has no living units", () => {
  const a = [unit("A1", 1, 1000), null, null, null, null, null];
  const b = [unit("B1", 1, 1), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100 });
  assert.equal(result.status, "VICTORY");
  assert.equal(result.winner, "A");
});


test("battle replay snapshots preserve HP and rage after every action", () => {
  const a = [unit("A1", 1, 40), null, null, null, null, null];
  const b = [unit("B1", 1, 20), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100, maxCycles: 1 });
  assert.equal(result.initialState.sideA[0]?.hp, 100);
  assert.equal(result.initialState.sideB[0]?.hp, 100);
  const first = result.log[0];
  assert.equal(first?.actor, "A1");
  assert.equal(first?.state.sideB[0]?.hp, 60);
  assert.deepEqual(first?.targetSlots, [1]);
  assert.equal(first?.state.sideA[0]?.rage, 25);
  const second = result.log[1];
  assert.equal(second?.actor, "B1");
  assert.equal(second?.state.sideA[0]?.hp, 80);
  assert.equal(second?.state.sideB[0]?.rage, 25);
});

test("defeat replay event identifies the fallen unit on its own side", () => {
  const a = [unit("A1", 1, 1000), null, null, null, null, null];
  const b = [unit("B1", 1, 1), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100 });
  const defeated = result.log.find((entry) => entry.action === "DEFEAT");
  assert.equal(defeated?.side, "B");
  assert.equal(defeated?.slot, 1);
  assert.equal(defeated?.state.sideB[0]?.hp, 0);
});
