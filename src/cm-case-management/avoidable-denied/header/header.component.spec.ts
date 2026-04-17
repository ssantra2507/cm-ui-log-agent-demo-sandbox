import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HeaderComponent } from './header.component';
import { UntypedFormBuilder } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';
import { DocumentViewerService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let mockHelpService: jasmine.SpyObj<HelpService>;

  beforeEach(async () => {
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        UntypedFormBuilder,
        BsModalService,
        { provide: BsModalRef, useValue: {} },
        { provide: HelpService, useValue: mockHelpService },
        { provide: DocumentViewerService, useValue: {} },
        { provide: ToastNotificationService, useValue: {} },
        { provide: DictionaryService, useValue: {} },
        { provide: CommonPropertiesService, useValue: { getMidasUser: () => null } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have isInquiryMode as false', () => {
      expect(component.isInquiryMode).toBeFalse();
    });

    it('should have showReview as false', () => {
      expect(component['showReview']).toBeFalse();
    });

    it('should have theForm defined with Files control', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('Files')).toBeTruthy();
    });

    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });

    it('should have disableFields undefined by default', () => {
      expect(component.disableFields).toBeUndefined();
    });

    it('should have moduleInfo undefined by default', () => {
      expect(component.moduleInfo).toBeUndefined();
    });

    it('should have documentLength undefined by default', () => {
      expect(component.documentLength).toBeUndefined();
    });
  });

  describe('INPUTS', () => {
    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept disableFields input', () => {
      component.disableFields = true;
      expect(component.disableFields).toBeTrue();
    });

    it('should accept moduleInfo input', () => {
      const moduleInfo = { functionCode: 'URAD', EncounterOID: '1', EpisodeOID: '1', UserOID: 1, PageSize: 5, PatientOID: '1' };
      component.moduleInfo = moduleInfo;
      expect(component.moduleInfo).toEqual(moduleInfo);
    });

    it('should accept documentLength input', () => {
      component.documentLength = 5;
      expect(component.documentLength).toBe(5);
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct key', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('HCMAvoidableDeniedDays_HCMAvoidDenyDays');
    });
  });

  describe('emitSidebarChange', () => {
    it('should emit toggleSidebarEvent', () => {
      const emitSpy = spyOn(component.toggleSidebarEvent, 'emit');
      component.emitSidebarChange();
      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('validateForm', () => {
    it('should emit validateFormEvent with event string', () => {
      const emitSpy = spyOn(component.validateFormEvent, 'emit');
      component.validateForm('singleDocument');
      expect(emitSpy).toHaveBeenCalledWith('singleDocument');
    });

    it('should emit validateFormEvent with groupDocument', () => {
      const emitSpy = spyOn(component.validateFormEvent, 'emit');
      component.validateForm('groupDocument');
      expect(emitSpy).toHaveBeenCalledWith('groupDocument');
    });
  });

  describe('documentListToast', () => {
    it('should emit documentListToastEmitter', () => {
      const emitSpy = spyOn(component.documentListToastEmitter, 'emit');
      component.documentListToast();
      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
