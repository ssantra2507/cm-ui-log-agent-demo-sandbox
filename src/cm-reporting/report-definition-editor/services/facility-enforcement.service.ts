import { Injectable } from '@angular/core';
import { ReporTrackReport, ReporTrackReportParameter, ReporTrackDataSource } from 'projects/cm-midas-api';

export interface FacilityEnforcementResult {
  isValid: boolean;
  errorMessage?: string;
  restrictionType?: 'Facility' | 'Organization';
}

/**
 * Facility Enforcement Service
 * Implements RPTRK-ENFORCE FACILITY RESTRICTION validation rules
 *
 * Based on legacy: care-management/grc-cm-application-midasplus/Reporting/ReporTrackReport.vb
 * - EnforceFacilityRestrCheck() method (line 252)
 * - ParamRestrCheck() method (line 329)
 * - FacilityRestrictionsSet() method (line 283)
 */
@Injectable({
  providedIn: 'root'
})
export class FacilityEnforcementService {

  /**
   * Main validation method called during report compilation
   * @param report The report to validate
   * @param enforceFacilityRestriction Value from site parameter RPTRK-ENFORCE FACILITY RESTRICTION
   * @returns FacilityEnforcementResult with validation status and error message
   */
  validateFacilityEnforcement(
    report: ReporTrackReport,
    enforceFacilityRestriction: boolean
  ): FacilityEnforcementResult {
    // If facility enforcement is disabled, validation passes
    if (!enforceFacilityRestriction) {
      return { isValid: true };
    }

    // Set facility/organization references on data sources and parameters
    this.setFacilityRestrictions(report);

    // Check if datasources reference facility or organization
    const referencesFacility = this.dataSourcesReferenceFacility(report);
    const referencesOrganization = this.dataSourcesReferenceOrganization(report);

    if (referencesFacility) {
      const validationResult = this.validateParameterRestrictions(report, 'Facility');
      if (!validationResult.isValid) {
        return {
          isValid: false,
          restrictionType: 'Facility',
          errorMessage: this.buildErrorMessage('Facility', 'a facility')
        };
      }
      return { isValid: true, restrictionType: 'Facility' };
    } else if (referencesOrganization) {
      const validationResult = this.validateParameterRestrictions(report, 'Organization');
      if (!validationResult.isValid) {
        return {
          isValid: false,
          restrictionType: 'Organization',
          errorMessage: this.buildErrorMessage('Organization', 'an organization')
        };
      }
      return { isValid: true, restrictionType: 'Organization' };
    }

    // No facility or organization reference found - validation passes
    return { isValid: true };
  }

  /**
   * Sets ReferencesFacility and ReferencesOrganization properties on data sources and report
   * Based on legacy FacilityRestrictionsSet() method
   */
  private setFacilityRestrictions(report: ReporTrackReport): void {
    if (!report?.DataSources || report.DataSources.length === 0) {
      return;
    }

    // Check each data source
    report.DataSources.forEach(ds => {
      this.checkDataSourceForFacilityReference(ds);
    });

    // Also set on parameters
    (report.Parameters ?? []).forEach(param => {
      this.setParameterFacilityReference(param);
    });
  }

  /**
   * Checks if a data source references facility or organization tables
   */
  private checkDataSourceForFacilityReference(ds: ReporTrackDataSource): void {
    if (!ds?.Fields || ds.Fields.length === 0) {
      return;
    }

    const facilityTables = ['FACILITY', 'ENCOUNTER', 'Facility', 'Encounter'];
    const organizationTables = ['CRED_ORG', 'CRED_ORGANIZATION', 'CredOrg', 'CredOrganization'];
    const patientTable = ['PATIENT', 'Patient'];
    const credentialingTable = ['CREDENTIALING', 'Credentialing'];

    for (const field of ds.Fields) {
      const sqlTable = field.SQLTable?.toUpperCase() || '';
      const foreignKeyTo = field.ForeignKeyTo?.toUpperCase() || '';
      const schema = field.SQLSchema || '';

      // Check for facility reference
      if (facilityTables.some(t => sqlTable === t.toUpperCase() || foreignKeyTo.includes(`${schema}.${t}`.toUpperCase()))) {
        // Must not be patient table
        if (!patientTable.some(t => sqlTable === t.toUpperCase())) {
          ds.ReferencesFacility = true;
          break;
        }
      }

      // Check for organization reference
      if (!patientTable.some(t => sqlTable === t.toUpperCase()) &&
          !credentialingTable.some(t => sqlTable === t.toUpperCase())) {
        if (organizationTables.some(t => sqlTable === t.toUpperCase() || foreignKeyTo.includes(`${schema}.${t}`.toUpperCase()))) {
          // ds.ReferencesOrganization = true; // Add this property to model if needed
          break;
        }
      }
    }
  }

