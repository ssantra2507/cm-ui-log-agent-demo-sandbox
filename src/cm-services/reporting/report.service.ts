import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { delay, Observable, of } from 'rxjs';
import { ReporTrackReport } from 'projects/cm-midas-api';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  constructor(private http: HttpClient) {}
  useMockData = true; // Set to false to use real API
  getReportDefinition(reportOID: string): Observable<ReporTrackReport> {
    if (this.useMockData) {
      return of(this.getMockReportDefinition(reportOID)).pipe(delay(500));
    }
    return this.http.get<ReporTrackReport>(`/api/reports/${reportOID}/definition`);
  }

  private getMockReportDefinition(reportOID: string): ReporTrackReport {
    // Different mock data based on report type
    const mockDefinitions: Record<string, ReporTrackReport> = {
      p: { // Patient Report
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
          }
        ]
      },
      r: { // Register Report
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
          }
        ]
      },
      d: { // Discharge Report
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
          }
        ]
      },
      q: { // Quality Report (no parameters)
        OID: 4,
        Name: 'Quality Metrics Report',
        FriendlyName: 'Quality Report',
        Parameters: [] // No selection criteria
      }
    };

    return mockDefinitions[reportOID] || {
      OID: parseInt(reportOID) || 0,
      Name: 'Unknown Report',
      FriendlyName: 'Unknown Report',
      Parameters: []
    };
  }
}
