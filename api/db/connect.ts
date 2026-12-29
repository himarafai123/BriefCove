import { readFile, readdir, mkdir } from 'node:fs/promises'
import { PrismaClient } from '../../.generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { PGlite } from '@electric-sql/pglite'
import { PrismaPGlite } from 'pglite-prisma-adapter'

export type DB = PrismaClient
export async function connect(url?: string, ephemeral = false) {
  if (url) {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url, max: 10, connectionTimeoutMillis: 8000 }),
    })
    await db.$connect()
    return { db, close: () => db.$disconnect() }
  }
  if (!ephemeral) await mkdir('.data', { recursive: true, mode: 0o700 })
  const pg = new PGlite(ephemeral ? 'memory://' : '.data/briefcove')
  await pg.exec('CREATE TABLE IF NOT EXISTS _local_migrations (id text PRIMARY KEY)')
  const folder = 'prisma/migrations'
  for (const file of (await readdir(folder, { withFileTypes: true }))
    .filter((f) => f.isDirectory())
    .map((f) => f.name)
    .sort()) {
    if ((await pg.query('SELECT id FROM _local_migrations WHERE id=$1', [file])).rows.length)
      continue
    const sql = await readFile(folder + '/' + file + '/migration.sql', 'utf8')
    await pg.transaction(async (tx) => {
      await tx.exec(sql)
      await tx.query('INSERT INTO _local_migrations(id) VALUES($1)', [file])
    })
  }
  const db = new PrismaClient({
    adapter: new PrismaPGlite(pg),
    transactionOptions: { timeout: 10000 },
  })
  return {
    db,
    close: async () => {
      await db.$disconnect()
      if (!pg.closed) await pg.close()
    },
  }
}
