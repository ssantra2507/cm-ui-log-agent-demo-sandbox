import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { UIUXEnvironmentConfiguration } from 'projects/cm-midas-api';
import { environment } from 'src/cm-app/environments/environment';
import { SessionStorageService } from './session-storage.service';

/** Pulling configuration from .Net Middle Tier and including additional fields for UIUX */
export interface UIUXEnvironmentConfigurationExtended extends UIUXEnvironmentConfiguration {
  ApiToken?: string;
  ApiUrl?: string;
  AppVersion?: string;
  Production?: boolean;
  LockingApiToken?: string;
}

/** Injectable declarator */
@Injectable({
  providedIn: 'root',
}) /** EnvironmentService Class. Used to generate environment variables for use in the application. */
export class EnvironmentService {
  /** API Url */
  private apiUrl = '';
  private appVersion = require('../../../package.json').version;

  /** Environment Configuration Private Variable */
  private backEndConfiguration: UIUXEnvironmentConfigurationExtended = {
    ApiToken: '',
    ApiUrl: '',
    AppVersion: '',
    Production: false,
    DBServerName: '',
    DBServerNameSpace: '',
    SpellCheckVersion: '',
    DictLookupMaxToReturn: 0,
    DictLookupDefaultPageSize: 0,
    UserAuthApi: '',
  };

  constructor(private http: HttpClient, private sessionStorage: SessionStorageService) {
    const browserWindow = window;
    const distEnvSettings = '_distEnv';
    this.apiUrl = browserWindow[distEnvSettings]?.apiUrl;
  }

  /** Getter for Environment Configuration */
  public get Config(): UIUXEnvironmentConfigurationExtended {
    return this.backEndConfiguration;
  }

  /** Getter for Environment Configuration URL */
  public get ConfigURL(): string {
    return `${this.apiUrl}/api/Core/getEnv/`;
  }

  /** Getter for Doc viewer URL */
  public get DocViewerURL(): string {
    return `${this.apiUrl}/docviewer`;
  }

  /** Getter for notification */
  public get HubURL(): string {
    return `${this.apiUrl}/notification`;
  }

  /**Getter for purgeLock URL */
  public get PurgeLockURL(): string {
    return `${this.apiUrl}/api/Core/PurgeLock`;
  }

  /** buildEnvironmentConfiguration gets environment configuration from database server using runtime configuration in distribution.js.
   *  Called by app.module.ts using APP_INITIALIZER Dependency Injection token to run before the application runs.
   * @returns Promise
   * Note: This function called only one time during application initialize and
   * make sure clear old session value (client side) before application start, so it will take
   * latest session value
   */
  buildEnvironmentConfiguration() {
    return new Promise<void>((resolve) => {
      if (this.sessionStorage.getItemAsValue<UIUXEnvironmentConfigurationExtended>('EnvConfig')) {
        this.backEndConfiguration =
          this.sessionStorage.getItemAsValue<UIUXEnvironmentConfigurationExtended>('EnvConfig');
        resolve();
      } else {
        this.http
          .get(this.ConfigURL)
          .toPromise()
          .then((config: UIUXEnvironmentConfiguration) => {
            this.backEndConfiguration = {
              ...config,
              ApiToken: '',
              ApiUrl: this.apiUrl,
              AppVersion: this.appVersion,
              Production: environment.production,
            };
            this.sessionStorage.setItem<UIUXEnvironmentConfigurationExtended>('EnvConfig', this.backEndConfiguration);
            resolve();
          })
          .catch((err) => {
            alert(
              `Error while connecting to ${this.ConfigURL} for configuration parameters. Try to open this url in different tab to see if you need to add certificate exception to your browser. Contact administrator to make sure distribution file is properly configured if the problem is not related to self-signed certificate validation.`
            );
            return Promise.reject(err || 'Server error');
          });
      }
    });
  }

  /** Setter for API Token */
  public set ApiToken(token: string) {
    this.backEndConfiguration.ApiToken = token;
    if (token) {
      this.backEndConfiguration.LockingApiToken = token;
    }
    this.sessionStorage.setItem<UIUXEnvironmentConfigurationExtended>('EnvConfig', this.backEndConfiguration);
  }
}
