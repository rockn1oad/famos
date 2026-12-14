/**
 * Old app (SQLite) -> FamOS (Supabase) import tooling. Step 2.
 *
 *   npm run legacy -- snapshot              copy the live old database
 *   npm run legacy -- snapshots             list snapshots
 *   npm run legacy -- load   --area meals   load raw tables into legacy.*
 *   npm run legacy -- verify --area meals   compare legacy.* to the snapshot
 *   npm run legacy -- import recipes        legacy.* -> real tables
 *   npm run legacy -- check  recipes        compare real tables to legacy.*
 *   npm run legacy -- photos                upload recipe photos to Storage
 *
 * load/verify target the local stack; add --remote for the hosted project.
 * Areas: core, meals, fitness, finance, home, all (see areas.mts).
 * --snapshot <id|path> picks a snapshot (default: the newest).
 *
 * Snapshots and generated SQL hold real family data. They live in /legacy/,
 * which is gitignored. Nothing here writes to the old app's database.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";

import {
  type Area,
  checkAreaMap,
  LOADABLE_AREAS,
  tablesFor,
} from "./areas.mts";

const ROOT = resolve(import.meta.dirname, "../..");
const SNAPSHOT_DIR = join(ROOT, "legacy/snapshots");
const OUT_DIR = join(ROOT, "legacy/out");
const CUTOVER_DIR = join(ROOT, "scripts/legacy/cutover");
const DEFAULT_SOURCE =
  process.env.LEGACY_SQLITE_PATH ??
  join(homedir(), "Sites/kids-fitness-app/server/data.sqlite");
const ROWID = "_rowid";
const ROWS_PER_INSERT = 500;
const DOLLAR_TAG = "$legacy_load$";

type Manifest = {
  id: string;
  source: string;
  created_at: string;
  sha256: string;
  tables: Record<string, number>;
};

type PgType = "bigint" | "numeric" | "double precision" | "text";
type Column = { name: string; type: PgType };
type Value = null | bigint | number | string;

// ---------------------------------------------------------------------------

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { values: opts, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      area: { type: "string" },
      snapshot: { type: "string" },
      source: { type: "string" },
      remote: { type: "boolean", default: false },
      "sql-only": { type: "boolean", default: false },
    },
  });

  switch (command) {
    case "snapshot":
      return snapshot(opts.source ?? DEFAULT_SOURCE);
    case "snapshots":
      return listSnapshots();
    case "load":
      return load(
        parseArea(opts.area),
        opts.snapshot,
        opts.remote,
        opts["sql-only"],
      );
    case "verify":
      return verify(parseArea(opts.area), opts.snapshot, opts.remote);
    case "import":
      return runImport(parseCutover(positionals[0]), opts.remote);
    case "check":
      return runCheck(parseCutover(positionals[0]), opts.remote);
    case "photos":
      return uploadPhotos(
        opts.snapshot,
        opts.source ?? DEFAULT_SOURCE,
        opts.remote,
      );
    default:
      fail(
        "Usage: npm run legacy -- <snapshot|snapshots|load|verify|import|check|photos> [--area <area>] [--snapshot <id>] [--remote]",
      );
  }
}

// --- snapshot --------------------------------------------------------------

async function snapshot(source: string) {
  mkdirSync(SNAPSHOT_DIR, { recursive: true });
  const id = monctonStamp();
  const file = join(SNAPSHOT_DIR, `${id}.sqlite`);

  // SQLite's online backup: a consistent copy while the old app keeps
  // running, including changes still in its -wal file. Read-only on source.
  const src = new DatabaseSync(source, { readOnly: true });
  await backup(src, file);
  src.close();

  const db = openSnapshot(file);
  const check = db.prepare("pragma integrity_check").get() as Record<
    string,
    string
  >;
  if (Object.values(check)[0] !== "ok")
    fail(`Integrity check failed: ${JSON.stringify(check)}`);

  const tables = Object.fromEntries(
    listTables(db).map((t) => [t, Number(countRows(db, t))]),
  );
  db.close();

  const manifest: Manifest = {
    id,
    source,
    created_at: new Date().toISOString(),
    sha256: sha256(file),
    tables,
  };
  writeFileSync(
    join(SNAPSHOT_DIR, `${id}.json`),
    JSON.stringify(manifest, null, 2),
  );

  const total = Object.values(tables).reduce((a, b) => a + b, 0);
  console.log(
    `Snapshot ${id}: ${Object.keys(tables).length} tables, ${total} rows`,
  );
  console.log(`  ${file}`);
  reportAreaMap(Object.keys(tables));
}

function listSnapshots() {
  const manifests = readManifests();
  if (!manifests.length)
    return console.log("No snapshots yet: npm run legacy -- snapshot");
  for (const m of manifests) {
    const total = Object.values(m.tables).reduce((a, b) => a + b, 0);
    console.log(
      `${m.id}  ${Object.keys(m.tables).length} tables  ${total} rows  sha256 ${m.sha256.slice(0, 12)}`,
    );
  }
}

// --- load ------------------------------------------------------------------

function load(
  area: Area | "all",
  snapshotArg: string | undefined,
  remote: boolean,
  sqlOnly: boolean,
) {
  const { manifest, file } = pickSnapshot(snapshotArg);
  if (sha256(file) !== manifest.sha256)
    fail(`Snapshot ${manifest.id} changed since it was taken.`);

  const db = openSnapshot(file);
  const problems = checkAreaMap(listTables(db));
  if (problems.length)
    fail(`Fix scripts/legacy/areas.mts first:\n  ${problems.join("\n  ")}`);

  const tables = tablesFor(area);
  const sql: string[] = [
    `-- Generated by npm run legacy -- load --area ${area}`,
    `-- Snapshot ${manifest.id} (sha256 ${manifest.sha256}). REAL FAMILY DATA: do not commit.`,
    // db query runs one statement, so the whole load is one DO block:
    // atomic, either every table loads or nothing changes.
    `do ${DOLLAR_TAG}`,
    "begin",
  ];
  let rowCount = 0;

  for (const table of tables) {
    const columns = inferColumns(db, table);
    const rows = selectAll(db, table, columns);
    rowCount += rows.length;

    const colDefs = [
      `${ident(ROWID)} bigint primary key`,
      ...columns.map((c) => `${ident(c.name)} ${c.type}`),
    ];
    sql.push(
      "",
      `drop table if exists legacy.${ident(table)};`,
      `create table legacy.${ident(table)} (\n  ${colDefs.join(",\n  ")}\n);`,
    );

    const colList = [ROWID, ...columns.map((c) => c.name)]
      .map(ident)
      .join(", ");
    for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
      const values = rows
        .slice(i, i + ROWS_PER_INSERT)
        .map(
          (r) =>
            `(${r.map((v, j) => literal(v, j === 0 ? "bigint" : columns[j - 1].type, table)).join(", ")})`,
        );
      sql.push(
        `insert into legacy.${ident(table)} (${colList}) values\n${values.join(",\n")};`,
      );
    }
  }

  sql.push(
    "",
    `insert into legacy.load_runs (snapshot_id, snapshot_sha256, area, tables, row_count) values (${[
      quote(manifest.id),
      quote(manifest.sha256),
      quote(area),
      `array[${tables.map(quote).join(", ")}]::text[]`,
      String(rowCount),
    ].join(", ")});`,
    "end",
    `${DOLLAR_TAG};`,
    "",
  );
  db.close();

  const body = sql.join("\n");
  if (body.split(DOLLAR_TAG).length !== 3) {
    fail(`The data contains ${DOLLAR_TAG}; pick another tag in cli.mts.`);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const out = join(OUT_DIR, `load-${area}-${manifest.id}.sql`);
  writeFileSync(out, body);
  console.log(
    `Wrote ${out}\n  ${tables.length} tables, ${rowCount} rows from snapshot ${manifest.id}`,
  );
  if (sqlOnly) return;

  console.log(
    `Loading into ${remote ? "the HOSTED project" : "the local stack"}...`,
  );
  const result = spawnSync(
    "npx",
    ["supabase", "db", "query", "--file", out, ...(remote ? ["--remote"] : [])],
    {
      cwd: ROOT,
      // inherit: shows the CLI's errors, and its confirmation for --remote
      stdio: "inherit",
    },
  );
  if (result.status !== 0)
    fail("Load failed; nothing was changed (it runs in one transaction).");
  console.log(
    `Loaded. Check it: npm run legacy -- verify --area ${area}${remote ? " --remote" : ""}`,
  );
}

// --- verify ----------------------------------------------------------------

function verify(
  area: Area | "all",
  snapshotArg: string | undefined,
  remote: boolean,
) {
  const { manifest, file } = pickSnapshot(snapshotArg);
  const db = openSnapshot(file);
  const tables = tablesFor(area);

  // One round trip: every table as a JSON array, ordered by rowid.
  const query = tables
    .map(
      (t) =>
        `select ${quote(t)} as t, (select coalesce(json_agg(x order by x.${ident(ROWID)}), '[]'::json) from legacy.${ident(t)} x) as rows`,
    )
    .join("\nunion all\n");
  const loaded = new Map<string, Record<string, unknown>[]>(
    dbQuery(query, remote).map((r) => [
      String(r.t),
      (typeof r.rows === "string" ? JSON.parse(r.rows) : r.rows) as Record<
        string,
        unknown
      >[],
    ]),
  );

  let bad = 0;
  for (const table of tables) {
    const columns = inferColumns(db, table);
    const expected = selectAll(db, table, columns);
    const actual = loaded.get(table) ?? [];
    const problem = compareTable(columns, expected, actual);
    if (problem) bad++;
    console.log(
      `${problem ? "MISMATCH" : "ok      "}  ${table.padEnd(28)} ${String(expected.length).padStart(5)} rows${problem ? `  ${problem}` : ""}`,
    );
  }
  db.close();

  reportMemberMap(remote);
  if (bad) fail(`\n${bad} table(s) differ from snapshot ${manifest.id}.`);
  console.log(`\nAll ${tables.length} tables match snapshot ${manifest.id}.`);
}

/** First difference between snapshot rows and loaded rows (no values printed). */
function compareTable(
  columns: Column[],
  expected: Value[][],
  actual: Record<string, unknown>[],
) {
  if (expected.length !== actual.length)
    return `row count: snapshot ${expected.length}, loaded ${actual.length}`;
  for (let i = 0; i < expected.length; i++) {
    const row = actual[i];
    const names = [ROWID, ...columns.map((c) => c.name)];
    for (let j = 0; j < names.length; j++) {
      if (!sameValue(expected[i][j], row[names[j]])) {
        return `rowid ${expected[i][0]}, column ${names[j]}`;
      }
    }
    if (Object.keys(row).length !== names.length)
      return `rowid ${expected[i][0]}: column set differs`;
  }
  return null;
}

