import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HeaderComponent } from './header.component';
import { UntypedFormBuilder } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';
import { HCMService, DocumentViewerService, DocumentListService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService, PatientService } from 'src/cm-services/public-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DomSanitizer } from '@angular/platform-browser';
import { BreakpointObserver } from '@angular/cdk/layout';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { of } from 'rxjs';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;
  let mockBreakpointObserver: jasmine.SpyObj<BreakpointObserver>;
  let mockCoreService: any;

  beforeEach(async () => {
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockDocumentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    mockDocumentService.documentCount.and.returnValue(of(3));
    mockBreakpointObserver = jasmine.createSpyObj('BreakpointObserver', ['observe']);

    const countOfDocumentSignal = signal<boolean>(null);
    mockCoreService = {
      countOfDocument: countOfDocumentSignal,
    };

    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        UntypedFormBuilder,
        BsModalService,
        { provide: HelpService, useValue: mockHelpService },
        { provide: HCMService, useValue: {} },
        { provide: AuthenticationService, useValue: { getUser: () => ({ OID: 1 }) } },
        { provide: PatientService, useValue: { getPatient: () => ({}) } },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SidebarCommentsService, useValue: {} },
        { provide: CoreService, useValue: mockCoreService },
        { provide: ToastNotificationService, useValue: {} },
        { provide: DomSanitizer, useValue: { bypassSecurityTrustResourceUrl: () => '' } },
        { provide: BreakpointObserver, useValue: mockBreakpointObserver },
        { provide: LoaderService, useValue: {} },
        { provide: DocumentViewerService, useValue: {} },
        { provide: DocumentListService, useValue: {} },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
      .overrideComponent(HeaderComponent, {
        set: {
          imports: [CommonModule],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have showReview as false', () => {
      expect(component['showReview']).toBeFalse();
    });

    it('should have isInquiryMode as false', () => {
      expect(component.isInquiryMode).toBeFalse();
    });

    it('should have theForm defined with Files control', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('Files')).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    it('should set valueData with correct defaults and call countOfList', () => {
      component.patientOID = 42;
      component.encounterOID = 99;
      fixture.detectChanges();
      expect(component['valueData'].PatientOID).toBe(42);
      expect(component['valueData'].EncounterOID).toBe(99);
      expect(mockDocumentService.documentCount).toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct key', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('HCMDischargePlanning_HCMDischPlanning');
    });
  });

  describe('validateForm', () => {
    it('should emit validateFormEmitter with singledocument', () => {
      spyOn(component.validateFormEmitter, 'emit');
      component.validateForm('singledocument');
      expect(component.validateFormEmitter.emit).toHaveBeenCalledWith('singledocument');
    });

    it('should emit validateFormEmitter with groupDocument', () => {
      spyOn(component.validateFormEmitter, 'emit');
      component.validateForm('groupDocument');
      expect(component.validateFormEmitter.emit).toHaveBeenCalledWith('groupDocument');
    });
  });

  describe('emitSidebarChange', () => {
    it('should emit toggleSidebarEvent', () => {
      const emitSpy = spyOn(component.toggleSidebarEvent, 'emit');
      component.emitSidebarChange();
      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('documentListToast', () => {
    it('should emit toggleSidebarDocumentEvent with documentLength', () => {
      component.documentLength = 5;
      const emitSpy = spyOn(component.toggleSidebarDocumentEvent, 'emit');
      component.documentListToast();
      expect(emitSpy).toHaveBeenCalledWith(5);
    });

    it('should emit toggleSidebarDocumentEvent with 0 when documentLength is 0', () => {
      component.documentLength = 0;
      const emitSpy = spyOn(component.toggleSidebarDocumentEvent, 'emit');
      component.documentListToast();
      expect(emitSpy).toHaveBeenCalledWith(0);
    });
  });

  describe('CountFiles', () => {
    it('should return 0 when theForm is null', () => {
      component.theForm = null;
      const count = component.CountFiles();
      expect(count).toBe(0);
    });

    it('should return a count when theForm is defined', () => {
      expect(component.theForm).toBeDefined();
      const count = component.CountFiles();
      expect(count).toBeDefined();
    });
  });

  describe('onResize', () => {
    it('should set isPortrait to true when breakpoint matches', () => {
      mockBreakpointObserver.observe.and.returnValue(of({ matches: true, breakpoints: {} }));
      component.onResize();
      expect(component.isPortrait).toBeTrue();
      expect(mockBreakpointObserver.observe).toHaveBeenCalledWith(['(max-width: 1024px)']);
    });

    it('should set isPortrait to false when breakpoint does not match', () => {
      mockBreakpointObserver.observe.and.returnValue(of({ matches: false, breakpoints: {} }));
      component.onResize();
      expect(component.isPortrait).toBeFalse();
    });
  });

  describe('constructor effect', () => {
    it('should call countOfList when countOfDocument signal is truthy', () => {
      spyOn(component, 'countOfList');
      component.ngOnInit();
      mockCoreService.countOfDocument.set(true);
      TestBed.flushEffects();
      expect(component.countOfList).toHaveBeenCalledWith(component['valueData']);
    });
  });

  describe('countOfList', () => {
    it('should call documentService.documentCount and set documentLength', () => {
      component.countOfList();
      expect(mockDocumentService.documentCount).toHaveBeenCalled();
      expect(component.documentLength).toBe(3);
    });

    it('should call documentService.documentCount with provided valueOfData', () => {
      const valueData = { ProviderOID: 0, OrgOID: 0, CommitteeOID: 0, FunctionCode: null, PatientOID: 1, EncounterOID: 2 };
      component.countOfList(valueData);
      expect(mockDocumentService.documentCount).toHaveBeenCalledWith(valueData);
    });

    it('should reset countOfDocument signal to false after receiving response', () => {
      spyOn(mockCoreService.countOfDocument, 'set');
      component.countOfList();
      expect(mockCoreService.countOfDocument.set).toHaveBeenCalledWith(false);
    });
  });
});