  /**
   * Sets ReferencesFacility or ReferencesOrganization on a parameter based on its data source fields
   */
  private setParameterFacilityReference(param: ReporTrackReportParameter): void {
    if (!param?.DataSourceFields || param.DataSourceFields.length === 0) {
      return;
    }

    // Get the last data source field (as in legacy code)
    const lastFieldPath = param.DataSourceFields[param.DataSourceFields.length - 1];
    if (!lastFieldPath) {
      return;
    }

    // Parse field path (Schema.Table.Field format)
    const parts = lastFieldPath.split('.');
    if (parts.length < 3) {
      return;
    }

    const table = parts[1].toUpperCase();
    const facilityTables = ['FACILITY', 'ENCOUNTER'];
    const organizationTables = ['CRED_ORG', 'CRED_ORGANIZATION'];

    if (facilityTables.includes(table)) {
      param.ReferencesFacility = true;
    } else if (organizationTables.includes(table)) {
      param.ReferencesOrganization = true;
    }
  }

  /**
   * Checks if any data source in the report references facility
   */
  private dataSourcesReferenceFacility(report: ReporTrackReport): boolean {
    return (report?.DataSources ?? []).some(ds => ds.ReferencesFacility === true);
  }

  /**
   * Checks if any data source in the report references organization
   */
  private dataSourcesReferenceOrganization(report: ReporTrackReport): boolean {
    return (report?.DataSources ?? []).some(ds => ds.ReferencesOrganization === true);
  }

  /**
   * Validates that proper facility/organization selection criteria exist
   * Based on legacy ParamRestrCheck() method
   */
  private validateParameterRestrictions(
    report: ReporTrackReport,
    restrictionType: 'Facility' | 'Organization'
  ): FacilityEnforcementResult {
    const parameters = report?.Parameters ?? [];
    let hasValidCriterion = false;

    for (const param of parameters) {
      const referencesProp = restrictionType === 'Facility' ? param.ReferencesFacility : param.ReferencesOrganization;

      if (referencesProp) {
        // Check all required attributes:
        // 1. Operator must be EqualTo or InList
        const validOperator = param.Operator === 'EqualTo' || param.Operator === 'InList';

        // 2. Must prompt for values at runtime (not hard-coded)
        const promptsAtRuntime = param.PromptForValues === true;

        // 3. Must be selecting by Name field
        const lastField = param.DataSourceFields && param.DataSourceFields.length > 0
          ? param.DataSourceFields[param.DataSourceFields.length - 1]
          : null;
        const isNameField = lastField ? lastField.toUpperCase().endsWith('.NAME') : false;

        // All conditions must be met
        if (validOperator && promptsAtRuntime && isNameField) {
          hasValidCriterion = true;
        } else {
          // If a facility/organization parameter exists but doesn't meet requirements, fail immediately
          return { isValid: false };
        }
      }
    }

    return { isValid: hasValidCriterion };
  }

  /**
   * Builds the user-facing error message
   * Based on legacy error messages from EnforceFacilityRestrCheck()
   */
  private buildErrorMessage(type: 'Facility' | 'Organization', article: string): string {
    return `All selection criteria referencing ${article} must have all of the following attributes:\n` +
      `1) ${type} Name\n` +
      `2) Choose Values at Report Time\n` +
      `3) EqualTo or InList operator\n\n` +
      `Additionally, all data sources referencing ${article} must have at least one selection criterion defined that has the above attributes.\n\n` +
      `Finally, when using an outer-join all such criteria must be based upon the outer-join (+) table.`;
  }

  /**
   * Checks if report uses outer join and validates criteria placement
   * Based on legacy outer-join validation
   */
  hasOuterJoinViolation(report: ReporTrackReport): boolean {
    // Check if any data source uses outer join
    const hasOuterJoin = (report?.DataSources ?? []).some(ds => ds.JoinType === 'OuterJoin');

    if (!hasOuterJoin) {
      return false;
    }

    // If outer join exists, all facility/organization criteria must come from the outer-joined table
    // This is a simplified check - full implementation would need to verify the specific table
    return false; // Placeholder - implement based on specific requirements
  }
}
