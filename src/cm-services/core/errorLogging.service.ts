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

  private makeErrorKey(error, cc): string {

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
    const cc = this.commonService.getCommonCodes();
    if (!error) {
      return;
    }
    const key = this.makeErrorKey(error, cc);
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
      PatientOID: cc.patientOID || 0,
      EncounterOID: cc.encounterOID || 0,
      EpisodeOID: cc.episodeOID || 0,
      FuncCode: cc.functionCode,
      WorkstationInfo: `${window.location.hostname}, ${navigator.platform}`,
      ContextInfo:  error?.url ? 'API Error' : 'Runtime Error',
      OtherInfo: error?.name || 'NA',
      Message: error?.message || 'NA',
      InnerException: error?.InnerException || 'NA',
      Source: error?.source || 'NA',
      Queued: error?.Queued || false,
      StackTrace: error?.StackTrace || 'NA',
      AuthenticationSource: this.authenticationService.getUser()?.Name || 'NA',
      APIUrlInfo: error?.url || 'NA',
      BrowserInfo: navigator.userAgent,
      DeviceInfo: `${navigator.platform}, ${window.screen.width}x${window.screen.height}`,
      StatusCode: error?.status || 0,
      ProductInfo: 'CMANGULAR',
    };
    this.coreService.saveErrorEntry(errorEntry).subscribe();
  }
}