import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { delay, Observable, of } from 'rxjs';
import { ReporTrackReport, ReportList, ReportListItem } from 'projects/cm-midas-api';
import mockReportList from './mock-report-list.json';

// Extended interface for mock data that includes Code property
interface ReportListItemWithCode extends ReportListItem {
  Code?: string;
}

interface ReportListWithCode extends Omit<ReportList, 'Reports'> {
  Reports?: Array<ReportListItemWithCode>;
}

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

  getReportList(): Observable<ReportListWithCode> {
    if (this.useMockData) {
      return of(mockReportList as ReportListWithCode).pipe(delay(500));
    }
    return this.http.get<ReportList>('/api/reports/list');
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
          }
        ]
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
          }
        ]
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
          }
        ]
      },
      423: {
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
