/**
 * Test hooks for the Patient / Encounter Data shell.
 *
 * Colocated constants imported by both the template and any page object, so a rename breaks the
 * TypeScript build in both places instead of silently drifting.
 */
export const PatientDataManagementTestIds = {
  page: 'patient-data-management-page',
  header: 'patient-data-management-header',
  tabs: 'patient-data-management-tabs',
  tab: 'patient-data-management-tab',
  noAccess: 'patient-data-management-no-access',
  help: 'patient-data-management-help-btn',
  footer: 'patient-data-management-footer',
} as const;