function sameValue(a: Value, b: unknown) {
  if (a === null || b === null || b === undefined)
    return a === null && (b === null || b === undefined);
  if (typeof a === "string") return a === b;
  // Postgres JSON numbers parse to doubles: exact for integers up to 2^53.
  if (
    typeof a === "bigint" &&
    (a > BigInt(Number.MAX_SAFE_INTEGER) ||
      a < -BigInt(Number.MAX_SAFE_INTEGER))
  ) {
    return String(b) === a.toString();
  }
  return Number(a) === Number(b);
}

function reportMemberMap(remote: boolean) {
  const [r] = dbQuery(
    `select (select count(*) from legacy.kids) as kids,
            (select count(*) from legacy.kids k join legacy.member_map m on m.legacy_kid_id = k.id) as mapped`,
    remote,
  );
  const kids = Number(r.kids),
    mapped = Number(r.mapped);
  console.log(
    mapped === kids
      ? `\nMember map: all ${kids} old family members mapped to profiles.`
      : `\nMember map: ${mapped}/${kids} old family members mapped (needed before a cutover; see README).`,
  );
}

// --- import / check ----------------------------------------------------------

/** Run scripts/legacy/cutover/<name>.sql (one atomic DO block). */
function runImport(name: string, remote: boolean) {
  const file = join(CUTOVER_DIR, `${name}.sql`);
  console.log(
    `Importing ${name} into ${remote ? "the HOSTED project" : "the local stack"}...`,
  );
  const result = spawnSync(
    "npx",
    [
      "supabase",
      "db",
      "query",
      "--file",
      file,
      ...(remote ? ["--remote"] : []),
    ],
    { cwd: ROOT, stdio: "inherit" },
  );
  if (result.status !== 0) fail("Import failed; nothing was changed.");
  console.log(
    `Imported. Check it: npm run legacy -- check ${name}${remote ? " --remote" : ""}`,
  );
}

