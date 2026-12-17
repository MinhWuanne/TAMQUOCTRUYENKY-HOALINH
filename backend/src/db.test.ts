import assert from "node:assert/strict";
import testCase from "node:test";

testCase("GM backend can import without the optional prototype database configured", async () => {
  const previous = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    const { db, isPrototypeDatabaseConfigured } = await import("./db.js");
    assert.equal(isPrototypeDatabaseConfigured(), false);
    assert.throws(() => db.query("SELECT 1"), /DATABASE_URL is not configured/);
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
});
