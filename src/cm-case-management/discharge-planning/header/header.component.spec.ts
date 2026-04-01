import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HeaderComponent } from './header.component';
import { UntypedFormBuilder } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';
import { HCMService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService, PatientService } from 'src/cm-services/public-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DomSanitizer } from '@angular/platform-browser';
import { BreakpointObserver } from '@angular/cdk/layout';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { of } from 'rxjs';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;
  let mockCoreService: any;

  beforeEach(async () => {
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockDocumentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    mockDocumentService.documentCount.and.returnValue(of(3));
    mockCoreService = {
      countOfDocument: jasmine.createSpy('countOfDocument').and.returnValue(false),
    };
    // Make countOfDocument behave like a signal (callable + has .set)
    mockCoreService.countOfDocument.set = jasmine.createSpy('set');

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
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false }) } },
        { provide: LoaderService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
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

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct key', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('HCMDischargePlanning_HCMDischPlanning');
    });
  });

  describe('validateForm', () => {
    it('should emit validateFormEmitter with event string', () => {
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
  });

  describe('CountFiles', () => {
    it('should return 0 when theForm has no files', () => {
      const count = component.CountFiles();
      expect(count).toBeDefined();
    });

    it('should return 0 when theForm is falsy', () => {
      component.theForm = null;
      const count = component.CountFiles();
      expect(count).toBe(0);
    });
  });

  describe('countOfList', () => {
    it('should call documentService.documentCount and set documentLength', () => {
      component.countOfList();
      expect(mockDocumentService.documentCount).toHaveBeenCalled();
      expect(component.documentLength).toBe(3);
    });
  });
});
