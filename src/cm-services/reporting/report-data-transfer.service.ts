import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { DocumentViewerService, ReporTrackService } from 'projects/cm-midas-api';
import { GetTabularReportRequest } from 'projects/cm-midas-api/model/getTabularReportRequest';

export interface FacilityDto {
  OID: number;
  Name: string;
  Code?: string;
}

export interface PreCheckRequest {
  Facilities: FacilityDto[];
  AllFacilities: boolean;
  IndicatorOID: number;
  StartMonth: string;
  EndMonth: string;
  SessionID: number;
}

export interface PreCheckResponse {
  MessageError?: string;
  MessageAsk?: string;
  MessageWarning?: string;
}

export interface ReportDataTsfrResponse extends PreCheckResponse {
  Filename?: string;
  FilePath?: string;
  ReportID?: number;
}

export interface ReportCheckStatusResponse {
  ReturnType?: string;
  Status?: string;
  MessageError?: string;
}

export interface FileGetFromDiskResponse {
  Name?: string;
  OriginalFilename?: string;
  OID?: number;
  FilePath?: string;
  Filename?: string;
  FileData?: string;
  FileStream?: string;
  FileSize?: number;
  DateModified?: string;
  DateModifiedDisplay?: string;
  MessageError?: string;
}

export interface FileInfoGetResponse {
  Name?: string;
  DateModified?: string;
  DateModifiedDisplay?: string;
  FileSize?: number;
  FileSizeDisplay?: string;
  OID?: number;
}

export interface FileGetResponse {
  FileStream?: string;
  FileData?: string;
  MessageError?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReportDataTransferService {
  private get apiUrl(): string {
    const browserWindow = window as unknown as { _distEnv?: { apiUrl: string } };
    return browserWindow._distEnv?.apiUrl || 'https://localhost:5001';
  }

  constructor(
    private http: HttpClient,
    private reporTrackService: ReporTrackService,
    private documentViewerService: DocumentViewerService
  ) {}

  preCheckReport(request: PreCheckRequest): Observable<PreCheckResponse> {
    return this.http.post<PreCheckResponse>(`${this.apiUrl}/api/IndicatorProfile/ReportTestForCases`, request);
  }

  reportDataTsfr(request: PreCheckRequest): Observable<ReportDataTsfrResponse> {
    return this.http.post<ReportDataTsfrResponse>(`${this.apiUrl}/api/IndicatorProfile/ReportDataTsfr`, request);
  }

  reportCheckStatus(reportID: number): Observable<ReportCheckStatusResponse> {
    return this.http.get<ReportCheckStatusResponse>(`${this.apiUrl}/api/IndicatorProfile/ReportCheckStatus/${reportID}`);
  }

  fileGetFromDisk(filename: string): Observable<FileGetFromDiskResponse> {
    const payload = {
      Filename: filename,
      CopyToSharePath: false,
      DeleteFromServer: true
    };
    return this.http.post<FileGetFromDiskResponse>(`${this.apiUrl}/api/IndicatorProfile/FileGetFromDisk`, payload);
  }

  getExcelFieldInfo(): Observable<unknown> {
    return this.http.get(`${this.apiUrl}/api/IndicatorProfile/ReportExcelFieldInfo`);
  }

  fileInfoGet(filename: string, folder: string): Observable<FileInfoGetResponse> {
    return this.http.post<FileInfoGetResponse>(`${this.apiUrl}/api/IndicatorProfile/FileInfoGet`, {
      Filename: filename,
      Folder: folder
    });
  }

  fileGet(filename: string, folder: string): Observable<FileGetResponse> {
    return this.http.post<FileGetResponse>(`${this.apiUrl}/api/IndicatorProfile/FileGet`, {
      Filename: filename,
      Folder: folder
    });
  }

  downloadFile(filePath: string): Observable<Blob> {
    return this.documentViewerService.downloadDocumentViewer(filePath) as Observable<Blob>;
  }

  // Legacy methods (kept for backward compatibility)
  compileReport(request: GetTabularReportRequest): Observable<string> {
    return this.reporTrackService.apiReporTrackCompileReportPost(request);
  }

  getCompileResult(userId: string, jobId: string): Observable<unknown> {
    return this.reporTrackService.apiReporTrackGetCompileReportResultGet(userId, jobId);
  }

  checkWorkerStatus(): Observable<unknown> {
    return this.documentViewerService.workerStatus();
  }

  downloadFileFromDisk(jobId: string, userId: string): Observable<Blob> {
    return this.reporTrackService.apiReporTrackGetCompileReportResultGet(userId, jobId).pipe(
      switchMap((filePaths: string[]) => {
        if (!filePaths?.length) {
          throw new Error('No file paths returned');
        }
        return this.documentViewerService.downloadDocumentViewer(filePaths[0]) as Observable<Blob>;
      })
    );
  }
}

