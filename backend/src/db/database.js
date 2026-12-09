import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbInstance = null;

export function getDb(dbPathOverride) {
  if (dbInstance && !dbPathOverride) return dbInstance;

  const targetPath = dbPathOverride || process.env.SQLITE_DB_PATH || path.join(__dirname, '../../data/mandisetu.db');
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  db.exec(schema);

  if (!dbPathOverride) {
    dbInstance = db;
  }
  return db;
}

export function resetDbForTests() {
  dbInstance = null;
}

export function logAudit(db, { actorUserId = null, action, entity, entityId = null, details = '' }) {
  db.prepare(
    `INSERT INTO audit_logs (actor_user_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)`
  ).run(actorUserId, action, entity, entityId, details);
}
