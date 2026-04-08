import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { CriticalErrorComponent } from './criticalerror.component';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { GlobalErrorHandler } from 'src/cm-core/classes/errorhandler';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

describe('CriticalErrorComponent', () => {
  let component: CriticalErrorComponent;
  let fixture: ComponentFixture<CriticalErrorComponent>;

  const mockOpenItemsService = {
    selectItem: jasmine.createSpy('selectItem'),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
    getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
  };

  const mockPatientService = {
    clearPatient: jasmine.createSpy('clearPatient'),
    clearNonPatient: jasmine.createSpy('clearNonPatient'),
  };

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
    getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue(null),
  };

  const mockAuthService = {
    isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(true),
  };

  const mockSanitizer = {
    sanitize: jasmine.createSpy('sanitize').and.callFake((_ctx: SecurityContext, val: string) => val),
  };

  let mockQueryParamMap: any;

  function configureTestBed(extras: any = null) {
    mockRouter.getCurrentNavigation.and.returnValue(
      extras ? { extras } : null
    );

    mockQueryParamMap = {
      get: jasmine.createSpy('get').and.returnValue(null),
    };

    TestBed.configureTestingModule({
      declarations: [CriticalErrorComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: mockQueryParamMap } } },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: Router, useValue: mockRouter },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: DomSanitizer, useValue: mockSanitizer },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }

  function createComponent() {
    fixture = TestBed.createComponent(CriticalErrorComponent);
    component = fixture.componentInstance;
  }

  beforeEach(() => {
    // Reset all spies
    mockOpenItemsService.selectItem.calls.reset();
    mockOpenItemsService.getItemProp.calls.reset();
    mockOpenItemsService.getPreviousAvailablePill.calls.reset();
    mockPatientService.clearPatient.calls.reset();
    mockPatientService.clearNonPatient.calls.reset();
    mockRouter.navigate.calls.reset();
    mockRouter.getCurrentNavigation.calls.reset();
    mockAuthService.isAuthenticated.calls.reset();
    mockSanitizer.sanitize.calls.reset();
  });

  describe('INITIAL STATE', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.and.returnValue(true);
      configureTestBed();
      createComponent();
    });

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have default title as empty string', () => {
      expect(component.title).toBe('');
    });

    it('should have default message as a space', () => {
      expect(component.message).toBe(' ');
    });

    it('should have detailedMessage as undefined', () => {
      expect(component.detailedMessage).toBeUndefined();
    });
  });

  describe('constructor', () => {
    it('should log error when extras.state.error is present', () => {
      spyOn(GlobalErrorHandler, 'logError');
      const errorObj = { message: 'test error' };
      configureTestBed({ state: { error: JSON.stringify(errorObj) } });
      createComponent();

      expect(GlobalErrorHandler.logError).toHaveBeenCalledWith(errorObj, false);
    });

    it('should not log error when extras is null', () => {
      spyOn(GlobalErrorHandler, 'logError');
      configureTestBed(null);
      createComponent();

      expect(GlobalErrorHandler.logError).not.toHaveBeenCalled();
    });

    it('should not log error when extras.state has no error', () => {
      spyOn(GlobalErrorHandler, 'logError');
      configureTestBed({ state: {} });
      createComponent();

      expect(GlobalErrorHandler.logError).not.toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    describe('when user is not authenticated', () => {
      it('should call close and navigate away', () => {
        mockAuthService.isAuthenticated.and.returnValue(false);
        configureTestBed();
        createComponent();

        component.ngOnInit();

        expect(mockRouter.navigate).toHaveBeenCalled();
      });
    });

    describe('when user is authenticated', () => {
      beforeEach(() => {
        mockAuthService.isAuthenticated.and.returnValue(true);
      });

      it('should deselect all items and set default title', () => {
        configureTestBed();
        createComponent();

        component.ngOnInit();

        expect(mockOpenItemsService.selectItem).toHaveBeenCalledWith(0);
        expect(component.title).toBe('Something Went Wrong');
      });

      it('should set access denied when errorType is access via state', () => {
        configureTestBed({ state: { errorType: 'access' } });
        createComponent();

        component.ngOnInit();

        expect(component.title).toBe('Access Denied');
        expect(component.message).toBe('You do not have access to this item.');
      });

      it('should set access denied when access query param is present', () => {
        configureTestBed();
        mockQueryParamMap.get.and.callFake((key: string) => key === 'access' ? 'true' : null);
        createComponent();

        component.ngOnInit();

        expect(component.title).toBe('Access Denied');
        expect(component.message).toBe('You do not have access to this item.');
      });

      it('should set load error message when errorType is load', () => {
        configureTestBed({ state: { errorType: 'load' } });
        createComponent();

        component.ngOnInit();

        expect(component.title).toBe('Something Went Wrong');
        expect(component.message).toBe('An error occurred and the item cannot be opened.');
      });

      it('should set default unknown error message when errorType is unrecognized', () => {
        configureTestBed({ state: { errorType: 'unknown' } });
        createComponent();

        component.ngOnInit();

        expect(component.message).toBe('An unknown error occurred. Cannot continue.');
      });

      it('should set default unknown error message when errorType is undefined', () => {
        configureTestBed();
        createComponent();

        component.ngOnInit();

        expect(component.message).toBe('An unknown error occurred. Cannot continue.');
      });

      it('should set detailedMessage from error.error.Error when present', () => {
        const errorObj = { error: { Error: 'Detailed error info' }, message: 'fallback' };
        configureTestBed({ state: { error: JSON.stringify(errorObj) } });
        createComponent();

        component.ngOnInit();

        expect(component.detailedMessage).toBe('Detailed error info');
      });

      it('should set detailedMessage from error.message when error.error.Error is null', () => {
        const errorObj = { error: {}, message: 'Fallback message' };
        configureTestBed({ state: { error: JSON.stringify(errorObj) } });
        createComponent();

        component.ngOnInit();

        expect(component.detailedMessage).toBe('Fallback message');
      });

      it('should call clearPatient and clearNonPatient', () => {
        configureTestBed();
        createComponent();

        component.ngOnInit();

        expect(mockPatientService.clearPatient).toHaveBeenCalled();
        expect(mockPatientService.clearNonPatient).toHaveBeenCalled();
      });
    });
  });

  describe('getIcon', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.and.returnValue(true);
    });

    it('should return error icon name after ngOnInit with default errorType', () => {
      configureTestBed();
      createComponent();
      component.ngOnInit();

      const iconName = component.getIcon();

      expect(iconName).toBe(MessageComponent.getIconName(MessageIcon.error));
    });

    it('should return warning icon name when errorType is access', () => {
      configureTestBed({ state: { errorType: 'access' } });
      createComponent();
      component.ngOnInit();

      const iconName = component.getIcon();

      expect(iconName).toBe(MessageComponent.getIconName(MessageIcon.warning));
    });
  });

  describe('close', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.and.returnValue(true);
      configureTestBed();
      createComponent();
    });

    it('should navigate to the previous available pill route', () => {
      mockOpenItemsService.getPreviousAvailablePill.and.returnValue(2);
      mockOpenItemsService.getItemProp.and.returnValue('/dashboard');

      component.close();

      expect(mockOpenItemsService.getPreviousAvailablePill).toHaveBeenCalledWith(-1);
      expect(mockOpenItemsService.getItemProp).toHaveBeenCalledWith(2, 'route');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/dashboard']);
    });
  });

  describe('sanitizeHTML', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.and.returnValue(true);
      mockSanitizer.sanitize.and.callFake((_ctx: SecurityContext, val: string) => val);
      configureTestBed();
      createComponent();
    });

    it('should sanitize the provided HTML string', () => {
      const result = component.sanitizeHTML('<b>test</b>');

      expect(mockSanitizer.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, '<b>test</b>');
      expect(result).toBe('<b>test</b>');
    });

    it('should handle null input', () => {
      mockSanitizer.sanitize.and.returnValue(null);

      const result = component.sanitizeHTML(null);

      expect(mockSanitizer.sanitize).toHaveBeenCalledWith(SecurityContext.HTML, null);
      expect(result).toBeNull();
    });
  });
});
