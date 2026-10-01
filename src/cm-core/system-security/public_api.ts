/*
 * Shared permission-access-grid component - base implementation for grids with multiple permission columns.
 *
 * This is the only component that truly belongs in cm-core/system-security. The specific grid implementations
 * (facility, payer, access) and tree components have been moved to user-definition tabs where they're
 * actually used.
 *
 * This permission-access-grid component is kept here because:
 * 1. It's the shared base implementation that facility/payer grids delegate to
 * 2. Future permission grids with different column sets can configure it directly
 */
export * from './cm-permission-access-grid/permission-access-grid.component';
