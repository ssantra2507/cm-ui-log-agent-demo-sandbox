import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  FieldHelp,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { of, throwError } from 'rxjs';
import { HelpService } from './help.service';

describe('HelpService', () => {
  let service: HelpService;
  let http: HttpClient;
  let sanitizer: DomSanitizer;
  let apiHelpService: ApiHelpService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-right',
        }),
      ],
      providers: [
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
      ],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(HelpService);
    http = TestBed.inject(HttpClient);
    sanitizer = TestBed.inject(DomSanitizer);
    apiHelpService = TestBed.inject(ApiHelpService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getFieldHelp', () => {
    it('should return the context and topic', () => {
      //Arrange

      const getFieldHelpSpy = spyOn(apiHelpService, 'getFieldHelp').and.callThrough();
      //Act
      service.getFieldHelp('Patient Explorer', 'PatExplorer', 'CareMgmt');

      //Assert
      expect(getFieldHelpSpy).toHaveBeenCalled();
    });
  });

  describe('navigatetoHelpDoc', () => {
    it('should navigate to default URL', () => {
      //Arrange
      const getSpyonWindow = spyOn(window, 'open').and.callThrough();
      const sanitizeSpy = spyOn(sanitizer, 'sanitize').and.callThrough();
      //Act
      service.navigatetoHelpDoc('');

      //Assert
      expect(getSpyonWindow).toHaveBeenCalled();
      expect(sanitizeSpy).toHaveBeenCalled();
    });
    it('should navigate to the context and topic based URL', () => {
      //Arrange
      const getSpyonWindow = spyOn(window, 'open').and.callThrough();
      const sanitizeSpy = spyOn(sanitizer, 'sanitize').and.callThrough();

      const contextName = '';
      //Act
      service.navigatetoHelpDoc(contextName);

      //Assert
      expect(getSpyonWindow).toHaveBeenCalled();
      expect(sanitizeSpy).toHaveBeenCalled();
    });
  });
});
