import { migrateDatabase } from './migrations.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL ausente.');
await migrateDatabase(process.env.DATABASE_URL);
console.log('Migrações aplicadas.');
