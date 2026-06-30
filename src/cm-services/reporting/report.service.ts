import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { delay, map, Observable, of, catchError } from 'rxjs';
import { ReporTrackReport, ReportList, ReportListItem, ReporTrackService, UserReportDefn } from 'projects/cm-midas-api';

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
        const allowedReportTypes = ['ReporTrack Document', 'ReporTrack Report', 'ReporTrack Group'];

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

  private mockStandardReports: { key: string; text: string }[] = [
    { key: '1', text: 'Monthly Case Summary' },
    { key: '2', text: 'Quarterly Risk Report' },
    { key: '3', text: 'Annual Quality Metrics' },
    { key: '4', text: 'Patient Encounter Overview' },
    { key: '5', text: 'Worklist Activity Report' },
  ];

  getStandardReportList(): Observable<{ key: string; text: string }[]> {
    // TODO: replace of() with real call when endpoint is ready:
    // return this.http.get<{ key: string; text: string }[]>('/api/ReporTrack/standardreports');
    return of(this.mockStandardReports).pipe(delay(300));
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
