import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { DocumentViewerService, ReporTrackService } from 'projects/cm-midas-api';
import { IndicatorProfileService } from 'projects/cm-midas-api/api/indicatorProfile.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { FileFolders } from 'projects/cm-midas-api/model/fileFolders';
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
  providedIn: 'root',
})
export class ReportDataTransferService {
  constructor(
    private indicatorProfileService: IndicatorProfileService,
    private scheduleReportingService: ScheduleReportingService,
    private reporTrackService: ReporTrackService,
    private documentViewerService: DocumentViewerService
  ) {}

  preCheckReport(request: PreCheckRequest): Observable<PreCheckResponse> {
    return this.indicatorProfileService.reportTestForCases(request) as Observable<PreCheckResponse>;
  }

  reportDataTsfr(request: PreCheckRequest): Observable<ReportDataTsfrResponse> {
    return this.indicatorProfileService.reportDataTsfr(request) as Observable<ReportDataTsfrResponse>;
  }

  reportCheckStatus(reportID: number | string): Observable<ReportCheckStatusResponse> {
    return this.indicatorProfileService.reportCheckStatus(Number(reportID)) as Observable<ReportCheckStatusResponse>;
  }

  fileGetFromDisk(filename: string): Observable<FileGetFromDiskResponse> {
    const payload = { Filename: filename, CopyToSharePath: false, DeleteFromServer: true };
    return this.indicatorProfileService.fileGetFromDisk(payload) as Observable<FileGetFromDiskResponse>;
  }

  applyMacro(filename: string): Observable<FileGetFromDiskResponse> {
    const payload = { Filename: filename, CopyToSharePath: false, DeleteFromServer: true };
    return this.indicatorProfileService.applyMacro(payload) as Observable<FileGetFromDiskResponse>;
  }

  fileInfoGet(filename: string, folder: string): Observable<FileInfoGetResponse> {
    return this.indicatorProfileService.fileInfoGet({ Filename: filename, Folder: folder }) as Observable<FileInfoGetResponse>;
  }

  fileGet(filename: string, folder: string): Observable<FileGetResponse> {
    const folderEnum = folder as FileFolders;
    return this.scheduleReportingService.fileGet(filename, folderEnum) as Observable<FileGetResponse>;
  }

  getExcelFieldInfo(): Observable<unknown> {
    return this.indicatorProfileService.getExcelFieldInfo() as Observable<unknown>;
  }

  downloadFile(filePath: string): Observable<Blob> {
    return this.documentViewerService.downloadDocumentViewer(filePath) as Observable<Blob>;
  }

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
