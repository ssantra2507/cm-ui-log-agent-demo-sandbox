/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, Inject, Injectable, InjectionToken, Injector } from '@angular/core';
import { from } from 'linq-to-typescript';
import { environment } from 'src/cm-app/environments/environment';
import { HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, LogoutReason } from 'src/cm-services/public-api';
import * as Rollbar from 'rollbar';
import * as StackTrace from 'stacktrace-js';
import { ToastrService } from 'ngx-toastr';
import { ClipboardService } from 'ngx-clipboard';

const rollbarConfig: Rollbar.Configuration = {
  // This is a trial rollbar account.
  // If it going to help us we can talk about purchasing license. Otherwise this will be removed in a couple months
  accessToken: 'a25a614960b149d1b4fbde19e87bbef5',
  captureUncaught: true,
  captureUnhandledRejections: false,
  environment: 'V11 DEV & QC',
  logLevel: 'error',
  captureIp: true,
  captureUsername: true,
};

// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function rollbarFactory() {
  return new Rollbar(rollbarConfig);
}

export const RollbarService = new InjectionToken<Rollbar>('rollbar');

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private authenticationService: AuthenticationService;
  private toaster: ToastrService;

  constructor(
    @Inject(RollbarService) private rollbar: Rollbar,
    private injector: Injector,
    private clipboard: ClipboardService
  ) {
    setTimeout(() => (this.authenticationService = this.injector.get(AuthenticationService)));
    setTimeout(() => (this.toaster = this.injector.get(ToastrService)));
  }

  handleError(error): void {
    if (error.promise && error.rejection) {
      // Promise rejection wrapped by zone.js
      error = error.rejection;
    }

    GlobalErrorHandler.logError(error, this.rollbar, true);

    if (error instanceof HttpErrorResponse) {
      //unauthorized calls because of expirations or any other reasons? Log off
      if (error.status === 401 && this.authenticationService) {
        this.authenticationService.logout(LogoutReason.Unauthorized);
      }

      if (
        error.status === 500 &&
        this.authenticationService?.isUserLoggedIn &&
        error.url?.toLowerCase().indexOf('keepsessionalive') < 0
      ) {
        const homeService = this.injector.get(HomeService);
        if (homeService) {
          homeService.keepSessionAlive().subscribe(
            (result) => {
              if (result.Terminate) {
                this.authenticationService.logout(LogoutReason.SessionExpired);
              } else {
                this.showErrorToast(error);
              }
            },
            (e) => {
              GlobalErrorHandler.logError(e, this.rollbar, true);
              this.showErrorToast(error);
            }
          );
        }
      } else {
        this.showErrorToast(error);
      }
    }
  }

  private showErrorToast(error: HttpErrorResponse) {
    this.toaster.clear();
    if ((error as any).error?.Error) {
      this.toaster
        .error(
          `${(error as any).error?.Error} ${
            error.url
          }<br/><br/><br/><center>Click to copy details to clipboard</center>`,
          'Server Error',
          {
            enableHtml: true,
            disableTimeOut: true,
          }
        )
        .onTap.subscribe(() => this.clipboard.copy(JSON.stringify(error)));
    } else {
      this.toaster
        .error(
          `${error.statusText} ${error.url}<br/><center>Click to copy details to clipboard<center/>`,
          'Server Error',
          {
            enableHtml: true,
            disableTimeOut: true,
          }
        )
        .onTap.subscribe(() => this.clipboard.copy(JSON.stringify(error)));
    }
  }

  public static logError(error, rollbar: Rollbar, throwError: boolean): void {
    // Exception in formly we cannot fix right now. We are swallowing it
    if (
      error?.message?.indexOf('Cannot set property model') >= 0 ||
      error?.message?.indexOf('setting getter-only property "model"') >= 0 ||
      error?.message?.indexOf('Attempted to assign to readonly property.') >= 0
    ) {
      return;
    }

    // Right now for production it is off. We need to see what kind of information will be collected.
    // No customers specific (ids in URLS are ok)
    // Ideally, we want telemetry from customer installs if possible
    if (!environment.production && location.hostname !== 'localhost' && rollbar && error) {
      rollbar.error(error);
    }

    if (error instanceof HttpErrorResponse) {
      console.error(`Midas API Exception : ${error.message}`);
      console.error(error);
    } else {
      if (error instanceof Error) {
        // We will output only our app frames, filtered by projects in file names
        // Not sure if it will be helpful or opposite, but easy to remove
        StackTrace.fromError(error).then((st) => {
          let outFrames = from(st)
            .where((f) => f.fileName?.indexOf('projects') > 0)
            .toArray();
          if (outFrames?.length > 0) {
            console.table(outFrames);
          }
        });
      } else {
        console.error(`Unknown error`);
      }

      console.error(error);

      if (throwError) {
        throw error;
      }
    }
  }

  public static ErrorPage = '/CriticalError';
}
