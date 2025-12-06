/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@angular/core';
import { HttpResponse, HttpRequest, HttpHandler, HttpEvent, HttpInterceptor } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ModelError } from 'projects/cm-midas-api/model/models';
import { CoreService } from 'projects/cm-midas-api';
import { LoaderService } from './loader.service';
import { ToastNotificationService } from './toast-notification.service';


/** injectable declaration for loader-interceptor service */
@Injectable()

/** Export class for the loader interceptor. Used to intercept HTTP loads to ultimately show user the spinner. */
export class LoaderInterceptor implements HttpInterceptor {
  /** requests - An HTTP request */
  private requests: HttpRequest<any>[] = [];

  /** Constructor for loader interceptor
   * @param loaderService - The loader service, used to listen on whether or not there is an active HTTP request.
   */
  constructor(private loaderService: LoaderService, private ToastNotification: ToastNotificationService,
    private coreService: CoreService
  ) {}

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

  private logErrorToBE(error: any) {
    const errorEntry: ModelError = {
    DateTime : error.dateTime || new Date().toISOString() ,
    UserOID : error.userId || '' ,
    SessionID : error.sessionId || '' ,
    ErrorID : error.code || '' ,
    PatientOID : error.patientId || '' ,
    EncounterOID : error.encounterId || '' ,
    EpisodeOID : error.episodeId || '' ,
    FuncCode : error.funcCode || null ,
    WorkstationInfo : error.workstationInfo || '' ,
    ContextInfo : error.contextInfo || '' ,
    OtherInfo : error.otherInfo || '' ,
    Message : error.message || '' ,
    InnerException : error.innerException || '' ,
    Source : error.source || '' ,
    Queued : error.queued || false ,
    StackTrace : error.stackTrace || '' ,
    AuthenticationSource : error.authenticationSource || '' ,
    APIUrlInfo : error.url || '' ,
    BrowserInfo : error.browserInfo || '' ,
    DeviceInfo : error.deviceInfo || '' ,
    StatusCode : error.status || 0 ,
    ProductInfo : 'CMANGULAR'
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
