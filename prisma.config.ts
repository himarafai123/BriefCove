import { defineConfig } from 'prisma/config'
if (process.getBuiltinModule('fs').existsSync('.env')) process.loadEnvFile()
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DIRECT_URL ?? process.env.DATABASE_URL },
})
