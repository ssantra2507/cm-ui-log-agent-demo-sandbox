import { Injectable } from '@angular/core';
import { CoreService, ModelError } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CoreService as CommonService } from 'src/cm-services/core/core.service';

@Injectable({ providedIn: 'root' })

export class ErrorLoggingService {
  private recentKeys = new Set<string>();
  private dedupeWindowMs = 5000;

  constructor(
    private coreService: CoreService,
    private authenticationService: AuthenticationService,
    private commonService: CommonService
  ) {}

  private rememberKeyForAWhile(key: string) {
    this.recentKeys.add(key);
    setTimeout(() => this.recentKeys.delete(key), this.dedupeWindowMs);
  }

  private makeErrorKey(error): string {
    const cc = this.commonService.getCommonCodes();
    return JSON.stringify({
      code: error?.code,
      message: error?.message,
      url: error?.url,
      status: error?.status,
      source: error?.source,
      func: cc.functionCode,
      patient: cc.patientOID,
      encounter: cc.encounterOID,
      episode: cc.episodeOID,
    });
  }

   logErrorToBE(error) {
    if (!error) {
      return;
    }
    const key = this.makeErrorKey(error);
    if (this.recentKeys.has(key)) {
      console.warn('Duplicate error (windowed) skipped');
      return;
    }
    this.rememberKeyForAWhile(key);

    const errorEntry: ModelError = {
      DateTime: new Date().toISOString(),
      UserOID: this.authenticationService.getUser()?.OID || 0,
      SessionID: this.authenticationService.getSessionId() || 0,
      ErrorID: error?.ErrorID || 0,
      PatientOID: this.commonService.getCommonCodes().patientOID || 0,
      EncounterOID: this.commonService.getCommonCodes().encounterOID || 0,
      EpisodeOID: this.commonService.getCommonCodes().episodeOID || 0,
      FuncCode: this.commonService.getCommonCodes().functionCode || '',
      WorkstationInfo: `${window.location.hostname}, ${navigator.platform}`,
      ContextInfo: error?.ContextInfo || '',
      OtherInfo: error?.name || '',
      Message: error?.message || '',
      InnerException: error?.InnerException || '',
      Source: error?.Source || '',
      Queued: error?.Queued || false,
      StackTrace: error?.StackTrace || '',
      AuthenticationSource: error?.AuthenticationSource || '',
      APIUrlInfo: error?.url || '',
      BrowserInfo: navigator.userAgent,
      DeviceInfo: `${navigator.platform}, ${window.screen.width}x${window.screen.height}`,
      StatusCode: error?.status || 0,
      ProductInfo: 'CMANGULAR',
      status: 0,
      url: ''
    };
    this.coreService.saveErrorEntry(errorEntry).subscribe();
  }
}