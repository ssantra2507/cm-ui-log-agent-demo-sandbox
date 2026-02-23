import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GenerateDocumentDictlookupComponent } from './generate-document-dictlookup.component';
import {
  AuthService,
  CoreService,
  DocumentViewerService,
  HelpService,
  HomeService,
  ReporTrackDocument,
  ReporTrackService,
} from 'projects/cm-midas-api';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { Injectable } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { of } from 'rxjs';
import { HttpEvent } from '@angular/common/http';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('GenerateComponentDictlookupComponent', () => {
  let component: GenerateDocumentDictlookupComponent;
  let fixture: ComponentFixture<GenerateDocumentDictlookupComponent>;
  let documentViewerService: jasmine.SpyObj<DocumentViewerService>;
  let reporTrackService: jasmine.SpyObj<ReporTrackService>;
  let signalRNotificationService: jasmine.SpyObj<SignalRNotificationService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;

  beforeEach(async () => {
    const documentViewerSpy = jasmine.createSpyObj('documentViewerService', ['getDocument']);
    const reporTrackSpy = jasmine.createSpyObj('ReporTrackService', ['apiReporTrackCompilePost']);
    const signalRSpy = jasmine.createSpyObj('SignalRNotificationService', ['joinGroup']);
    const authenticationServiceSpy = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    authenticationServiceSpy.getUser.and.returnValue({ OID: 123 });
    authenticationServiceSpy.getSessionId.and.returnValue('session123');
    
    await TestBed.configureTestingModule({
      imports: [GenerateDocumentDictlookupComponent, HttpClientTestingModule, ToastrModule.forRoot({})],
      providers: [
        CoreService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        DictionaryService,
        AuthService,
        { provide: AuthenticationService, useValue: authenticationServiceSpy },
        HomeService,
        HelpService,
        { provide: DocumentViewerService, useValue: documentViewerSpy },
        { provide: ReporTrackService, useValue: reporTrackSpy },
        { provide: SignalRNotificationService, useValue: signalRSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateDocumentDictlookupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    documentViewerService = TestBed.inject(DocumentViewerService) as jasmine.SpyObj<DocumentViewerService>;
    reporTrackService = TestBed.inject(ReporTrackService) as jasmine.SpyObj<ReporTrackService>;
    signalRNotificationService = TestBed.inject(
      SignalRNotificationService
    ) as jasmine.SpyObj<SignalRNotificationService>;
    authenticationService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
    component.SelectedRow = { Name: 'TestDoc' } as any;
    component.isSingle = false;
    component.functionCode = 'QAR';
    component.patientOID = '123';
    component.encounterOID = '455';
    component.episodeOID = '787';
    component.isInquiry = false;
    spyOn(window, 'open');
    spyOn(component, 'close');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should generate correct RDE URL with query parameters', () => {
    let window = {
      location : {
        href: 'http://localhost:4200/#/some-route'
      }
    }
    const result = (component as any).generateRDEURL('TestDocument');
    expect(result).toBe('#/document-viewer?name=TestDocument&functionCode=QAR&patientOID=123&encounterOID=455&userId=123&sessionID=session123&type=undefined&episodeOID=787');
  });
});
