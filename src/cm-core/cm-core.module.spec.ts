import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { FormGroupDirective } from '@angular/forms';
import { FormlyConfig } from '@ngx-formly/core';
import { CmCoreModule } from './cm-core.module';
import { Utilities } from './classes/utilities';
import { TokenInterceptorService } from 'src/cm-services/public-api';
import { LoaderInterceptor } from 'src/cm-services/core/loader-interceptor.service';

describe('CmCoreModule', () => {
  let coreModule: CmCoreModule;

  beforeEach(() => {
    coreModule = new CmCoreModule();
  });

  it('should create an instance', () => {
    expect(coreModule).toBeTruthy();
  });

  it('should be an instance of CmCoreModule', () => {
    expect(coreModule instanceof CmCoreModule).toBeTrue();
  });

  describe('module configuration via TestBed', () => {
    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [CmCoreModule],
      }).compileComponents();
    });

    it('should provide FormGroupDirective', () => {
      const formGroupDirective = TestBed.inject(FormGroupDirective);
      expect(formGroupDirective).toBeTruthy();
    });

    it('should provide Utilities', () => {
      const utilities = TestBed.inject(Utilities);
      expect(utilities).toBeTruthy();
    });

    it('should register TokenInterceptorService as HTTP_INTERCEPTORS', () => {
      const interceptors = TestBed.inject(HTTP_INTERCEPTORS);
      const hasTokenInterceptor = interceptors.some(
        (interceptor) => interceptor instanceof TokenInterceptorService
      );
      expect(hasTokenInterceptor).toBeTrue();
    });

    it('should register LoaderInterceptor as HTTP_INTERCEPTORS', () => {
      const interceptors = TestBed.inject(HTTP_INTERCEPTORS);
      const hasLoaderInterceptor = interceptors.some(
        (interceptor) => interceptor instanceof LoaderInterceptor
      );
      expect(hasLoaderInterceptor).toBeTrue();
    });

    it('should have multiple HTTP_INTERCEPTORS registered', () => {
      const interceptors = TestBed.inject(HTTP_INTERCEPTORS);
      expect(interceptors.length).toBeGreaterThanOrEqual(2);
    });

    // AB#1804925: the dedicated `yearTooHigh` Formly validation message was removed (that error key
    // is never produced anymore), leaving `dateSyntax` as the only registered date-format message.
    it('should register the dateSyntax Formly validation message', () => {
      const formlyConfig = TestBed.inject(FormlyConfig);
      expect(formlyConfig.getValidatorMessage('dateSyntax')).toBe('Invalid date');
    });

    it('should no longer register a yearTooHigh Formly validation message', () => {
      const formlyConfig = TestBed.inject(FormlyConfig);
      expect(formlyConfig.getValidatorMessage('yearTooHigh')).toBeUndefined();
    });
  });
});
