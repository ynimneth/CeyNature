// Exact migration bytes approved for this release. Update only with reviewed migrations.
const ledger = [
  ['20261130171555_initial_phase03','383ec757f4aa37e8f92589658f22dc51a12205b38c9a1a7b2658ee779018f853'],
  ['20261202080000_phase04a_admin_foundation','a44ca880ece43ea02cc285e2675999781d9b6b8d875965fbee55f133f9cd8882'],
  ['20261202223000_phase04f_media_activation','9ab67338f8d00c0cc5a021a1acb3bbe19e5bb73d6856290970537173e3102339'],
  ['20261204153000_phase05a_crm_suppliers','67363b34f53ad62ec706eec13bcf1b6aed77c1bb2d423928a923eddd2a22abdc'],
]

export const ledgerQuery = 'SELECT migration_name, checksum, finished_at, rolled_back_at FROM public._prisma_migrations ORDER BY migration_name'

export function verifyLedger(rows: Record<string, unknown>[]) {
  if (rows.length !== ledger.length || rows.some((row, i) =>
    row.migration_name !== ledger[i][0] || row.checksum !== ledger[i][1] || !row.finished_at || row.rolled_back_at))
    throw new Error('Migration history mismatch')
}