function runCheck(name: string, remote: boolean) {
  // Comment lines are dropped so the SQL isn't mistaken for a CLI flag.
  const sql = readFileSync(join(CUTOVER_DIR, `${name}.check.sql`), "utf8")
    .split("\n")
    .filter((line) => !line.startsWith("--"))
    .join("\n");
  const rows = dbQuery(sql, remote);
  for (const r of rows) {
    console.log(
      `${r.ok ? "ok      " : "MISMATCH"}  ${String(r.check).padEnd(42)} old ${String(r.expected).padStart(8)}  new ${String(r.actual).padStart(8)}`,
    );
  }
  const bad = rows.filter((r) => !r.ok).length;
  if (bad || !rows.length) fail(`\n${bad} check(s) failed.`);
  console.log(`\nAll ${rows.length} checks passed.`);
}

function parseCutover(name: string | undefined) {
  const names = readdirSync(CUTOVER_DIR)
    .filter((f) => f.endsWith(".sql") && !f.endsWith(".check.sql"))
    .map((f) => f.replace(/\.sql$/, ""));
  if (name && names.includes(name)) return name;
  fail(`Say what to import or check: ${names.join(", ")}`);
}

// --- photos ------------------------------------------------------------------

/**
 * Upload each old recipe photo to recipe-images/<family>/<recipe>.<ext> and
 * point the recipe at it. Skips recipes that already have a photo, so it's
 * safe to re-run. Uses the CLI's project link, so no keys are needed here.
 */
