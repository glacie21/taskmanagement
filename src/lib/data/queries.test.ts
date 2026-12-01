import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '@/lib/db/schema';

// Query dijalankan di Postgres sungguhan (PGlite di memori) dengan migrasi asli
const client = new PGlite();
const db = drizzle(client, { schema });
vi.doMock('@/lib/db', () => ({ db }));

const { getProjectProgress, getTaskStatsGroups } = await import('./tasks');

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

describe('query agregasi tugas', () => {
  beforeAll(async () => {
    const dir = new URL('../db/migrations/', import.meta.url);
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      await client.exec(readFileSync(new URL(file, dir), 'utf8'));
    }

    await db.insert(schema.users).values([
      { id: 'u1', name: 'Satu', email: 'satu@contoh.test', password: 'x' },
      { id: 'u2', name: 'Dua', email: 'dua@contoh.test', password: 'x' },
    ]);
    await db.insert(schema.projects).values([
      { id: 'p1', name: 'Alpha', userId: 'u1' },
      { id: 'p2', name: 'Beta', userId: 'u2' },
    ]);
    const base = { title: 'Tugas', userId: 'u1', projectId: 'p1', priority: 'HIGH' as const };
    await db.insert(schema.tasks).values([
      { ...base, status: 'TODO', dueDate: day('2026-10-17') },
      { ...base, status: 'TODO', dueDate: day('2026-10-18') },
      { ...base, status: 'TODO' },
      { ...base, status: 'DONE' },
      { ...base, status: 'TODO', projectId: null },
      { ...base, userId: 'u2', projectId: 'p2', status: 'DONE' },
    ]);
  }, 30_000);

  afterAll(() => client.close());

  it('mengelompokkan tugas milik user dan menghitung yang lewat tenggat', async () => {
    const groups = await getTaskStatsGroups('u1', day('2026-10-18'));

    expect(groups).toHaveLength(3);
    expect(groups).toEqual(
      expect.arrayContaining([
        // Tenggat hari ini dan tanpa tenggat tidak dihitung lewat tenggat
        { status: 'TODO', priority: 'HIGH', projectId: 'p1', total: 3, pastDue: 1 },
        { status: 'DONE', priority: 'HIGH', projectId: 'p1', total: 1, pastDue: 0 },
        { status: 'TODO', priority: 'HIGH', projectId: null, total: 1, pastDue: 0 },
      ]),
    );
  });

  it('menghitung progres proyek', async () => {
    expect(await getProjectProgress('u1', 'p1')).toEqual({ total: 4, done: 1 });
  });

  it('tidak menghitung tugas milik user lain', async () => {
    expect(await getProjectProgress('u1', 'p2')).toEqual({ total: 0, done: 0 });
  });
});
