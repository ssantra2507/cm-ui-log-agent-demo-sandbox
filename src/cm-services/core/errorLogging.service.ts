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
  ) { }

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
    const simpleBrowserInfo = this.detectBrowser();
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
      ContextInfo: error?.url ? 'API Error' : 'Runtime Error',
      OtherInfo: error?.name || 'NA',
      Message: error?.message || 'NA',
      InnerException: error?.InnerException || 'NA',
      Source: error?.source || 'NA',
      Queued: error?.Queued || false,
      StackTrace: error?.StackTrace || 'NA',
      AuthenticationSource: this.authenticationService.getUser()?.Name || 'NA',
      APIUrlInfo: error?.url || 'NA',
      BrowserInfo: `Browser: ${simpleBrowserInfo.name}, Version: ${simpleBrowserInfo.version}`,
      DeviceInfo: `${navigator.platform}, ${window.screen.width}x${window.screen.height}`,
      StatusCode: error?.status || 0,
      ProductInfo: 'CMANGULAR',
    };
    this.coreService.saveErrorEntry(errorEntry).subscribe();
  }

  detectBrowser() {
    const userAgent = navigator.userAgent;
    let browserName = 'Unknown Browser';
    let browserversion = 'Unknown Version';

    // Order matters for detection as many browsers include 'Chrome' or 'Safari' in their UA string
    if (userAgent.indexOf('Opera') > -1 || userAgent.indexOf('OPR') > -1) {
      browserName = 'Opera';
      browserversion = userAgent.match(/(Opera|OPR)\/(\d+\.\d+)/)?.[2] || browserversion;
    } else if (userAgent.indexOf('Edg') > -1) { // Edge (Chromium)
      browserName = 'Edge';
      browserversion = userAgent.match(/Edg\/(\d+\.\d+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('Chrome') > -1) {
      browserName = 'Chrome';
      browserversion = userAgent.match(/Chrome\/(\d+\.\d+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('Safari') > -1) {
      browserName = 'Safari';
      browserversion = userAgent.match(/Version\/(\d+\.\d+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('Firefox') > -1) {
      browserName = 'Firefox';
      browserversion = userAgent.match(/Firefox\/(\d+\.\d+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('MSIE') > -1 || userAgent.indexOf('Trident') > -1) { // IE
      browserName = 'Internet Explorer';
      browserversion = userAgent.match(/(MSIE |rv:)(\d+\.\d+)/)?.[2] || browserversion;
    }

    return { name: browserName, version: browserversion, browserAgent: userAgent };
  }
}