function uploadPhotos(
  snapshotArg: string | undefined,
  source: string,
  remote: boolean,
) {
  const { file } = pickSnapshot(snapshotArg);
  const db = openSnapshot(file);
  const old = db
    .prepare(
      "select id, image_url from recipes where image_url like '/uploads/%'",
    )
    .all() as { id: number; image_url: string }[];
  db.close();

  const targets = new Map(
    dbQuery(
      "select legacy_id, id, family_id, image_path from public.recipes where legacy_id is not null",
      remote,
    ).map((r) => [Number(r.legacy_id), r]),
  );

  let uploaded = 0,
    skipped = 0;
  const problems: string[] = [];
  for (const { id, image_url } of old) {
    const recipe = targets.get(id);
    if (!recipe) {
      problems.push(`old recipe ${id}: not imported yet`);
      continue;
    }
    if (recipe.image_path) {
      skipped++;
      continue;
    }
    const local = join(dirname(source), "uploads", basename(image_url));
    if (!existsSync(local)) {
      problems.push(`old recipe ${id}: photo file is missing`);
      continue;
    }
    const path = `${recipe.family_id}/${recipe.id}${extname(local).toLowerCase()}`;
    const result = spawnSync(
      "npx",
      [
        "supabase",
        "storage",
        "cp",
        "--experimental",
        // --yes: its output is captured, so nobody could answer a prompt.
        ...(remote ? ["--remote", "--yes"] : []),
        local,
        `ss:///recipe-images/${path}`,
      ],
      { cwd: ROOT, encoding: "utf8" },
    );
    // "already exists": an earlier run uploaded it but didn't record it.
    if (
      result.status !== 0 &&
      !/already exists|Duplicate/i.test(result.stderr + result.stdout)
    ) {
      problems.push(
        `old recipe ${id}: upload failed: ${result.stderr.trim().split("\n").at(-1)}`,
      );
      continue;
    }
    dbExec(
      `update public.recipes set image_path = ${quote(path)} where id = ${quote(String(recipe.id))}`,
      remote,
    );
    uploaded++;
    console.log(`  uploaded ${uploaded}: old recipe ${id}`);
  }
  console.log(
    `\n${uploaded} uploaded, ${skipped} already there, ${old.length} photos in the old app.`,
  );
  if (problems.length) fail(problems.join("\n"));
}

// --- SQLite helpers ----------------------------------------------------------

function openSnapshot(file: string) {
  return new DatabaseSync(file, { readOnly: true });
}

function listTables(db: DatabaseSync): string[] {
  return (
    db
      .prepare(
        "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name",
      )
      .all() as { name: string }[]
  ).map((r) => r.name);
}

function countRows(db: DatabaseSync, table: string) {
  return (
    db.prepare(`select count(*) as n from ${ident(table)}`).get() as {
      n: number;
    }
  ).n;
}

/**
 * Postgres type per column, from what's actually stored (SQLite lets any
 * column hold anything). Integers stay exact; an INTEGER column that holds
 * decimals becomes numeric; any text makes the column text.
 */
function inferColumns(db: DatabaseSync, table: string): Column[] {
  const info = db.prepare(`pragma table_info(${ident(table)})`).all() as {
    name: string;
    type: string;
  }[];
  return info.map(({ name, type }) => {
    if (name === ROWID) fail(`${table} already has a column named ${ROWID}.`);
    const classes = new Set(
      (
        db
          .prepare(
            `select distinct typeof(${ident(name)}) as t from ${ident(table)}`,
          )
          .all() as { t: string }[]
      ).map((r) => r.t),
    );
    classes.delete("null");
    if (classes.has("blob"))
      fail(
        `${table}.${name} holds binary data; the loader doesn't handle that yet.`,
      );
    if (classes.has("text")) return { name, type: "text" };
    const declared = type.toUpperCase();
    if (classes.has("real")) {
      return {
        name,
        type: /REAL|FLOA|DOUB/.test(declared) ? "double precision" : "numeric",
      };
    }
    if (classes.has("integer"))
      return {
        name,
        type: /REAL|FLOA|DOUB/.test(declared) ? "double precision" : "bigint",
      };
    // Empty or all-null column: go by the declared type.
    if (/INT/.test(declared)) return { name, type: "bigint" };
    if (/REAL|FLOA|DOUB/.test(declared))
      return { name, type: "double precision" };
    if (/NUM|DEC/.test(declared)) return { name, type: "numeric" };
    return { name, type: "text" };
  });
}

