import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { FooterRdeComponent } from './footer-rde.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { BehaviorSubject } from 'rxjs';

describe('FooterRdeComponent', () => {
  let component: FooterRdeComponent;
  let fixture: ComponentFixture<FooterRdeComponent>;

  const mockAuthService = {
    Config: {
      DBServerName: 'TestServer',
      DBServerNameSpace: 'TestNamespace',
      AppVersion: '11.3.0',
    },
    isAppModeFOCUSRDE: jasmine.createSpy('isAppModeFOCUSRDE').and.returnValue(false),
    isAppModeRDE: jasmine.createSpy('isAppModeRDE').and.returnValue(false),
    logout: jasmine.createSpy('logout'),
  };

  const mockRdeService = {
    launchForm: new EventEmitter(),
    closeForm: new EventEmitter(),
    saveForm: new EventEmitter(),
    toggleFormComplete: new EventEmitter(),
    submitForm: new EventEmitter(),
    cancelForm: new EventEmitter(),
    isReady: new BehaviorSubject<boolean>(true),
    formEntry: false,
    selectedPatient: null,
    timeoutExpired: false,
    hideFormCompleteToggle: false,
    displayCloseFormModal: true,
    formPreviewMode: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FooterRdeComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: RdeService, useValue: mockRdeService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterRdeComponent);
    component = fixture.componentInstance;

    // Reset emitters
    mockRdeService.launchForm = new EventEmitter();
    mockRdeService.closeForm = new EventEmitter();
    mockRdeService.saveForm = new EventEmitter();
    mockRdeService.toggleFormComplete = new EventEmitter();
    mockRdeService.submitForm = new EventEmitter();
    mockRdeService.cancelForm = new EventEmitter();
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should set server from Config.DBServerName', () => {
      expect(component.server).toBe('TestServer');
    });

    it('should set namespace from Config.DBServerNameSpace', () => {
      expect(component.namespace).toBe('TestNamespace');
    });

    it('should set version from Config.AppVersion', () => {
      expect(component.version).toBe('11.3.0');
    });

    it('should initialize symplFooterlinks with contact link', () => {
      expect(component.symplFooterlinks).toEqual([
        { key: 'contact', text: 'Contact Us' },
      ]);
    });
  });

  describe('launchForm', () => {
    it('should emit rdeService.launchForm event', () => {
      spyOn(mockRdeService.launchForm, 'emit');
      component.launchForm();
      expect(mockRdeService.launchForm.emit).toHaveBeenCalled();
    });
  });

  describe('closeForm', () => {
    it('should emit rdeService.closeForm event', () => {
      spyOn(mockRdeService.closeForm, 'emit');
      component.closeForm();
      expect(mockRdeService.closeForm.emit).toHaveBeenCalled();
    });
  });

  describe('saveForm', () => {
    it('should emit rdeService.saveForm event', () => {
      spyOn(mockRdeService.saveForm, 'emit');
      component.saveForm();
      expect(mockRdeService.saveForm.emit).toHaveBeenCalled();
    });
  });

  describe('toggleFormComplete', () => {
    it('should emit rdeService.toggleFormComplete event', () => {
      spyOn(mockRdeService.toggleFormComplete, 'emit');
      component.toggleFormComplete();
      expect(mockRdeService.toggleFormComplete.emit).toHaveBeenCalled();
    });
  });

  describe('submitForm', () => {
    it('should emit rdeService.submitForm event', () => {
      spyOn(mockRdeService.submitForm, 'emit');
      component.submitForm();
      expect(mockRdeService.submitForm.emit).toHaveBeenCalled();
    });
  });

  describe('cancelForm', () => {
    it('should emit rdeService.cancelForm event', () => {
      spyOn(mockRdeService.cancelForm, 'emit');
      component.cancelForm();
      expect(mockRdeService.cancelForm.emit).toHaveBeenCalled();
    });
  });

  describe('footerLinkClicked', () => {
    let windowOpenSpy: jasmine.Spy;

    beforeEach(() => {
      windowOpenSpy = spyOn(window, 'open');
    });

    it('should open customer-support URL when detail is contact', () => {
      component.footerLinkClicked({ detail: 'contact' });
      expect(windowOpenSpy).toHaveBeenCalledWith('http://www.symplr.com/customer-support', '_blank');
    });

    it('should open base URL when detail is not contact', () => {
      component.footerLinkClicked({ detail: 'other' });
      expect(windowOpenSpy).toHaveBeenCalledWith('http://www.symplr.com', '_blank');
    });

    it('should open base URL when detail is undefined', () => {
      component.footerLinkClicked({});
      expect(windowOpenSpy).toHaveBeenCalledWith('http://www.symplr.com', '_blank');
    });
  });
});
