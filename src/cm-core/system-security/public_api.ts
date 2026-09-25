/*
 * The five shared System-Manager security components. Built once for User Definition (18.20) and reused
 * unchanged by Role Definition (18.22) — six of that form's seven tabs are these components.
 *
 * `cm-permission-access-grid` is exported too because it is the implementation the Facilities and Payers
 * grids share; a future permission grid with a different column set configures it directly rather than
 * copying either wrapper.
 *
 * Kept as its own barrel rather than being added to `src/cm-core/public_api.ts`: that barrel exports the
 * `CmCoreModule` NgModule and the layout pair, and these are standalone components a consumer imports
 * individually.
 */
export * from './cm-access-grid/access-grid.component';
export * from './cm-facility-access-grid/facility-access-grid.component';
export * from './cm-payer-access-grid/payer-access-grid.component';
export * from './cm-permission-access-grid/permission-access-grid.component';
export * from './cm-system-security-tree/system-security-tree.component';
export * from './cm-worklist-security-tree/worklist-security-tree.component';
