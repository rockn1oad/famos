// npm run pull — replace the LOCAL database with a copy of the hosted one.
//
// Reads the hosted database (never writes to it), resets the local database
// without the fake seed, and loads the copy. Photos (storage) aren't copied.
// The dump holds real family data: it goes in legacy/ (git-ignored) and is
// deleted when the load finishes.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";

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

function supabase(...args: string[]) {
  execFileSync("npx", ["supabase", ...args], { stdio: "inherit" });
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
  console.log("Done. Sign in with your real email; codes: npm run mail");
} finally {
  rmSync(FILE, { force: true });
}
