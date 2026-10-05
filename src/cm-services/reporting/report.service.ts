import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { delay, map, Observable, of, catchError } from 'rxjs';
import {
  DictTerm,
  ReporTrackReport,
  ReportList,
  ReportListItem,
  ReporTrackService,
  StdReport,
  UserReportDefn,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

export interface StandardReportDefinition {
  reportType: string;
  subReports: { key: string; text: string }[];
  fields: SubReportField[];
  /** Raw StdReport payload — needed to rebuild the compile request without re-fetching. */
  raw?: StdReport;
}

export interface SubReportField {
  fieldId: string;
  fieldType: 'Literal' | 'DateField' | 'SelectSingleFromList' | 'SelectMultipleFromLookup' | string;
  label: string;
  mandatory: boolean;
  newLine: boolean;
  dictionary: string;
  selectItems: { key: string; text: string }[];
  filter?: string;
  filterParameter?: string;
  defaultValue?: string;
  /** Pre-selected term for a *FromLookup field (cm-dictionary takes the DictTerm itself). */
  defaultTerm?: DictTerm;
  /** Pre-selected rows for the array-valued multiselect/multitext controls (EncounterMultiselect,
   *  PatientMultiselect, ProcessFocusLookup, TextMultiple) — their defaultValue is always []. */
  defaultRows?: unknown[];
  dictLookupId?: string;
  lookupFunctionCode?: string;
  dictSearchIndices?: string;
  dictSortColumnDirection?: 'Descending' | 'Ascending';
  displayStar?: boolean;
  isBeginEndTitle?: boolean;
  spacerAbove?: boolean;
  validationCode?: string;
  /** Key of the "at least one of these is required" group this field belongs to (see
   *  StandardReportTabComponent.detectOrGroups) — undefined for fields outside any group. */
  orGroupKey?: string;
}

export const WORKSHEET_LOOKUP_CODES: Record<string, string> = {
  AUW: 'AUE', // Authorization worksheet
  CMGW: 'CMGRE', // CCM worksheet
  BRW: 'BE', // Blood bank worksheet
  QRW: 'QAE', // QM worksheet
};

// Extended interface for mock data that includes Code property
interface ReportListItemWithCode extends ReportListItem {
  Code?: string;
}

interface ReportListWithCode extends Omit<ReportList, 'Reports'> {
  Reports?: Array<ReportListItemWithCode>;
}

@Injectable({
  providedIn: 'root',
})
export class ReportService {
  public authService = inject(AuthenticationService);
  constructor(private http: HttpClient, private reporTrackService: ReporTrackService) {}
  useMockData = true; // Set to false to use real API
  getReportDefinition(reportOID: string): Observable<ReporTrackReport> {
    if (this.useMockData) {
      return of(this.getMockReportDefinition(reportOID)).pipe(delay(500));
    }
    return this.http.get<ReporTrackReport>(`/api/reports/${reportOID}/definition`);
  }

  getReportList(): Observable<ReportListWithCode> {
    // Use the real API endpoint
    return this.reporTrackService.getUserProccessingReports().pipe(
      map((response) => {
        // Define allowed report types
        const allowedReportTypes = ['ReporTrack Document', 'ReporTrack Report', 'ReporTrack Group', 'Crystal'];
        // Filter reports by allowed report types (case-insensitive)
        const filteredReports =
          response.Reports?.filter((item) => {
            const reportType = item.ReportType?.trim();
            if (!reportType) return false;

            // Check if report type matches any of the allowed types (case-insensitive)
            return allowedReportTypes.some((allowedType) => allowedType.toLowerCase() === reportType.toLowerCase());
          }) || [];

        // Transform filtered reports to ReportListWithCode format
        const reports: ReportListItemWithCode[] = filteredReports.map((item) => ({
          OID: item.Report?.OID,
          Name: item.Report?.Name,
          Code: item.Report?.Code,
          ReportType: item.ReportType,
        }));

        return {
          Reports: reports,
        };
      })
    );
  }

  /**
   * Fetches report type definition from API
   * @param reportOID - Report OID as string (from dropdown key)
   * @returns Observable<UserReportDefn | null> with report type information
   */
  getReportTypeDefinition(reportOID: string): Observable<UserReportDefn | null> {
    // Convert string OID to number for API call
    const numericOID = parseInt(reportOID, 10);

    // Validate conversion - API requires numeric parameter
    if (isNaN(numericOID)) {
      console.warn(`Invalid report OID: ${reportOID}`);
      return of(null);
    }

    // Call userReportDefnGet API endpoint
    return this.reporTrackService.userReportDefnGet(numericOID).pipe(
      map((response) => response), // Direct return, no transformation needed
      catchError((error) => {
        console.error('Failed to fetch report type definition:', error);
        return of(null); // Return null for graceful degradation
      })
    );
  }

  getStandardReportList(): Observable<{ key: string; text: string }[]> {
    return this.reporTrackService.getReportsList('SR').pipe(
      map((list) =>
        (list.Reports ?? [])
          .filter((r): r is typeof r & { OID: NonNullable<typeof r.OID>; Name: string } => r.OID != null && !!r.Name)
          .map((r) => ({ key: String(r.OID), text: r.Name }))
      ),
      catchError((error) => {
        console.error('Failed to fetch standard report list:', error);
        return of([]);
      })
    );
  }

  getStandardReportDefinition(reportOid: string): Observable<StandardReportDefinition> {
    const oid = parseInt(reportOid, 10);
    if (isNaN(oid)) return of({ reportType: '', subReports: [], fields: [] as SubReportField[] });
    return this.reporTrackService.getStandardReport(oid, 0).pipe(
      map((report: StdReport) => ({
        reportType: report.ReportType ?? '',
        subReports: (report.SubTypes ?? [])
          .filter((d): d is typeof d & { OID: NonNullable<typeof d.OID>; Name: string } => d.OID != null && !!d.Name)
          .map((d) => ({ key: String(d.OID), text: d.Name })),
        fields: this.mapBaseFields(report.Fields ?? []),
        raw: report,
      })),
      catchError((error) => {
        console.error('Failed to fetch standard report definition:', error);
        return of({ reportType: '', subReports: [], fields: [] as SubReportField[] });
      })
    );
  }

  getSubReportDefinition(reportOid: string, subOid: string): Observable<SubReportField[]> {
    const oid = parseInt(reportOid, 10);
    const subOidNum = parseInt(subOid, 10);
    if (isNaN(oid) || isNaN(subOidNum)) return of([] as SubReportField[]);
    return this.reporTrackService.getStandardReport(oid, subOidNum).pipe(
      map((report: StdReport) => this.mapBaseFields(report.Fields ?? [])),
      catchError((error) => {
        console.error('Failed to fetch sub-report definition:', error);
        return of([]);
      })
    );
  }

  /** Same as getSubReportDefinition but also returns the raw StdReport for compile. */
  getSubReportDefinitionRaw(
    reportOid: string,
    subOid: string
  ): Observable<{ fields: SubReportField[]; raw: StdReport } | null> {
    const oid = parseInt(reportOid, 10);
    const subOidNum = parseInt(subOid, 10);
    if (isNaN(oid) || isNaN(subOidNum)) return of(null);
    return this.reporTrackService.getStandardReport(oid, subOidNum).pipe(
      map((report: StdReport) => ({
        fields: this.mapBaseFields(report.Fields ?? []),
        raw: report,
      })),
      catchError((error) => {
        console.error('Failed to fetch sub-report definition:', error);
        return of(null);
      })
    );
  }

  /** Returns the report-specific patient-lookup function code for a worksheet report
   *  (e.g. AUW→AUE), or null for a normal report that uses the plain encounter lookup. */
  getWorksheetLookupCode(code: string | null | undefined): string | null {
    if (!code) return null;
    return WORKSHEET_LOOKUP_CODES[code.toUpperCase()] ?? null;
  }

  private mapBaseFields(fields: StdReport['Fields'] & {}): SubReportField[] {
    return (fields ?? []).map((f) => {
      const selectItems = (f.SelectItems ?? []).map((s) => ({
        key: s.InternalValue ?? '',
        text: s.ExternalValue ?? '',
      }));
      // Resolve API Dictionary value (e.g. 'UserDefn_2006') to DictionaryEnum key (e.g. 'UserDefn')
      // cm-dictionary / cm-dictionarymultr expect the enum key
      const rawDict = f.Dictionary as string | undefined;
      const dictKey =
        rawDict && rawDict !== 'None'
          ? (Object.keys(DictionaryEnum) as (keyof typeof DictionaryEnum)[]).find(
              (k) => DictionaryEnum[k] === rawDict
            ) ?? rawDict
          : '';

      // Parse DictFilter to extract filter name and parameter
      // Format can be: "FilterName" or "$$FUNCTION^ROUTINE(param)"
      const dictFilter = f.DictFilter?.trim();
      let filter: string | undefined;
      let filterParameter: string | undefined;

      if (dictFilter) {
        // MUMPS expressions (start with $$ or $P or contain ^ or ( ) → use BaseFieldFilter
        const isMumpsExpression =
          dictFilter.startsWith('$$') ||
          dictFilter.startsWith('$P') ||
          dictFilter.includes('^') ||
          dictFilter.includes('(');
        if (isMumpsExpression) {
          filter = 'BaseFieldFilter';
          filterParameter = dictFilter;
        } else {
          // Simple filter name (e.g., "FacilitiesForUser")
          filter = dictFilter;
        }
      }

      return {
        fieldId: String(f.FieldID ?? ''),
        fieldType: (f.FieldType as string) ?? '',
        label: f.Label ?? '',
        mandatory: !!f.Mandatory,
        newLine: !!f.NewLine,
        dictionary: dictKey,
        selectItems,
        filter,
        filterParameter,
        defaultValue: f.Values?.[0]?.Name ?? undefined,
        dictLookupId: f.DictLookupID ?? undefined,
        lookupFunctionCode: f.LookupFunctionCode ?? undefined,
        dictSearchIndices: f.DictSearchIndices ?? undefined,
        dictSortColumnDirection: 'Descending',
        validationCode: f.ValidationCode ?? undefined,
      };
    });
  }

  private getMockReportDefinition(reportOID: string): ReporTrackReport {
    // Different mock data based on report type
    const mockDefinitions: Record<string, ReporTrackReport> = {
      552: {
        OID: 1,
        Name: 'Patient Demographics Report',
        FriendlyName: 'Patient Report',
        Parameters: [
          {
            OID: 3,
            ParameterType: 'Text',
            DisplayName: 'Medical Record Number',
            Operator: 'EqualTo',
            PromptForValues: true,
            Mandatory: false,
          },
        ],
      },
      553: {
        OID: 2,
        Name: 'Register Summary Report',
        FriendlyName: 'Register Report',
        Parameters: [
          {
            OID: 4,
            ParameterType: 'Text',
            DisplayName: 'Registration Date',
            Operator: 'Between',
            PromptForValues: true,
            Mandatory: true,
          },
        ],
      },
      681: {
        OID: 3,
        Name: 'Discharge Summary Report',
        FriendlyName: 'Discharge Report',
        Parameters: [
          {
            OID: 8,
            ParameterType: 'Text',
            DisplayName: 'Discharge Disposition',
            Operator: 'EqualTo',
            SpecialLookup: 'DischargeDisposition',
            PromptForValues: true,
            Mandatory: false,
          },
        ],
      },
      423: {
        OID: 4,
        Name: 'Quality Metrics Report',
        FriendlyName: 'Quality Report',
        Parameters: [], // No selection criteria
      },
    };

    return (
      mockDefinitions[reportOID] || {
        OID: parseInt(reportOID) || 0,
        Name: 'Unknown Report',
        FriendlyName: 'Unknown Report',
        Parameters: [],
      }
    );
  }

  reporTrackReportGetByName(
    reportName: string,
    InquiryMode: boolean,
    ReportDisplayed: boolean
  ): Observable<ReporTrackReport | null> {
    return this.reporTrackService.reporTrackReportGetByName(reportName, InquiryMode, ReportDisplayed).pipe(
      map((response) => response || null),
      catchError((error) => {
        console.error('Failed to fetch report by name:', error);
        return of(null); // Return null for graceful degradation
      })
    );
  }
}
