import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Database } from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const EMPTY_DB: Database = {
  searchLogs: [],
};

let writeQueue = Promise.resolve();

async function ensureDbFile() {
  await mkdir(DATA_DIR, { recursive: true });

  try {
    await readFile(DB_FILE, "utf-8");
  } catch {
    await writeFile(DB_FILE, JSON.stringify(EMPTY_DB, null, 2), "utf-8");
  }
}

export async function readDb(): Promise<Database> {
  await ensureDbFile();
  const raw = await readFile(DB_FILE, "utf-8");
  return JSON.parse(raw) as Database;
}

export async function updateDb(
  updater: (db: Database) => Database | Promise<Database>,
) {
  writeQueue = writeQueue.then(async () => {
    const current = await readDb();
    const next = await updater(current);
    await writeFile(DB_FILE, JSON.stringify(next, null, 2), "utf-8");
  });

  await writeQueue;
}