/** Every row as [rowid, ...columns], integers as bigint so nothing rounds. */
function selectAll(
  db: DatabaseSync,
  table: string,
  columns: Column[],
): Value[][] {
  const stmt = db.prepare(
    `select rowid as ${ident(ROWID)}, ${columns.map((c) => ident(c.name)).join(", ")} from ${ident(table)} order by rowid`,
  );
  stmt.setReadBigInts(true);
  stmt.setReturnArrays(true);
  return stmt.all() as unknown as Value[][];
}

// --- SQL helpers -------------------------------------------------------------

function ident(name: string) {
  return `"${name.replace(/"/g, '""')}"`;
}

function quote(text: string) {
  if (text.includes("\u0000"))
    fail("Text contains a NUL byte, which Postgres can't store.");
  return `'${text.replace(/'/g, "''")}'`;
}

function literal(v: Value, type: PgType, table: string): string {
  if (v === null) return "null";
  if (type === "text") return quote(String(v));
  if (typeof v === "bigint") return v.toString();
  if (typeof v === "number") {
    if (Number.isFinite(v)) return String(v); // shortest exact form; Postgres reads it back identically
    if (type === "double precision")
      return `'${v > 0 ? "Infinity" : v < 0 ? "-Infinity" : "NaN"}'`;
    fail(`${table}: non-finite number in a ${type} column.`);
  }
  fail(`${table}: unexpected value type ${typeof v}.`);
}

/** Run SQL through the Supabase CLI and return rows (read-only). */
function dbQuery(sql: string, remote: boolean): Record<string, unknown>[] {
  const result = spawnSync(
    "npx",
    [
      "supabase",
      "db",
      "query",
      // The CLI shapes its output differently when it thinks an AI agent is
      // running it; pin it so everyone gets a plain array of rows.
      "--agent",
      "no",
      "--output-format",
      "json",
      "--read-only",
      ...(remote ? ["--remote"] : []),
      sql,
    ],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
  );
  if (result.status !== 0) fail(`Query failed:\n${result.stderr}`);
  const rows: unknown = JSON.parse(result.stdout);
  if (!Array.isArray(rows)) {
    fail("Unexpected output from `supabase db query` (not a list of rows).");
  }
  return rows as Record<string, unknown>[];
}

/** Run one write statement through the Supabase CLI. */
function dbExec(sql: string, remote: boolean) {
  const result = spawnSync(
    "npx",
    ["supabase", "db", "query", ...(remote ? ["--remote", "--yes"] : []), sql],
    { cwd: ROOT, encoding: "utf8" },
  );
  if (result.status !== 0) fail(`Update failed:\n${result.stderr}`);
}

// --- misc --------------------------------------------------------------------

function parseArea(area: string | undefined): Area | "all" {
  if (area === "all" || LOADABLE_AREAS.includes(area as Area))
    return area as Area | "all";
  fail(`--area must be one of: ${[...LOADABLE_AREAS, "all"].join(", ")}`);
}

function readManifests(): Manifest[] {
  try {
    return readdirSync(SNAPSHOT_DIR)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map(
        (f) =>
          JSON.parse(readFileSync(join(SNAPSHOT_DIR, f), "utf8")) as Manifest,
      );
  } catch {
    return [];
  }
}

function pickSnapshot(arg: string | undefined) {
  const manifests = readManifests();
  if (!manifests.length) fail("No snapshots yet: npm run legacy -- snapshot");
  const wanted = arg
    ? basename(arg).replace(/\.(sqlite|json)$/, "")
    : manifests.at(-1)!.id;
  const manifest = manifests.find((m) => m.id === wanted);
  if (!manifest)
    fail(`No snapshot ${wanted}. See: npm run legacy -- snapshots`);
  return { manifest, file: join(SNAPSHOT_DIR, `${manifest.id}.sqlite`) };
}

function reportAreaMap(tables: string[]) {
  const problems = checkAreaMap(tables);
  if (problems.length)
    console.warn(
      `\nscripts/legacy/areas.mts needs updating:\n  ${problems.join("\n  ")}`,
    );
}

function sha256(file: string) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

/** e.g. 20261213-1530 in Moncton time, so snapshot names match the clock. */
function monctonStamp() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Moncton",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}`;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

await main();
