import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initSync, WasmGameCore } from "../rust-core/wasm_bridge/pkg/wasm_bridge.js";

const EVENT_KIND = {
  ATTACK: 1,
  DAMAGE: 2,
  LEVEL_UP: 8,
  VICTORY: 9,
  BUY_ITEM: 10,
};

const SNAPSHOT = {
  ID: 0,
  HP: 3,
  KILLS: 6,
  DEATHS: 7,
  ASSISTS: 8,
  DAMAGE_DEALT: 25,
  DAMAGE_TAKEN: 26,
};

initSync({ module: readFileSync(new URL("../rust-core/wasm_bridge/pkg/wasm_bridge_bg.wasm", import.meta.url)) });

const game = new WasmGameCore();
game.set_auto_spawn_waves(false);

const snapshotStride = game.snapshot_stride();
const eventStride = game.event_stride();

assert.ok(snapshotStride >= 25, "snapshot stride must expose the shared base entity protocol");
assert.equal(game.event_stride(), 9, "event stride must stay aligned with Web and Android readers");
assert.equal(game.event_numbers_len(), 0, "new games should not expose stale combat events");
assert.equal(game.drain_events_numbers().length, 0, "initial event drain should be empty");

assert.equal(game.buy_item(1, 0), true, "blue hero should be able to buy the first item");
const buyEvents = decodeEvents(game.drain_events_numbers(), eventStride);
const buyItem = buyEvents.find((event) => (
  event.kind === EVENT_KIND.BUY_ITEM
  && event.source === 1
  && event.target === 1
  && event.damage === 300
  && event.extra === 0
));
assert.ok(buyItem, "successful Rust item purchases must emit an economy event with item index");
assert.equal(game.event_numbers_len(), 0, "draining item events must clear the Rust event queue");

assert.equal(game.deal_damage(1, 6, 10_000), true, "blue hero should be able to defeat red hero");

const killEvents = decodeEvents(game.drain_events_numbers(), eventStride);
const lethalDamage = killEvents.find((event) => (
  event.kind === EVENT_KIND.DAMAGE
  && event.source === 1
  && event.target === 6
  && event.killed
));
assert.ok(lethalDamage, "lethal damage must emit a killed damage event");
assert.ok(
  killEvents.some((event) => event.kind === EVENT_KIND.LEVEL_UP && event.source === 1),
  "hero kill XP should emit a level-up event in this setup",
);
assert.equal(game.event_numbers_len(), 0, "draining events must clear the Rust event queue");
assert.equal(game.blue_kills(), 1, "blue team kill counter should advance after a blue kill");
assert.equal(game.red_kills(), 0, "red team kill counter should not advance after a blue kill");

const snapshotAfterKill = game.snapshot_numbers();
const afterKill = rowById(snapshotAfterKill, snapshotStride, 1);
const defeated = rowById(snapshotAfterKill, snapshotStride, 6);
assert.equal(afterKill[SNAPSHOT.KILLS], 1, "killer KDA should be reflected in snapshot numbers");
assert.equal(defeated[SNAPSHOT.DEATHS], 1, "defeated hero death should be reflected in snapshot numbers");

if (snapshotStride > SNAPSHOT.DAMAGE_TAKEN) {
  assert.ok(afterKill[SNAPSHOT.DAMAGE_DEALT] > 0, "snapshot should expose hero damage dealt");
  assert.ok(defeated[SNAPSHOT.DAMAGE_TAKEN] > 0, "snapshot should expose hero damage taken");
}

const redCoreId = 30;
assert.equal(game.deal_damage(1, redCoreId, 10_000), true, "blue hero should be able to destroy the red core");

const victoryEvents = decodeEvents(game.drain_events_numbers(), eventStride);
assert.ok(
  victoryEvents.some((event) => (
    event.kind === EVENT_KIND.VICTORY
    && event.source === 1
    && event.target === redCoreId
  )),
  "destroying the enemy core must emit a victory event",
);
assert.ok(
  victoryEvents.some((event) => (
    event.kind === EVENT_KIND.DAMAGE
    && event.source === 1
    && event.target === redCoreId
    && event.killed
  )),
  "destroying the enemy core must still emit lethal damage for timeline consumers",
);
assert.equal(game.winner_code(), 1, "blue should be reported as the winner after the red core falls");
assert.equal(game.drain_events_numbers().length, 0, "second drain after victory should be empty");

console.log("WASM core event smoke passed.");

function decodeEvents(values, stride) {
  assert.equal(values.length % stride, 0, "event payload length must be stride aligned");
  const events = [];
  for (let i = 0; i < values.length; i += stride) {
    events.push({
      kind: values[i],
      source: values[i + 1],
      target: values[i + 2],
      damage: values[i + 3],
      killed: values[i + 4] > 0,
      x: values[i + 5],
      z: values[i + 6],
      radius: values[i + 7],
      extra: values[i + 8],
    });
  }
  return events;
}

function rowById(values, stride, id) {
  assert.equal(values.length % stride, 0, "snapshot payload length must be stride aligned");
  for (let i = 0; i < values.length; i += stride) {
    if (values[i + SNAPSHOT.ID] === id) return values.slice(i, i + stride);
  }
  assert.fail(`missing snapshot row for entity ${id}`);
}
