import { Injectable } from '@angular/core';
import { CoreService, ModelError, SystemInfo } from 'projects/cm-midas-api';
import { AuthenticationService, HomeService } from 'src/cm-services/public-api';
import { CoreService as CommonService } from 'src/cm-services/core/core.service';


@Injectable({ providedIn: 'root' })

export class ErrorLoggingService {
  private recentKeys = new Set<string>();
  private dedupeWindowMs = 5000;
  systemDetails: SystemInfo;
  info: string;
  aboutInfo: string;

  constructor(
    private coreService: CoreService,
    private authenticationService: AuthenticationService,
    private commonService: CommonService,
    public homeService: HomeService
  ) {
    this.getSystemDetails();
   }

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

  async logErrorToBE(error) {
    const cc = this.commonService.getCommonCodes();
    const simpleBrowserInfo = await this.getFullBrowserInfo();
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
      OtherInfo: this.info || 'NA',
      Message: error?.message || 'NA',
      InnerException: error?.InnerException || 'NA',
      Source: error?.source || 'NA',
      Queued: error?.Queued || false,
      StackTrace: error?.StackTrace || error?.stack || 'NA',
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

    if (userAgent.indexOf('Opera') > -1 || userAgent.indexOf('OPR') > -1) {
      browserName = 'Opera';
      browserversion = userAgent.match(/(Opera|OPR)\/([\d\.]+)/)?.[2] || browserversion;
    } else if (userAgent.indexOf('Edg') > -1) { // Edge (Chromium)
      browserName = 'Edge';
      browserversion = userAgent.match(/Edg\/([\d\.]+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('Chrome') > -1) {
      browserName = 'Chrome';
      browserversion = userAgent.match(/Chrome\/([\d\.]+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('Safari') > -1) {
      browserName = 'Safari';
      browserversion = userAgent.match(/Version\/([\d\.]+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('Firefox') > -1) {
      browserName = 'Firefox';
      browserversion = userAgent.match(/Firefox\/([\d\.]+)/)?.[1] || browserversion;
    } else if (userAgent.indexOf('MSIE') > -1 || userAgent.indexOf('Trident') > -1) { // IE
      browserName = 'Internet Explorer';
      browserversion = userAgent.match(/(MSIE |rv:)([\d\.]+)/)?.[2] || browserversion;
    }

    return { name: browserName, version: browserversion, browserAgent: userAgent };
  }

  async getFullBrowserInfo() {
    let browserName = 'Unknown Browser';
    let browserversion = 'Unknown Version';

    if (navigator.userAgentData) {
      try {
        const uaData = navigator.userAgentData;
        const ua = await uaData.getHighEntropyValues([
          'architecture',
          'model',
          'platform',
          'platformVersion',
          'fullVersionList',
          'uaFullVersion'
        ]);

        // Use the first brand as the main browser
        const primaryBrand = (ua.fullVersionList as Array<{ brand: string; version: string }>)[0];
        browserName = primaryBrand?.brand || 'Unknown Browser';
        browserversion = primaryBrand?.version || (ua.uaFullVersion as string) || 'Unknown Version';

        return { name: browserName, version: browserversion, browserAgent: JSON.stringify(ua.fullVersionList) };
      } catch (error) {
        console.error('Error getting high-entropy values:', error);
        // Fallback to basic userAgent string if high-entropy fails or is blocked
      }
    }
    // Fallback for older browsers or if above fails
    return this.detectBrowser();
  }

  getSystemDetails() {
    this.homeService.getSystemInfo().subscribe(
      (response) => {
        if (response) {
          this.systemDetails = response;
          this.info =
            `Cache Server: ${this.systemDetails.ServerName?.toLowerCase() || ''} ` +
            `Cache Database: ${this.systemDetails.Namespace || ''} ` +
            `Cache Version: ${this.systemDetails.CacheVersion || ''} ` +
            `Deployment Patch Level: ${this.systemDetails.Patchlevel || ''} ` +
            `Dictionary Update Version: ${this.systemDetails.DictUpdVersion || ''}`;

        } else {
          this.info = 'Problem in getting the System Data';
        }
      },
      (err) => console.log(err)
    );
  }

}