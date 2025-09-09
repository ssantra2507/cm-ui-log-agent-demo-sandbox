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
import { DictionaryService } from 'src/cm-services/public-api';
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

  beforeEach(async () => {
    const documentViewerSpy = jasmine.createSpyObj('documentViewerService', ['getDocument']);
    const reporTrackSpy = jasmine.createSpyObj('ReporTrackService', ['apiReporTrackCompilePost']);
    const signalRSpy = jasmine.createSpyObj('SignalRNotificationService', ['joinGroup']);
    await TestBed.configureTestingModule({
      imports: [GenerateDocumentDictlookupComponent, HttpClientTestingModule, ToastrModule.forRoot({})],
      providers: [
        CoreService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        DictionaryService,
        AuthService,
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
    component.SelectedRow = { Name: 'TestDoc' } as any;
    component.isSingle = false;
    spyOn(window, 'open');
    spyOn(component, 'close');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call getdocument api and compile the document when document is returned', () => {
    const mockReport = {
      Report: {
        AssociatedViewName: 'abc',
        Comments: 'test',
        DataFont: 'Times Roman',
        DataFontSize: 20,
        DataFontStyle: 67,
        DataFontColor: 10,
        LabelFont: '8',
        LabelFontSize: 29,
        LabelFontStyle: 20,
        LabelFontColor: 20,
      },
    };
    const mockJobId = '12345';

    documentViewerService.getDocument.and.returnValue(of(mockReport as unknown as HttpEvent<ReporTrackDocument>));
    reporTrackService.apiReporTrackCompilePost.and.returnValue(of(mockJobId as unknown as HttpEvent<string>));

    component.onDocument('single');

    expect(documentViewerService.getDocument).toHaveBeenCalledWith({ Name: 'TestDoc', InquiryMode: false });
    expect(reporTrackService.apiReporTrackCompilePost).toHaveBeenCalledWith({
      FileName: 'TestDoc',
      Report: {
        Report: {
          AssociatedViewName: 'abc',
          Comments: 'test',
          DataFont: 'Times Roman',
          DataFontSize: 20,
          DataFontStyle: 67,
          DataFontColor: 10,
          LabelFont: '8',
          LabelFontSize: 29,
          LabelFontStyle: 20,
          LabelFontColor: 20,
        },
      },
    });
    expect(signalRNotificationService.joinGroup).toHaveBeenCalledWith('12345');
    expect(component.close).toHaveBeenCalled();
    expect(window.open).toHaveBeenCalledWith('#/document-viewer?name=TestDoc&id=12345&isSingle=false', '_blank');
  });

  it('should not call compile method if getdocument method returns null', () => {
    documentViewerService.getDocument.and.returnValue(of(null));

    component.onDocument('single');

    expect(reporTrackService.apiReporTrackCompilePost).not.toHaveBeenCalled();
    expect(signalRNotificationService.joinGroup).not.toHaveBeenCalled();
    expect(window.open).not.toHaveBeenCalled();
  });
});
