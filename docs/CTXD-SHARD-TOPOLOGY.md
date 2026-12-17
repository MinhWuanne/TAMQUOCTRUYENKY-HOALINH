# CTXD shard topology — package evidence

**Source:** `MinhWuanne/QQSG-SERVER-RESEARCH`, packaged configuration under `package/qqsg/`.

## 1. Game instances

| Runtime directory | Game server ID | Game database | `game.id` |
|---|---:|---|---:|
| `game` | `910001` | `s1` | `1` |
| `game1` | `910002` | `s2` | `1` |
| `game2` | `910003` | `s3` | `1` |

Each instance has its own `spring.properties` database name and `server.properties` server ID. The `game.id` value is the same in all three configurations and must not be used as the unique shard key.

## 2. Shared services

- All three game configurations point to the same Common service host/port in this package snapshot.
- All three point to the same List gateway URL.
- The List service has its own `serverId=2` and uses database `qqsg_list`; it is not a game shard database and must not be used as a substitute for `s1`, `s2` or `s3` in the GM data reader.

## 3. Original HT database target

- `ht/application/database.php` points to MySQL database `s1` on the local MySQL host.
- Therefore, the packaged HT panel is configured for the first shard by default. Its visible player/roulette/month counts should not be assumed to represent S2 or S3 without changing the HT database target.
- The Web GM multi-shard reader is configured independently and can select each shard through its own backend environment entry.

## 4. Runtime opening-time values

The package also has per-instance `serverstate.properties` values for `start.server.time`. The first two game directories share one value; the third has a different value. This runtime property is distinct from the HT `User::servertime()` query, which reads `server_config.id=1.time` from the game database. Do not treat these two sources as interchangeable until they are compared on the deployed servers.

## 5. Web GM configuration

Use an explicit backend allowlist:

```dotenv
CTXD_READONLY_SERVERS=s1,s2,s3
CTXD_READONLY_DATABASE_URL_S1=mysql://reader:encoded_password@db-host:3306/s1
CTXD_SERVER_LABEL_S1=Shard 1
CTXD_SERVER_ID_S1=910001
CTXD_READONLY_DATABASE_URL_S2=mysql://reader:encoded_password@db-host:3306/s2
CTXD_SERVER_LABEL_S2=Shard 2
CTXD_SERVER_ID_S2=910002
CTXD_READONLY_DATABASE_URL_S3=mysql://reader:encoded_password@db-host:3306/s3
CTXD_SERVER_LABEL_S3=Shard 3
CTXD_SERVER_ID_S3=910003
```

- Each URL must use a separate MySQL account with SELECT-only grants on the corresponding game database.
- URL-encode reserved characters in credentials.
- The browser receives only server keys, labels and server IDs. It never receives database URLs, usernames or passwords.
- The legacy single-server `CTXD_READONLY_DATABASE_URL` setting remains supported.
- The package configuration files contain embedded credentials/secrets. Do not copy them into the Web GM environment; rotate any credentials reused outside the isolated research package.

## 6. Deployment caveats

- This is evidence from a packaged snapshot, not proof of the current production topology. Confirm the real database names, server IDs, labels, hosts and ports before configuring the reader.
- Do not run the GM migration or prototype migrations against any game shard or the List database.
- No game database has been modified by this research or by the Web GM adapters.


## 7. Automated preflight

After placing the reader variables in `backend/.env` (or exporting them in the backend process environment), run `npm run check:ctxd-readonly` from the repository root. The command tests every allowlisted connection with `SELECT 1`, checks the required table/column set against `information_schema`, prints missing columns and exits non-zero if any shard is unreachable or incompatible. It never prints connection URLs/passwords and does not modify database contents.
