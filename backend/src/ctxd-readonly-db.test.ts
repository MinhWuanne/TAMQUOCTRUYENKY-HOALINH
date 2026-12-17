import assert from "node:assert/strict";
import { test } from "node:test";
import { getCtxdServer, isCtxdReadOnlyDatabaseConfigured, listCtxdServers } from "./ctxd-readonly-db.js";

const names = ["CTXD_READONLY_SERVERS", "CTXD_READONLY_DATABASE_URL", "CTXD_SERVER_LABEL", "CTXD_READONLY_DATABASE_URL_S1", "CTXD_READONLY_DATABASE_URL_S2", "CTXD_SERVER_LABEL_S1", "CTXD_SERVER_LABEL_S2", "CTXD_SERVER_ID_S1", "CTXD_SERVER_ID_S2"];
function withEnv(values: Record<string, string | undefined>, run: () => void) {
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  for (const name of names) delete process.env[name];
  for (const [name, value] of Object.entries(values)) if (value !== undefined) process.env[name] = value;
  try { run(); } finally { for (const name of names) { delete process.env[name]; if (previous[name] !== undefined) process.env[name] = previous[name]; } }
}

test("legacy single-server environment remains supported", () => {
  withEnv({ CTXD_READONLY_DATABASE_URL: "mysql://reader:secret@127.0.0.1:3306/s1", CTXD_SERVER_LABEL: "Shard One" }, () => {
    assert.equal(isCtxdReadOnlyDatabaseConfigured(), true);
    assert.deepEqual(listCtxdServers(), [{ id: "default", label: "Shard One", serverId: null }]);
    assert.equal(getCtxdServer()?.id, "default");
  });
});

test("explicit server registry maps each allowlisted shard to its own label and game server ID", () => {
  withEnv({
    CTXD_READONLY_SERVERS: "s1,s2",
    CTXD_READONLY_DATABASE_URL_S1: "mysql://reader:secret@127.0.0.1:3306/s1",
    CTXD_READONLY_DATABASE_URL_S2: "mysql://reader:secret@127.0.0.1:3306/s2",
    CTXD_SERVER_LABEL_S1: "Shard One", CTXD_SERVER_LABEL_S2: "Shard Two",
    CTXD_SERVER_ID_S1: "910001", CTXD_SERVER_ID_S2: "910002",
  }, () => {
    assert.deepEqual(listCtxdServers(), [
      { id: "s1", label: "Shard One", serverId: "910001" },
      { id: "s2", label: "Shard Two", serverId: "910002" },
    ]);
    assert.equal(getCtxdServer()?.id, undefined);
    assert.equal(getCtxdServer("s2")?.serverId, "910002");
  });
});
