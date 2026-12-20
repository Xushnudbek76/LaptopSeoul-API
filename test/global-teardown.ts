export default async function globalTeardown() {
  const pg = (globalThis as Record<string, unknown>).__TEST_PG__ as { stop(): Promise<void> } | undefined;
  if (pg) await pg.stop();
}
