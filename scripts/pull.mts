// npm run pull — replace the LOCAL database with a copy of the hosted one.
//
// Reads the hosted database and photos (never writes to them), resets the
// local database without the fake seed, loads the copy, then copies the recipe
// and pantry photos. `npm run pull -- --photos` copies only the photos and
// leaves the local data alone.
// The downloads hold real family data: they go in legacy/ (git-ignored) and
// are deleted when done.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { extname } from "node:path";

const FILE = "legacy/production-data.sql";
const CONTAINER = "supabase_db_famos";

// Sign-in sessions and tokens stay where they are.
const SKIP = [
  "audit_log_entries",
  "flow_state",
  "mfa_amr_claims",
  "one_time_tokens",
  "refresh_tokens",
  "sessions",
].map((t) => `auth.${t}`);

// Migrations can leave rows behind; clear everything the copy will fill.
const CLEAR = `
do $$
declare
  tables text;
begin
  select string_agg(format('public.%I', tablename), ', ') into tables
  from pg_tables where schemaname = 'public';
  execute 'truncate ' || tables || ', auth.users cascade';
end $$;
`;

const PHOTO_DIR = "legacy/photos";

function supabase(...args: string[]) {
  execFileSync("npx", ["supabase", ...args], { stdio: "inherit" });
}

/** Copy every photo the local rows point at, hosted -> local. */
function copyPhotos() {
  const rows = execFileSync(
    "docker",
    [
      ["exec", CONTAINER, "psql", "-U", "postgres", "-d", "postgres"],
      ["-At", "-F", "\t", "-c"],
      `select 'recipe-images', image_path from public.recipes
         where image_path is not null
       union select 'pantry-images', photo_path from public.pantry_items
         where photo_path is not null`,
    ].flat(),
    { encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"));

  let copied = 0;
  mkdirSync(PHOTO_DIR, { recursive: true });
  try {
    for (const [bucket, path] of rows) {
      const file = `${PHOTO_DIR}/photo${extname(path)}`;
      const remote = `ss:///${bucket}/${path}`;
      try {
        const quiet = { stdio: "pipe" as const };
        const cp = ["supabase", "storage", "cp", "--experimental"];
        execFileSync("npx", [...cp, "--remote", remote, file], quiet);
        // Fails if it's already here from an earlier pull, which is fine.
        try {
          execFileSync("npx", [...cp, file, remote], quiet);
        } catch (error) {
          if (!/exists|Duplicate/i.test(String((error as Error).message))) {
            throw error;
          }
        }
        copied++;
      } catch (error) {
        console.error(`Couldn't copy ${bucket}/${path}`);
        console.error(
          (error as Error).message.split("\n").slice(-3).join("\n"),
        );
      } finally {
        rmSync(file, { force: true });
      }
    }
  } finally {
    rmSync(PHOTO_DIR, { recursive: true, force: true });
  }
  console.log(`Photos: ${copied} of ${rows.length} copied.`);
}

if (process.argv.includes("--photos")) {
  copyPhotos();
  process.exit(0);
}

mkdirSync("legacy", { recursive: true });
try {
  console.log("1/3 Copying the hosted data (read-only)…");
  supabase(
    "db",
    "dump",
    "--remote",
    "--data-only",
    "--use-copy",
    "--schema",
    "public,auth",
    ...SKIP.flatMap((t) => ["--exclude", t]),
    "--file",
    FILE,
  );

  console.log("2/3 Resetting the local database…");
  supabase("db", "reset", "--no-seed");

  console.log("3/3 Loading the copy…");
  execFileSync(
    "docker",
    [
      ["exec", "-i", CONTAINER],
      ["psql", "-U", "postgres", "-d", "postgres", "--quiet"],
      ["--single-transaction", "-v", "ON_ERROR_STOP=1"],
    ].flat(),
    {
      input: `${CLEAR}\n${readFileSync(FILE, "utf8")}`,
      stdio: ["pipe", "ignore", "inherit"],
    },
  );
  console.log("Copying photos…");
  copyPhotos();
  console.log("Done. Sign in with your real email; codes: npm run mail");
} finally {
  rmSync(FILE, { force: true });
}
