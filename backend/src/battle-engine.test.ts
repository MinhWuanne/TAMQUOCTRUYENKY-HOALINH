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

test("empty positions are ignored and battle ends when one side has no living units", () => {
  const a = [unit("A1", 1, 1000), null, null, null, null, null];
  const b = [unit("B1", 1, 1), null, null, null, null, null];
  const result = simulateBattle({ sideA: a, sideB: b, teamPowerA: 200, teamPowerB: 100 });
  assert.equal(result.status, "VICTORY");
  assert.equal(result.winner, "A");
});
