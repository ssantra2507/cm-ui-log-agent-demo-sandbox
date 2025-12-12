/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@angular/core';
import { HttpResponse, HttpRequest, HttpHandler, HttpEvent, HttpInterceptor } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ModelError } from 'projects/cm-midas-api/model/models';
import { CoreService } from 'projects/cm-midas-api';
import { CoreService as CommonService } from './core.service';
import { LoaderService } from './loader.service';
import { ToastNotificationService } from './toast-notification.service';
import { AuthenticationService } from './authentication.service';


/** injectable declaration for loader-interceptor service */
@Injectable()

/** Export class for the loader interceptor. Used to intercept HTTP loads to ultimately show user the spinner. */
export class LoaderInterceptor implements HttpInterceptor {
  /** requests - An HTTP request */
  private requests: HttpRequest<any>[] = [];
  private recentKeys = new Set<string>();
  private dedupeWindowMs = 5000; // skip duplicates seen in the last 5s


  /** Constructor for loader interceptor
   * @param loaderService - The loader service, used to listen on whether or not there is an active HTTP request.
   */
  constructor(private loaderService: LoaderService, private ToastNotification: ToastNotificationService,
    private coreService: CoreService,
    private authenticationService: AuthenticationService,
    private commonService: CommonService,
  ) {
  }

  /** Remove request - removes HTTP Request from the list of requests
   * @param req - HttpRequest<any>
   */
  removeRequest(req: HttpRequest<any>): void {
    const i = this.requests.indexOf(req);
    if (i >= 0) {
      this.requests.splice(i, 1);
    }
    this.loaderService.isLoading.next(this.requests.length > 0);
  }


  private rememberKeyForAWhile(key: string) {
    this.recentKeys.add(key);
    setTimeout(() => this.recentKeys.delete(key), this.dedupeWindowMs);
  }


  private makeErrorKey(error): string {
    const cc = this.commonService.getCommonCodes();
    // Choose fields that uniquely identify an "same error"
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

  private logErrorToBE(error) {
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

  /** Intercept - Intercepts HTTP request other than AppStateManager or Session KeepAlive and pushes pushes a behavior subject
   * @param req - HttPRequest<any> - HTTP request to interrogate
   * @param next - HttpHandler to grab the next handle
   * @returns Observable<httpEvent<any>>
   */
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (req.url.includes('integration') || req.url.includes('keepsessionalive')) {
      this.loaderService.isLoading.next(false);
    } else {
      this.requests.push(req);
      this.loaderService.isLoading.next(true);
    }

    return new Observable((observer) => {
      const subscription = next.handle(req).subscribe(
        (event) => {
          if (event instanceof HttpResponse) {
            this.removeRequest(req);
            observer.next(event);
          }
        },
        (err) => {
          // removed due to to too many errors coming from ApplicationStateManager console.error('error' + err);
          this.removeRequest(req);
          // error logging to BE
          this.logErrorToBE(err);
          observer.error();
          /**for interceptor error handling */
          if (err?.statusText || err?.url) {
            this.ToastNotification.genericToast(
              'Server Error',
              `${err?.statusText} ${err?.url}`,
              'error',
              'Click to copy details to clipboard',
              err
            );
          }
        },
        () => {
          this.removeRequest(req);
          observer.complete();
        }
      );
      // remove request from queue when cancelled
      return () => {
        this.removeRequest(req);
        subscription.unsubscribe();
      };
    });
  }
}
