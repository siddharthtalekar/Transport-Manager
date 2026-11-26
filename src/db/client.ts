import * as SQLite from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as schema from './schema';

/** Singleton SQLite database connection */
const sqlite = SQLite.openDatabaseSync('transport_manager.db');

/** Drizzle ORM instance — import this everywhere you need DB access */
export const db = drizzle(sqlite, { schema });

export { sqlite };
