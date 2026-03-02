import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentlistUtilityComponent } from './documentlist-utility.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { PatientService } from 'projects/cm-midas-api/api/patient.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { of, Subject } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { HelpService, MidasFunctions } from 'projects/cm-midas-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FavoritesService } from 'src/cm-services/app/favorites.service';
import { HomeService } from 'src/cm-services/app/home.service';

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
};
const mockUIControlService = { setTemplateParams: jasmine.createSpy('setTemplateParams') };
const mockCoreService = jasmine.createSpyObj('CoreService', ['init', 'getSiteParameter', 'getInvalidControlNames']);
mockCoreService.getSiteParameter.and.returnValue(of({}));
mockCoreService.getInvalidControlNames.and.returnValue([]);
const mockDocumentService = {};
const mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
const mockPatientService = { clearPatient: jasmine.createSpy('clearPatient') };
const mockCommonPropertiesService = { siteParameters$: of({}) };
const mockToastrService = { success: jasmine.createSpy('success'), error: jasmine.createSpy('error') };
const mockHelpService = { openHelp: jasmine.createSpy('openHelp') };
const mockToastNotificationService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
const mockCMValidators = {
  dictionaryRequiredValidator: jasmine.createSpy('dictionaryRequiredValidator').and.returnValue(() => null),
  dateSyntaxValidator: jasmine.createSpy('dateSyntaxValidator').and.returnValue(() => null),
  notAfterOtherDateValidator: jasmine.createSpy('notAfterOtherDateValidator').and.returnValue(() => null),
  notBeforeOtherDateValidator: jasmine.createSpy('notBeforeOtherDateValidator').and.returnValue(() => null),
};
const mockDictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
const mockFavoritesService = jasmine.createSpyObj('FavoritesService', ['getFavorites']);
const mockHomeService = jasmine.createSpyObj('HomeService', ['getHomeData']);

describe('DocumentlistUtilityComponent', () => {
  let component: DocumentlistUtilityComponent;
  let fixture: ComponentFixture<DocumentlistUtilityComponent>;
  let routerEvents$: Subject<any>;
  beforeEach(async () => {
    routerEvents$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [DocumentlistUtilityComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
        { provide: CoreService, useValue: mockCoreService },
        {
          provide: Router,
          useValue: {
            events: routerEvents$.asObservable(),
            navigate: jasmine.createSpy(),
          },
        },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: ActivatedRoute, useValue: {} },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CMValidators, useValue: mockCMValidators },
        { provide: ToastNotificationService, useValue: mockToastNotificationService },
        { provide: DictionaryService, useValue: mockDictionaryService },
        { provide: FavoritesService, useValue: mockFavoritesService },
        { provide: HomeService, useValue: mockHomeService },
      ],
      teardown: { destroyAfterEach: false },
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    fixture = TestBed.createComponent(DocumentlistUtilityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    spyOn(component, 'initializePageTracking');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call all services and initialize tracking on ngOnInit', () => {
    component.ngOnInit();
    component.functionCode = 'TEST_FUNC' as MidasFunctions;

    expect(mockAuthService.getUser).toHaveBeenCalled();
    expect(component.functionCode).toBe('TEST_FUNC' as MidasFunctions);
    expect(component['midasUser']).toEqual(jasmine.objectContaining({ SessionID: '123' }));
    expect(component.initializePageTracking).toHaveBeenCalled();
  });
  it('should call purgeSelf and navigate to the return route', () => {
    const mockRouter = TestBed.inject(Router);
    spyOn(component, 'purgeSelf');
    spyOn(component, 'getReturnRoute').and.returnValue('/home');

    component.closeForm();

    expect(component.purgeSelf).toHaveBeenCalled();
    expect(component.getReturnRoute).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
  });

  describe('saveForm', () => {
    const setFormValidity = (isValid: boolean) => {
      spyOnProperty(component.theForm, 'valid', 'get').and.returnValue(isValid);
    };

    const mockInvalidControlNames = (returnValue: string[]) => {
      return spyOn(component['coreService'], 'getInvalidControlNames').and.returnValue(returnValue);
    };

    beforeEach(() => {
      mockToastNotificationService.ErrorToast.calls.reset();
      mockToastNotificationService.genericToast.calls.reset();
      component.child = undefined;
    });

    it('should not show any error messages when form is valid', () => {
      setFormValidity(true);

      component.saveForm();

      expect(mockToastNotificationService.ErrorToast).not.toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).not.toHaveBeenCalled();
    });

    it('should call ErrorToast when form is invalid and no invalid controls found', () => {
      setFormValidity(false);
      const spy = mockInvalidControlNames([]);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.ErrorToast).toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).not.toHaveBeenCalled();
    });

    it('should call genericToast with "A problem was found" when form is invalid with exactly 1 invalid control', () => {
      setFormValidity(false);
      const spy = mockInvalidControlNames(['patientName']);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.ErrorToast).not.toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'A problem was found',
        'error'
      );
    });

    it('should call genericToast with "Multiple problems found" when form is invalid with multiple invalid controls', () => {
      setFormValidity(false);
      const spy = mockInvalidControlNames(['patientName', 'generatedFrom']);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.ErrorToast).not.toHaveBeenCalled();
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Multiple problems found',
        'error'
      );
    });

    it('should include child form invalid controls in the count when child exists', () => {
      setFormValidity(false);
      const mockChildForm = jasmine.createSpyObj('FormGroup', ['valid']);
      component.child = { theForm: mockChildForm } as any;

      let callCount = 0;
      const spy = spyOn(component['coreService'], 'getInvalidControlNames').and.callFake(() => {
        return callCount++ === 0 ? ['childControl1', 'childControl2'] : ['parentControl1'];
      });

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(mockChildForm);
      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Multiple problems found',
        'error'
      );
    });

    it('should handle when child exists but has no theForm property', () => {
      setFormValidity(false);
      component.child = {} as any;
      const spy = mockInvalidControlNames(['control1', 'control2']);

      component.saveForm();

      expect(spy).toHaveBeenCalledWith(component.theForm);
      expect(mockToastNotificationService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Multiple problems found',
        'error'
      );
    });
  });
});
