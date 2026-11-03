import { ComponentFixture, TestBed, fakeAsync, tick, waitForAsync } from '@angular/core/testing';
import { DischargeComponent } from './discharge.component';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ModalModule } from 'ngx-bootstrap/modal';
import { DatePipe, Location } from '@angular/common';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import {
  EncounterService,
  OpenitemsService,
  PatientService,
  AuthenticationService,
  DictionaryService,
  LockingService,
  AccessLogService,
} from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService
} from 'projects/cm-midas-api';
import { ActivatedRoute, NavigationStart, Router } from '@angular/router';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { EncounterModel } from '../classes/encounter-model';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DischargeTabs } from 'src/cm-model/discharge';

describe('DischargeComponent', () => {
  let component: DischargeComponent;
  let fixture: ComponentFixture<DischargeComponent>;
  const fb: UntypedFormBuilder = new UntypedFormBuilder();

  // Subjects for async mocks
  const routerEventsSubject = new Subject<any>();
  const pillCloseSubject = new Subject<any>();
  const documentSidebarSubject = new BehaviorSubject<boolean>(false);
  const loaderIsLoading = new BehaviorSubject<boolean>(false);

  // Service spies
  let encounterServiceSpy: jasmine.SpyObj<EncounterService>;
  let patientServiceSpy: jasmine.SpyObj<PatientService>;
  let dictionaryServiceSpy: jasmine.SpyObj<DictionaryService>;
  let openItemsServiceSpy: any;
  let spinnerSpy: jasmine.SpyObj<NgxSpinnerService>;
  let helpServiceSpy: jasmine.SpyObj<HelpService>;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let documentServiceSpy: jasmine.SpyObj<DocumentService>;
  let sidebarCommentsServiceSpy: jasmine.SpyObj<SidebarCommentsService>;
  let locationSpy: jasmine.SpyObj<Location>;
  let accessLogServiceSpy: jasmine.SpyObj<AccessLogService>;
  let lockingServiceSpy: jasmine.SpyObj<LockingService>;
  let commonPropsServiceSpy: jasmine.SpyObj<CommonPropertiesService>;
  let authServiceSpy: any;
  let coreServiceMock: any;
  let rulesServiceSpy: any;
  let cdSpy: jasmine.SpyObj<ChangeDetectorRef>;

  beforeEach(waitForAsync(() => {
    encounterServiceSpy = jasmine.createSpyObj('EncounterService', [
      'isDischargeTypeOutpatient', 'getDischarge', 'setDischarge', 'getMDCValue',
    ]);
    patientServiceSpy = jasmine.createSpyObj('PatientService', [
      'getPatDemo', 'setPatient', 'clearPatient',
    ]);
    dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', [
      'getDictionaries', 'isDictionaryVersionOK',
    ]);
    openItemsServiceSpy = jasmine.createSpyObj('OpenitemsService', [
      'getItemList', 'registerItem', 'setItemRoute', 'removeItem',
      'getItemIndexByProp', 'initializeItemList', 'setItemIsDirty',
      'cameFromWorklist',
    ]);
    openItemsServiceSpy.pillCloseEvent = pillCloseSubject;
    openItemsServiceSpy.pendingCancelPillIndex = null;
    openItemsServiceSpy.getItemList.and.returnValue([]);
    openItemsServiceSpy.registerItem.and.returnValue(0);
    openItemsServiceSpy.getItemIndexByProp.and.returnValue(-1);

    spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    helpServiceSpy = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', [
      'successToast', 'ErrorToast', 'genericToast',
    ]);
    documentServiceSpy = jasmine.createSpyObj('DocumentService', [
      'documentCount', 'documentGenerateList',
    ]);
    dictionaryServiceSpy.isDictionaryVersionOK.and.returnValue(of(1));
    dictionaryServiceSpy.getDictionaries.and.returnValue(of([]));
    documentServiceSpy.documentCount.and.returnValue(of(0));

    sidebarCommentsServiceSpy = jasmine.createSpyObj('SidebarCommentsService', [
      'setDocumentSidebarStatus', 'setCommentSidebarStatus',
      'getDocumentSidebarStatus', 'setDocumentDetails',
    ]);
    sidebarCommentsServiceSpy.getDocumentSidebarStatus.and.returnValue(documentSidebarSubject.asObservable());

    locationSpy = jasmine.createSpyObj('Location', ['getState']);
    locationSpy.getState.and.returnValue({});

    accessLogServiceSpy = jasmine.createSpyObj('AccessLogService', ['addAccessLog', 'setAccessLogAction']);
    lockingServiceSpy = jasmine.createSpyObj('LockingService', ['lock', 'unlock']);
    cdSpy = jasmine.createSpyObj('ChangeDetectorRef', ['markForCheck', 'detectChanges']);

    commonPropsServiceSpy = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    commonPropsServiceSpy.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['isAuthorized', 'isUserLoggedIn']);
    authServiceSpy.cmFunctions = { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('DC') };
    authServiceSpy.isUserLoggedIn.and.returnValue(false);
    authServiceSpy.loggingOut = false;

    coreServiceMock = {
      setCommonCodes: jasmine.createSpy('setCommonCodes'),
      countOfDocument: signal(false),
      listOfDocument: signal(false),
    };

    rulesServiceSpy = jasmine.createSpyObj('RulesService', ['getInterQualValue']);
    rulesServiceSpy.getInterQualValue.and.returnValue(new Subject());

    TestBed.configureTestingModule({
      declarations: [DischargeComponent],
      imports: [
        ReactiveFormsModule,
        FormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        BsDatepickerModule.forRoot(),
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
      providers: [
        { provide: AuthenticationService, useValue: authServiceSpy },
        { provide: PatientService, useValue: patientServiceSpy },
        { provide: EncounterService, useValue: encounterServiceSpy },
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: LockingService, useValue: lockingServiceSpy },
        { provide: AccessLogService, useValue: accessLogServiceSpy },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerSpy },
        { provide: HelpService, useValue: helpServiceSpy },
        { provide: LoaderService, useValue: { isLoading: loaderIsLoading } },
        { provide: Location, useValue: locationSpy },
        { provide: CommonPropertiesService, useValue: commonPropsServiceSpy },
        { provide: UIControlComponentService, useValue: { clearUIControlList: () => {} } },
        { provide: RulesService, useValue: rulesServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        { provide: DocumentService, useValue: documentServiceSpy },
        { provide: SidebarCommentsService, useValue: sidebarCommentsServiceSpy },
        { provide: ChangeDetectorRef, useValue: cdSpy },
        { provide: ActivatedRoute, useValue: {
          snapshot: {
            paramMap: {
              get: (key: string) => {
                const map = { FunctionCode: 'DC', PatientOID: '1', EncounterOID: '2', EpisodeOID: '3', UserOID: '4' };
                return map[key] || null;
              },
            },
          },
        }},
        BsModalService,
        DatePipe,
        CMValidators,
        Utilities,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    // Spy on ngOnInit to prevent complex initialization
    spyOn(DischargeComponent.prototype, 'ngOnInit').and.callFake(() => {});

    fixture = TestBed.createComponent(DischargeComponent);
    component = fixture.componentInstance;

    // Set up proceduresFormArray and form manually (normally done in ngOnInit)
    const realFb = new UntypedFormBuilder();
    const customValidators = new CMValidators();
    component['proceduresFormArray'] = realFb.array([
      realFb.group({
        Procedure: [{ OID: 0, Code: '', Name: '' }, customValidators.conditionallyRequired()],
        ProcedureProvider: { OID: 0, Code: '', Name: '' },
        DateOfProcedure: ['', customValidators.dateSyntaxValidator()],
        Anesthesiologist: { OID: 0, Code: '', Name: '' },
        AnesthesiaType: { OID: 0, Code: '', Name: '' },
        AnesthesiaRisk: { OID: 0, Code: '', Name: '' },
        SurgicalClass: { OID: 0, Code: '', Name: '' },
        SourceOfProcedure: '',
        CPTModifierDetails: realFb.array([
          realFb.group({ CPTModifier: { OID: 0, Code: '', Name: '' } }),
        ]),
      }),
    ]);
    component.theForm = (component as any).getDefaultForm();
    component['encounterModel'] = new EncounterModel();
    component.encounterOID = 2;
    component['patientOID'] = 1;
    component['functionCode'] = 'DC' as any;
  });

  afterEach(() => {
    if (component.DRGSubscription) {
      component.DRGSubscription.unsubscribe();
      component.DRGSubscription = undefined;
    }
    if (component.DRGEndDateSubscription) {
      component.DRGEndDateSubscription.unsubscribe();
      component.DRGEndDateSubscription = undefined;
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have correct default values for all properties', () => {
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(component.documentLength).toBe(0);
      expect(component.sidebarEnabled).toBeFalse();
      expect(component.resettingForm).toBeFalse();
      expect(component.DRGValid).toBeTrue();
      expect(component.DRGCached).toBeNull();
      expect(component.DRGEndDateValid).toBeTrue();
      expect(component.DRGEndDateCached).toBeNull();
      expect(component.outpatientCheck).toBeFalse();
      expect(component.isProcedureDependentGridExpanded).toBeTrue();
      expect(component.documentGenerateSelected).toBeNull();
      expect(component.lastDocumentStatus).toBeFalse();
      expect(component.isInvalidDocSidebar).toBeFalse();
      expect(component.saveAndClose).toBeUndefined();
    });

    it('should have gridData with 3 entries', () => {
      expect(component.gridData.length).toBe(3);
      expect(component.gridData[0]).toEqual({ tab: 'ProceduresTab', grid: 'Procedures' });
      expect(component.gridData[1]).toEqual({ tab: 'GeneralTab', grid: 'Diagnoses' });
      expect(component.gridData[2]).toEqual({ tab: 'ChangesTab', grid: 'CostCenters' });
    });

    it('should have theForm and formObject with all tab definitions', () => {
      expect(component.theForm).toBeTruthy();
      expect(component.theForm.get('GeneralTab')).toBeTruthy();
      expect(component.theForm.get('ProceduresTab')).toBeTruthy();
      expect(component.theForm.get('ChangesTab')).toBeTruthy();
      expect(component.theForm.get('SeverityTab')).toBeTruthy();

      expect(component.formObject).toBeTruthy();
      expect(component.formObject.GeneralTab).toBeTruthy();
      expect(component.formObject.ProceduresTab).toBeTruthy();
      expect(component.formObject.ChangesTab).toBeTruthy();
      expect(component.formObject.SeverityTab).toBeTruthy();
      expect(component.formObject.Diagnoses).toBeTruthy();
      expect(component.formObject.Procedures).toBeTruthy();
      expect(component.formObject.CostCenters).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    let loadLocalDictSpy: jasmine.Spy;
    let initPageTrackingSpy: jasmine.Spy;
    let countOfListSpy: jasmine.Spy;

    beforeEach(() => {
      (DischargeComponent.prototype.ngOnInit as jasmine.Spy).and.callThrough();
      loadLocalDictSpy = spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => {});
      initPageTrackingSpy = spyOn(component, 'initializePageTracking').and.callFake(() => {});
      countOfListSpy = spyOn(component, 'countOfList').and.callFake(() => {});
      component['patient'] = { Info: {} } as any;
      component['theData'] = { OID: 1 } as any;
    });

    afterEach(() => {
      (DischargeComponent.prototype.ngOnInit as jasmine.Spy).and.callFake(() => {});
    });

    it('should set route params, show spinner, set moduleInfo, and call loadLocalDictionaries and countOfList', () => {
      encounterServiceSpy.isDischargeTypeOutpatient.and.returnValue(of(false));
      spyOn(component, 'getEncounterFromDB').and.callFake(() => {});

      component.ngOnInit();

      expect(component['functionCode']).toBe('DC' as any);
      expect(component['patientOID']).toBe(1);
      expect(component.encounterOID).toBe(2);
      expect(component['episodeOID']).toBe(3);
      expect(spinnerSpy.show).toHaveBeenCalled();
      expect(component.moduleInfo).toBeTruthy();
      expect(component.moduleInfo.functionCode).toBe('DC');
      expect(component.moduleInfo.PageSize).toBe(5);
      expect(loadLocalDictSpy).toHaveBeenCalled();
      expect(countOfListSpy).toHaveBeenCalled();
    });

    it('should set navParams from location state and skip outpatient check', () => {
      locationSpy.getState.and.returnValue({ navParams: { outpatientCheck: true } });
      spyOn(component, 'getPatientFromDB').and.returnValue(null);
      spyOn(component, 'getEncounterFromDB').and.callFake(() => {});

      component.ngOnInit();

      expect(component.outpatientCheck).toBeTrue();
      expect(component['navParams']).toEqual({ outpatientCheck: true });
      expect(encounterServiceSpy.isDischargeTypeOutpatient).not.toHaveBeenCalled();
    });

    it('should check outpatient type when outpatientCheck is false', () => {
      encounterServiceSpy.isDischargeTypeOutpatient.and.returnValue(of(false));
      spyOn(component, 'getPatientFromDB').and.returnValue(null);
      spyOn(component, 'getEncounterFromDB').and.callFake(() => {});

      component.ngOnInit();

      expect(encounterServiceSpy.isDischargeTypeOutpatient).toHaveBeenCalledWith(2);
    });

    it('should show outpatient message and cancel when encounter is outpatient', () => {
      encounterServiceSpy.isDischargeTypeOutpatient.and.returnValue(of(true));
      spyOn(component, 'showDischargeIsOutpatient').and.callFake(() => {});
      spyOn(component as any, 'cancelForm').and.callFake(() => {});

      component.ngOnInit();

      expect(component['showDischargeIsOutpatient']).toHaveBeenCalled();
    });

    it('should get patient from DB when outpatientCheck is true and no patient', () => {
      locationSpy.getState.and.returnValue({ navParams: { outpatientCheck: true } });
      spyOn(component, 'getPatientFromDB').and.returnValue(null);
      spyOn(component, 'getEncounterFromDB').and.callFake(() => {});
      component['patient'] = null;
      component['theData'] = { OID: 1 } as any;

      component.ngOnInit();

      expect(patientServiceSpy.clearPatient).toHaveBeenCalled();
      expect(component['getPatientFromDB']).toHaveBeenCalled();
    });

    it('should get encounter from DB when no theData', () => {
      locationSpy.getState.and.returnValue({ navParams: { outpatientCheck: true } });
      spyOn(component, 'getEncounterFromDB').and.callFake(() => {});
      component['theData'] = null;

      component.ngOnInit();

      expect(component['getEncounterFromDB']).toHaveBeenCalled();
    });

    it('should set functionCodeDocumentList for inquiry mode', () => {
      encounterServiceSpy.isDischargeTypeOutpatient.and.returnValue(of(false));
      spyOn(component, 'getEncounterFromDB').and.callFake(() => {});
      const routeSnapshot = component['route'].snapshot.paramMap;
      spyOn(routeSnapshot, 'get').and.callFake((key: string) => {
        if (key === 'FunctionCode') return 'DI';
        const map = { PatientOID: '1', EncounterOID: '2', EpisodeOID: '3', UserOID: '4' };
        return map[key] || null;
      });

      component.ngOnInit();

      expect(authServiceSpy.cmFunctions.getEditFromView).toHaveBeenCalledWith('DI');
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call registerForSidebarDocument after timeout', fakeAsync(() => {
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => {});
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;

      component.ngAfterViewInit();
      tick(100);

      expect(component.registerForSidebarDocument).toHaveBeenCalled();
    }));

    it('should set document sidebar when sidebarEnabled', fakeAsync(() => {
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => {});
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;

      component.ngAfterViewInit();
      tick(100);

      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));

    it('should handle documentSidebarEnabled with delayed toggle', fakeAsync(() => {
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => {});
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;

      component.ngAfterViewInit();
      tick(100);

      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(false);

      tick(400);

      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.registerForSidebarDocument).toHaveBeenCalled();
    }));
  });

  describe('ngOnDestroy', () => {
    beforeEach(() => {
      spyOn(component as any, 'unsubscribeHandler').and.callFake(() => {});
      spyOn(component['countEffect'], 'destroy').and.callFake(() => {});
      spyOn(window, 'removeEventListener');
      component['finalCleanUpForDocList'] = false;
    });

    it('should clean up sidebar, spinner, countEffect, and storage listener', () => {
      component.documentSidebarEnabled = true;

      component.ngOnDestroy();

      expect(component.lastDocumentStatus).toBeTrue();
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component['countEffect'].destroy).toHaveBeenCalled();
      expect(spinnerSpy.hide).toHaveBeenCalled();
      expect(window.removeEventListener).toHaveBeenCalledWith('storage', component.storageListener);
    });

    it('should unsubscribe DRG subscriptions if they exist', () => {
      const mockDrgSub = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      const mockEndDateSub = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component.DRGSubscription = mockDrgSub;
      component.DRGEndDateSubscription = mockEndDateSub;

      component.ngOnDestroy();

      expect(mockDrgSub.unsubscribe).toHaveBeenCalled();
      expect(mockEndDateSub.unsubscribe).toHaveBeenCalled();
    });

    it('should not throw when DRG subscriptions are not set', () => {
      component.DRGSubscription = undefined;
      component.DRGEndDateSubscription = undefined;

      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('getPatientFromDB', () => {
    it('should set patient, format name, and call setPatient', () => {
      const mockPatient = { Info: { Name: 'Doe,John', EncStartDate: '01/01/2026', EncType: 'IP' } };
      patientServiceSpy.getPatDemo.and.returnValue(of(mockPatient));
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});

      component.getPatientFromDB();

      expect(patientServiceSpy.getPatDemo).toHaveBeenCalledWith(1, 2);
      expect(component['patient']).toEqual(mockPatient as any);
      expect(patientServiceSpy.setPatient).toHaveBeenCalledWith(mockPatient as any);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: 'Doe, John' })
      );
    });

    it('should handle patient with no Info or no Name', () => {
      patientServiceSpy.getPatDemo.and.returnValue(of({}));
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});

      component.getPatientFromDB();

      expect((component as any).updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: '' })
      );
    });

    it('should call handleCriticalError on error', () => {
      patientServiceSpy.getPatDemo.and.returnValue(throwError(() => 'Patient error'));
      spyOn(component as any, 'handleCriticalError').and.callFake(() => {});

      component.getPatientFromDB();

      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', 'Patient error');
    });
  });

  describe('getEncounterFromDB', () => {
    it('should set theData and call assignFields on success', () => {
      const mockResponse = { OID: 1, Diagnoses: [] };
      encounterServiceSpy.getDischarge.and.returnValue(of(mockResponse));
      spyOn(component as any, 'assignFields').and.callFake(() => {});

      component.getEncounterFromDB();

      expect(encounterServiceSpy.getDischarge).toHaveBeenCalledWith(2, 'DC' as any);
      expect(component['theData']).toEqual(mockResponse as any);
      expect((component as any).assignFields).toHaveBeenCalled();
    });

    it('should call handleCriticalError on error', () => {
      encounterServiceSpy.getDischarge.and.returnValue(throwError(() => 'Encounter error'));
      spyOn(component as any, 'handleCriticalError').and.callFake(() => {});

      component.getEncounterFromDB();

      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', 'Encounter error');
    });
  });

  describe('showDischargeIsOutpatient', () => {
    it('should call openMessage with correct parameters', () => {
      spyOn(component as any, 'openMessage').and.callFake(() => {});

      component['showDischargeIsOutpatient']();

      expect((component as any).openMessage).toHaveBeenCalledWith(
        'Outpatient Record',
        'You cannot use the Discharge function with an outpatient encounter',
        jasmine.anything(),
        jasmine.any(Array)
      );
    });
  });

  describe('initializePageTracking', () => {
    const parameters = { FunctionCode: 'DC', EncounterOID: '2', PatientOID: '1' };

    it('should set functionCode and encounterOID when pill not found', () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});

      component.initializePageTracking(parameters);

      expect((component as any).getOrInitializePill).toHaveBeenCalledWith(jasmine.objectContaining({
        Name: 'Discharge - Entry',
        componentKey: 'DC|1|2',
      }));
      expect(component['functionCode']).toBe('DC' as any);
      expect(component.encounterOID).toBe('2' as any);
      expect(component['patientOID']).toBe('1' as any);
    });

    it('should restore data from storage when pill found', () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue({
        functionCode: 'DC',
        encounterOID: 2,
        patientOID: 1,
        patient: { Info: { Name: 'Doe,John' } },
        theData: { OID: 1 },
        secureComments: false,
        secureOverride: false,
        outpatientCheck: true,
        accessLogID: 10,
        generalTabBtnClicked: false,
        proceduresTabBtnClicked: false,
        changesTabBtnClicked: false,
        isProcedureDependentGridExpanded: true,
        submittedInvalid: false,
        invalidTabAndFields: new Map(),
        isDirty: false,
        isInvalidDocSidebar: false,
        documentSidebarState: false,
      });
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});

      component.initializePageTracking(parameters);

      expect(component['functionCode']).toBe('DC' as any);
      expect(component.encounterOID).toBe(2);
      expect(component.outpatientCheck).toBeTrue();
      expect(patientServiceSpy.setPatient).toHaveBeenCalled();
    });

    it('should restore patient name with SSN from storage', fakeAsync(() => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue({
        functionCode: 'DC',
        encounterOID: 2,
        patientOID: 1,
        patient: { Info: { Name: 'Doe,John', SSN: '1234' } },
        theData: { OID: 1 },
        secureComments: false,
        secureOverride: false,
        outpatientCheck: true,
        accessLogID: 10,
        generalTabBtnClicked: false,
        proceduresTabBtnClicked: false,
        changesTabBtnClicked: false,
        isProcedureDependentGridExpanded: true,
        submittedInvalid: false,
        invalidTabAndFields: new Map(),
        isDirty: false,
        isInvalidDocSidebar: false,
        documentSidebarState: false,
      });
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});

      component.initializePageTracking(parameters);
      tick(10);

      expect((component as any).updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: 'Doe, John 1234' })
      );
    }));

    it('should subscribe to pillCloseEvent and call cancelForm on matching id', () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'cancelForm').and.callFake(() => {});

      component.initializePageTracking(parameters);

      component['footerItemIndex'] = 5;
      pillCloseSubject.next({ id: 5, closeDirtyForm: true });
      expect((component as any).cancelForm).toHaveBeenCalled();

      (component as any).cancelForm.calls.reset();
      pillCloseSubject.next({ id: 99, closeDirtyForm: true });
      expect((component as any).cancelForm).not.toHaveBeenCalled();
    });

    it('should handle null storedData without throwing', () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});

      expect(() => component.initializePageTracking(parameters)).not.toThrow();
    });

    it('should set documentSidebarEnabled when isInvalidDocSidebar from storage', fakeAsync(() => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue({
        functionCode: 'DC',
        encounterOID: 2,
        patientOID: 1,
        patient: { Info: null },
        theData: { OID: 1 },
        secureComments: false,
        secureOverride: false,
        outpatientCheck: true,
        accessLogID: 10,
        generalTabBtnClicked: false,
        proceduresTabBtnClicked: false,
        changesTabBtnClicked: false,
        isProcedureDependentGridExpanded: true,
        submittedInvalid: false,
        invalidTabAndFields: new Map(),
        isDirty: false,
        isInvalidDocSidebar: true,
        documentSidebarState: false,
      });
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});

      component.initializePageTracking(parameters);
      tick(10);

      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));
  });

  describe('setDRGOID', () => {
    it('should set currentDRGOID from SeverityTab APRDRG OID', () => {
      component.theForm.get('SeverityTab').get('APRDRG').setValue({ OID: 42, Code: 'X', Name: 'Test' });
      component.setDRGOID();
      expect(component.currentDRGOID).toBe(42);

      component.theForm.get('SeverityTab').get('APRDRG').setValue({ OID: 0, Code: '', Name: '' });
      component.setDRGOID();
      expect(component.currentDRGOID).toBe(0);
    });

    it('should not set currentDRGOID when APRDRG value or theForm is null', () => {
      component.theForm.get('SeverityTab').get('APRDRG').setValue(null);
      component.currentDRGOID = undefined;
      component.setDRGOID();
      expect(component.currentDRGOID).toBeUndefined();

      const savedForm = component.theForm;
      component.theForm = null;
      component.setDRGOID();
      expect(component.currentDRGOID).toBeUndefined();
      component.theForm = savedForm;
    });
  });

  describe('getDataToStore', () => {
    it('should return storage entity with form data and call buildData for DC', () => {
      spyOn(component, 'buildData').and.callFake(() => {});
      component['functionCode'] = 'DC' as any;
      component.encounterOID = 2;
      component['patientOID'] = 1;
      component['patient'] = { Info: {} } as any;
      component['theData'] = { OID: 1 } as any;
      component['secureComments'] = false;
      component['secureOverride'] = false;
      component.outpatientCheck = true;
      component.isProcedureDependentGridExpanded = true;
      component.lastDocumentStatus = false;

      const result = (component as any).getDataToStore();

      expect(result.functionCode).toBe('DC');
      expect(result.encounterOID).toBe(2);
      expect(result.patientOID).toBe(1);
      expect(result.outpatientCheck).toBeTrue();
      expect(component.buildData).toHaveBeenCalled();
    });

    it('should not call buildData when functionCode is not DC', () => {
      spyOn(component, 'buildData').and.callFake(() => {});
      component['functionCode'] = 'DI' as any;

      (component as any).getDataToStore();

      expect(component.buildData).not.toHaveBeenCalled();
    });
  });

  describe('loadLocalDictionaries', () => {
    it('should call dictionaryService.getDictionaries and assign results', () => {
      const mockEntry = { Dict: [{ OID: 1, Code: 'T', Description: 'Test' }], Lookup: [] };
      dictionaryServiceSpy.getDictionaries.and.returnValue(of([
        { DictNum: 'DXPresentOnAdmission_2163', Results: mockEntry, LookupResults: [] },
        { DictNum: 'ICD9DischargeStatus_186', Results: mockEntry, LookupResults: [] },
        { DictNum: 'AnesthesiaTypes_12', Results: mockEntry, LookupResults: [] },
        { DictNum: 'AnesthesiaRisk_109', Results: mockEntry, LookupResults: [] },
        { DictNum: 'ProviderType_516', Results: mockEntry, LookupResults: [] },
        { DictNum: 'SurgicalClass_11', Results: mockEntry, LookupResults: [] },
        { DictNum: 'CostCenters_19', Results: mockEntry, LookupResults: [] },
        { DictNum: 'APRMDC_539', Results: mockEntry, LookupResults: [] },
        { DictNum: 'APC_532', Results: mockEntry, LookupResults: [] },
      ] as any));

      (component as any).loadLocalDictionaries();

      expect(dictionaryServiceSpy.getDictionaries).toHaveBeenCalled();
      expect(component.presentOnAdmission).toBeTruthy();
      expect(component.status).toBeTruthy();
      expect(component.costCenters).toBeTruthy();
      expect(component.APRMDC).toBeTruthy();
      expect(component.APC).toBeTruthy();
    });
  });

  describe('saveForm', () => {
    let buildDataSpy: jasmine.Spy;
    let sharedProcessSpy: jasmine.Spy;
    let sharedDocListSpy: jasmine.Spy;
    let processInvalidSpy: jasmine.Spy;
    let checkDRGValidSpy: jasmine.Spy;

    beforeEach(() => {
      buildDataSpy = spyOn(component, 'buildData').and.callFake(() => {});
      sharedProcessSpy = spyOn(component as any, 'sharedProcessSessionStorageData').and.callFake(() => {});
      sharedDocListSpy = spyOn(component as any, 'sharedDocumentListSave').and.callFake(() => {});
      processInvalidSpy = spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      checkDRGValidSpy = spyOn(component, 'checkDRGValid').and.callFake(() => {});
      component['invalidTabAndFields'] = new Map();
    });

    it('should set saveAndClose, saveOnly, closeEvent, call buildData and shared methods', fakeAsync(() => {
      component.saveForm(true);
      tick(10);

      expect(component.saveAndClose).toBeTrue();
      expect(component.saveOnly).toBe(0);
      expect(component['closeEvent']).toBe('Save');
      expect(buildDataSpy).toHaveBeenCalled();
      expect(sharedProcessSpy).toHaveBeenCalled();
      expect(sharedDocListSpy).toHaveBeenCalled();
    }));

    it('should set saveOnly to 1 when not save and close', fakeAsync(() => {
      component.saveForm(false);
      tick(10);

      expect(component.saveOnly).toBe(1);
    }));

    it('should call processInvalidSave when form is invalid', fakeAsync(() => {
      component.theForm.get('GeneralTab').get('EndDate').setValidators(() => ({ invalid: true }));
      component.theForm.get('GeneralTab').get('EndDate').updateValueAndValidity();

      component.saveForm();
      tick(10);

      expect(processInvalidSpy).toHaveBeenCalledWith(DischargeTabs);
      expect(component.documentGenerateSelected).toBeNull();
    }));

    it('should call checkDRGValid with saving=true when form is valid', fakeAsync(() => {
      component.saveForm();
      tick(10);

      expect(checkDRGValidSpy).toHaveBeenCalledWith(true);
      expect(component['submittedInvalid']).toBeFalse();
    }));
  });

  describe('finishSave', () => {
    it('should call setDischarge, add access log, and mark pristine on success', () => {
      component['theData'] = { OID: 1 } as any;
      component.saveOnly = 1;
      component['footerItemIndex'] = 3;
      encounterServiceSpy.setDischarge.and.returnValue(of(1));
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});

      component.finishSave(false);

      expect(encounterServiceSpy.setDischarge).toHaveBeenCalledWith({ OID: 1 } as any, 1);
      expect((component as any).accessLogAdd).toHaveBeenCalled();
      expect(component['AccessLogSaved']).toBeTrue();
      expect(toastServiceSpy.successToast).toHaveBeenCalled();
      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(3, false);
    });

    it('should navigate when saveAndClose is true', () => {
      component['theData'] = { OID: 1, LockID: 'lock1' } as any;
      component.saveOnly = 0;
      encounterServiceSpy.setDischarge.and.returnValue(of(1));
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      spyOn(component as any, 'cleanupPage').and.callFake(() => {});
      spyOn(component as any, 'getReturnRoute').and.returnValue('/home');
      const router = TestBed.inject(Router);
      spyOn(router, 'navigate');

      component.finishSave(true);

      expect((component as any).cleanupPage).toHaveBeenCalledWith('lock1');
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should call ErrorToast when response is not 1 or on error', () => {
      component['theData'] = { OID: 1 } as any;
      encounterServiceSpy.setDischarge.and.returnValue(of(0));

      component.finishSave(false);
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();

      toastServiceSpy.ErrorToast.calls.reset();
      encounterServiceSpy.setDischarge.and.returnValue(throwError(() => 'Save error'));

      component.finishSave(false);
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
    });

    it('should load single or group document when documentGenerateSelected is set', () => {
      component['theData'] = { OID: 1 } as any;
      encounterServiceSpy.setDischarge.and.returnValue(of(1));
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy(), loadGroupDocument: jasmine.createSpy() } as any;

      component.documentGenerateSelected = 'singleDocument';
      component.finishSave(false);
      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();

      component.documentGenerateSelected = 'groupDocument';
      component.finishSave(false);
      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });
  });

  describe('buildData', () => {
    it('should merge form tab data into theData and call cleanUpForm', () => {
      component['theData'] = { OID: 1 } as any;
      spyOn(component as any, 'cleanUpForm').and.callFake(() => {});

      component.buildData();

      expect(component['theData']).toBeTruthy();
      expect((component as any).cleanUpForm).toHaveBeenCalled();
    });

    it('should enable and re-disable LOS, PrincipalPayer, Diagnoses, and SourceOfProcedure', () => {
      component['theData'] = { OID: 1 } as any;
      spyOn(component as any, 'cleanUpForm').and.callFake(() => {});
      component.theForm.get('GeneralTab').get('LOS').disable();
      component.theForm.get('ChangesTab').get('PrincipalPayer').disable();
      component.theForm.get('GeneralTab').get('Diagnoses').disable();
      const proc = component.theForm.get('ProceduresTab').get('Procedures');
      for (let i = 0; i < proc.value.length; i++) {
        proc.get(i + '').get('SourceOfProcedure').disable();
      }

      component.buildData();

      expect(component.theForm.get('GeneralTab').get('LOS').disabled).toBeTrue();
      expect(component.theForm.get('ChangesTab').get('PrincipalPayer').disabled).toBeTrue();
      expect(component.theForm.get('GeneralTab').get('Diagnoses').disabled).toBeTrue();
      for (let i = 0; i < proc.value.length; i++) {
        expect(proc.get(i + '').get('SourceOfProcedure').disabled).toBeTrue();
      }
    });
  });

  describe('cleanUpForm', () => {
    it('should call clearEmpty for all form arrays including CPTModifierDetails', () => {
      component['theData'] = {
        Diagnoses: [],
        APC: [],
        Procedures: [
          { CPTModifierDetails: [{ CPTModifier: { OID: 0 } }] },
          { CPTModifierDetails: [{ CPTModifier: { OID: 1 } }] },
        ],
        Consultants: [],
        CostCenters: [],
      } as any;
      spyOn(component as any, 'clearEmpty').and.callFake(() => {});

      (component as any).cleanUpForm();

      // 5 (Diagnoses + APC + Procedures + Consultants + CostCenters) + 2 (CPTModifierDetails per procedure)
      expect((component as any).clearEmpty).toHaveBeenCalledTimes(7);
    });
  });

  describe('resetFormArrays', () => {
    it('should set resettingForm to true then false and reset all tab form arrays', fakeAsync(() => {
      component.resettingForm = false;

      component.resetFormArrays();
      expect(component.resettingForm).toBeTrue();

      tick(10);
      expect(component.resettingForm).toBeFalse();

      const generalTab = component.theForm.get('GeneralTab') as UntypedFormGroup;
      expect(generalTab.get('Diagnoses')).toBeTruthy();
      expect(generalTab.get('APC')).toBeTruthy();

      const proceduresTab = component.theForm.get('ProceduresTab') as UntypedFormGroup;
      expect(proceduresTab.get('Procedures')).toBeTruthy();
      expect(proceduresTab.get('Consultants')).toBeTruthy();

      const changesTab = component.theForm.get('ChangesTab') as UntypedFormGroup;
      expect(changesTab.get('CostCenters')).toBeTruthy();
    }));
  });

  describe('getTabReferences', () => {
    it('should return discharge tab references', () => {
      const result = (component as any).getTabReferences();

      expect(result).toBeTruthy();
      expect(result.ByField).toBeTruthy();
    });
  });

  describe('unsubscribeHandler', () => {
    it('should call super.unsubscribeHandler', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler').and.callFake(() => {});

      component['unsubscribeHandler']();

      expect(Object.getPrototypeOf(Object.getPrototypeOf(component)).unsubscribeHandler).toHaveBeenCalled();
    });
  });

  describe('getDefaultForm', () => {
    it('should return a form group with all tabs and expected controls', () => {
      const result = (component as any).getDefaultForm();

      expect(result).toBeTruthy();
      expect(result.get('GeneralTab')).toBeTruthy();
      expect(result.get('ProceduresTab')).toBeTruthy();
      expect(result.get('ChangesTab')).toBeTruthy();
      expect(result.get('SeverityTab')).toBeTruthy();
      expect(result.get('GeneralTab').get('Diagnoses')).toBeTruthy();
      expect(result.get('GeneralTab').get('Diagnoses') instanceof UntypedFormArray).toBeTrue();
      expect(result.get('ProceduresTab').get('Procedures')).toBeTruthy();
      expect(result.get('ChangesTab').get('CostCenters')).toBeTruthy();
      expect(result.get('SeverityTab').get('APRDRG')).toBeTruthy();
      expect(result.get('SeverityTab').get('APRMDC')).toBeTruthy();
      expect(result.get('SeverityTab').get('SeverityAdmission')).toBeTruthy();
    });
  });

  describe('setupDRGValidationSubscription', () => {
    it('should unsubscribe existing and create new DRGSubscription', () => {
      const mockSub = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component.DRGSubscription = mockSub;

      component.setupDRGValidationSubscription();

      expect(mockSub.unsubscribe).toHaveBeenCalled();
      expect(component.DRGSubscription).toBeTruthy();
    });

    it('should set DRGValid to false when DRG value changes to empty string', () => {
      component.DRGCached = null;
      const originalGet = component.theForm.get.bind(component.theForm);
      spyOn(component.theForm, 'get').and.callFake((path: any) => {
        if (path === 'DRG') {
          return { setErrors: () => {} } as any;
        }
        return originalGet(path);
      });
      component.setupDRGValidationSubscription();

      component.theForm.get('GeneralTab').get('DRG').setValue('');

      expect(component.DRGValid).toBeFalse();
      expect(component.DRGCached).toBe('' as any);
    });

    it('should call checkDRGValid when DRG value changes to non-empty', () => {
      component.DRGCached = null;
      spyOn(component, 'checkDRGValid').and.callFake(() => {});
      component.setupDRGValidationSubscription();

      component.theForm.get('GeneralTab').get('DRG').setValue({ OID: 5, Code: 'X', Name: 'Test' });

      expect(component.checkDRGValid).toHaveBeenCalled();
    });

    it('should not act when DRG value matches cached value', () => {
      const cachedVal = { OID: 5, Code: 'X', Name: 'Test' };
      component.DRGCached = cachedVal as any;
      spyOn(component, 'checkDRGValid').and.callFake(() => {});
      component.setupDRGValidationSubscription();

      component.theForm.get('GeneralTab').get('DRG').setValue(cachedVal);

      expect(component.checkDRGValid).not.toHaveBeenCalled();
    });
  });

  describe('setupDRGEndDateValidationSubscription', () => {
    it('should unsubscribe existing and create new DRGEndDateSubscription', () => {
      const mockSub = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component.DRGEndDateSubscription = mockSub;

      component.setupDRGEndDateValidationSubscription();

      expect(mockSub.unsubscribe).toHaveBeenCalled();
      expect(component.DRGEndDateSubscription).toBeTruthy();
    });

    it('should call checkDRGValid when EndDate changes and not when cached matches', () => {
      component.DRGEndDateCached = null;
      spyOn(component, 'checkDRGValid').and.callFake(() => {});
      component.setupDRGEndDateValidationSubscription();

      component.theForm.get('GeneralTab').get('EndDate').setValue('01/01/2026');
      expect(component.checkDRGValid).toHaveBeenCalled();
      expect(component.DRGEndDateCached).toBe('01/01/2026' as any);

      (component.checkDRGValid as jasmine.Spy).calls.reset();
      component.theForm.get('GeneralTab').get('EndDate').setValue('01/01/2026');
      expect(component.checkDRGValid).not.toHaveBeenCalled();
    });
  });

  describe('DRGValidator', () => {
    it('should return null when DRGValid is true and error when false', () => {
      component.DRGValid = true;
      expect(component.DRGValidator()()).toBeNull();

      component.DRGValid = false;
      expect(component.DRGValidator()()).toEqual({ versionvalid: true });
    });
  });

  describe('checkDRGValid', () => {
    beforeEach(() => {
      component.theForm.get('GeneralTab').get('DRG').setValue({ OID: 5, Code: 'X', Name: 'Test' });
      component.theForm.get('GeneralTab').get('EndDate').setValue('01/15/2026');
    });

    it('should call isDictionaryVersionOK and set DRGValid based on response', () => {
      dictionaryServiceSpy.isDictionaryVersionOK.and.returnValue(of(1));
      component.checkDRGValid();
      expect(dictionaryServiceSpy.isDictionaryVersionOK).toHaveBeenCalledWith(5, '01/15/2026');
      expect(component.DRGValid).toBeTrue();

      dictionaryServiceSpy.isDictionaryVersionOK.and.returnValue(of(0));
      component.checkDRGValid();
      expect(component.DRGValid).toBeFalse();
    });

    it('should use current date when EndDate is empty', () => {
      component.theForm.get('GeneralTab').get('EndDate').setValue('');
      dictionaryServiceSpy.isDictionaryVersionOK.and.returnValue(of(1));

      component.checkDRGValid();

      expect(dictionaryServiceSpy.isDictionaryVersionOK).toHaveBeenCalledWith(5, jasmine.any(String));
    });

    it('should call finishSave when saving and DRG is valid', () => {
      component.saveAndClose = false;
      dictionaryServiceSpy.isDictionaryVersionOK.and.returnValue(of(1));
      spyOn(component, 'finishSave').and.callFake(() => {});

      component.checkDRGValid(true);

      expect(component.finishSave).toHaveBeenCalledWith(false);
    });

    it('should call processInvalidSave when saving and DRG is invalid', () => {
      dictionaryServiceSpy.isDictionaryVersionOK.and.returnValue(of(0));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});

      component.checkDRGValid(true);

      expect((component as any).processInvalidSave).toHaveBeenCalledWith(DischargeTabs);
    });

    it('should not call finishSave when not saving', () => {
      dictionaryServiceSpy.isDictionaryVersionOK.and.returnValue(of(1));
      spyOn(component, 'finishSave').and.callFake(() => {});

      component.checkDRGValid(false);

      expect(component.finishSave).not.toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct param', () => {
      component.loadHelpDocument();

      expect(helpServiceSpy.loadHelpDocument).toHaveBeenCalledWith('Discharge_Disch');
    });
  });

  describe('viewMoreLess button handlers', () => {
    it('should toggle generalTabBtnClicked, changesTabBtnClicked, proceduresTabBtnClicked, and isProcedureDependentGridExpanded', () => {
      (component as any).viewMoreLessDiagnosesBtnClicked(true);
      expect(component['generalTabBtnClicked']).toBeTrue();
      (component as any).viewMoreLessDiagnosesBtnClicked(false);
      expect(component['generalTabBtnClicked']).toBeFalse();

      (component as any).viewMoreLessChangesBtnClicked(true);
      expect(component['changesTabBtnClicked']).toBeTrue();
      (component as any).viewMoreLessChangesBtnClicked(false);
      expect(component['changesTabBtnClicked']).toBeFalse();

      (component as any).viewMoreLessProceduresBtnClicked(true);
      expect(component['proceduresTabBtnClicked']).toBeTrue();
      (component as any).viewMoreLessProceduresBtnClicked(false);
      expect(component['proceduresTabBtnClicked']).toBeFalse();

      (component as any).proceduresDependentGridClicked(false);
      expect(component.isProcedureDependentGridExpanded).toBeFalse();
      (component as any).proceduresDependentGridClicked(true);
      expect(component.isProcedureDependentGridExpanded).toBeTrue();
    });
  });

  describe('documentListForm', () => {
    it('should return a FormGroup with document data and handle null Document', () => {
      const data = {
        DocumentOID: 10,
        Document: { Name: 'TestDoc' },
        Comment: 'Test comment',
        SentDate: '01/01/2026',
        SentBy: 'User1',
      } as any;

      const result = component.documentListForm(data, 0);
      expect(result).toBeTruthy();
      expect(result.get('DocumentOID').value).toBe(10);
      expect(result.get('DocumentName').value).toBe('TestDoc');
      expect(result.get('DocumentComment').value).toBe('Test comment');
      expect(result.get('Index').value).toBe(0);
      expect(result.get('FieldID').value).toBe('');

      const nullDocData = {
        DocumentOID: 0,
        Document: null,
        Comment: '',
        SentDate: null,
        SentBy: null,
      } as any;

      const result2 = component.documentListForm(nullDocData, 1);
      expect(result2.get('DocumentName').value).toBe('');
      expect(result2.get('DocumentOID').value).toBe(0);
    });
  });

  describe('documentListToast', () => {
    it('should show warning toast when documentLength is 0 and toggle sidebar when > 0', () => {
      component.documentLength = 0;
      component.documentListToast();
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );

      component.documentLength = 5;
      spyOn(component, 'toggleDocumentSidebar').and.callFake(() => {});
      component.documentListToast();
      expect(component.toggleDocumentSidebar).toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar', () => {
    it('should return early when sidebarEnabled and abstract form is invalid', () => {
      component.sidebarEnabled = true;
      component.theForm.addControl('_Abstract', fb.control('', () => ({ invalid: true })));
      component.theForm.get('_Abstract').updateValueAndValidity();

      component.toggleDocumentSidebar();

      expect(sidebarCommentsServiceSpy.setDocumentDetails).not.toHaveBeenCalled();
    });

    it('should return early when documentSidebarEnabled and documentList is invalid', () => {
      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;
      (component.theForm.get('documentList') as UntypedFormArray).setErrors({ invalid: true });

      component.toggleDocumentSidebar();
    });

    it('should close document sidebar when documentSidebarEnabled is true', () => {
      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.documentSidebarEnabled).toBeFalse();
    });

    it('should close comment sidebar and open document sidebar when sidebarEnabled is true', () => {
      component.documentSidebarEnabled = false;
      component.sidebarEnabled = true;
      component.theForm.addControl('_Abstract', fb.control('valid'));

      component.toggleDocumentSidebar();

      expect(sidebarCommentsServiceSpy.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
      expect(sidebarCommentsServiceSpy.setDocumentDetails).toHaveBeenCalled();
      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.documentSidebarEnabled).toBeTrue();
    });

    it('should open document sidebar when neither sidebar is enabled', () => {
      component.documentSidebarEnabled = false;
      component.sidebarEnabled = false;
      if (!component.theForm.get('_Abstract')) {
        component.theForm.addControl('_Abstract', fb.control('valid'));
      }

      component.toggleDocumentSidebar();

      expect(sidebarCommentsServiceSpy.setDocumentDetails).toHaveBeenCalled();
      expect(sidebarCommentsServiceSpy.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.documentSidebarEnabled).toBeTrue();
    });
  });

  describe('countOfList', () => {
    it('should call documentService.documentCount and set documentLength', () => {
      documentServiceSpy.documentCount.and.returnValue(of(5));
      const valueData = { PatientOID: 1, FunctionCode: 'EE' } as any;
      component.countOfList(valueData);
      expect(documentServiceSpy.documentCount).toHaveBeenCalledWith(valueData);
      expect(component.documentLength).toBe(5);

      documentServiceSpy.documentCount.and.returnValue(of(3));
      component.valueData = { PatientOID: 99 } as any;
      component.countOfList();
      expect(documentServiceSpy.documentCount).toHaveBeenCalledWith(component.valueData);
      expect(component.documentLength).toBe(3);
    });
  });

  describe('registerForSidebarDocument', () => {
    it('should subscribe to getDocumentSidebarStatus and set documentSidebarEnabled', () => {
      component.registerForSidebarDocument();
      expect(sidebarCommentsServiceSpy.getDocumentSidebarStatus).toHaveBeenCalled();

      documentSidebarSubject.next(true);
      expect(component.documentSidebarEnabled).toBeTrue();
      expect(sidebarCommentsServiceSpy.setDocumentDetails).toHaveBeenCalled();
    });

    it('should not call setDocumentDetails when status is false', () => {
      const freshSubject = new BehaviorSubject<boolean>(false);
      sidebarCommentsServiceSpy.getDocumentSidebarStatus.and.returnValue(freshSubject.asObservable());
      sidebarCommentsServiceSpy.setDocumentDetails.calls.reset();

      component.registerForSidebarDocument();
      freshSubject.next(false);

      expect(component.documentSidebarEnabled).toBeFalse();
      expect(sidebarCommentsServiceSpy.setDocumentDetails).not.toHaveBeenCalled();
    });
  });

  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      spyOn(component, 'saveForm').and.callFake(() => {});

      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(component.saveForm).toHaveBeenCalled();

      component.validateForm('groupDocument');
      expect(component.documentGenerateSelected).toBe('groupDocument');
    });
  });

  describe('storageListener', () => {
    it('should call countOfList only when key is doc-updated', () => {
      spyOn(component, 'countOfList').and.callFake(() => {});

      component.storageListener({ key: 'doc-updated' } as StorageEvent);
      expect(component.countOfList).toHaveBeenCalled();

      (component.countOfList as jasmine.Spy).calls.reset();
      component.storageListener({ key: 'other-key' } as StorageEvent);
      expect(component.countOfList).not.toHaveBeenCalled();
    });
  });

  describe('generateDocumentList', () => {
    it('should populate documentList form array from response', () => {
      const mockItems = [
        { DocumentOID: 1, Document: { Name: 'Doc1' }, Comment: '', SentDate: null, SentBy: null },
        { DocumentOID: 2, Document: { Name: 'Doc2' }, Comment: '', SentDate: null, SentBy: null },
      ];
      documentServiceSpy.documentGenerateList.and.returnValue(of({ Items: mockItems }));
      component.valueData = { PatientOID: 1 } as any;
      const docList = component.theForm.get('documentList') as UntypedFormArray;
      while (docList.length) { docList.removeAt(0); }

      component.generateDocumentList();

      expect(documentServiceSpy.documentGenerateList).toHaveBeenCalledWith(component.valueData);
      expect(docList.length).toBe(2);
      expect(component.documentLength).toBe(2);
      expect(component.theDocumentData).toEqual(mockItems as any);
    });

    it('should not populate when response is null', () => {
      documentServiceSpy.documentGenerateList.and.returnValue(of(null));
      component.valueData = { PatientOID: 1 } as any;
      const docList = component.theForm.get('documentList') as UntypedFormArray;
      while (docList.length) { docList.removeAt(0); }

      component.generateDocumentList();

      expect(docList.length).toBe(0);
    });
  });

  describe('onAssignedField', () => {
    beforeEach(() => {
      component['theData'] = {
        OID: 1,
        Diagnoses: [],
        APC: [],
        Procedures: [],
        Consultants: [],
        CostCenters: [],
        LOS: '3',
        StartDate: '01/01/2026',
        EndDate: '01/04/2026',
      } as any;
      spyOn(component as any, 'setInquiryMode').and.callFake(() => {});
      spyOn(component['encounterModel'], 'setEncounter').and.callFake(() => {});
      spyOn(component as any, 'setFormStatus').and.callFake(() => {});
      spyOn(component, 'setDRGOID').and.callFake(() => {});
      spyOn(component, 'setupDRGValidationSubscription').and.callFake(() => {});
      spyOn(component, 'setupDRGEndDateValidationSubscription').and.callFake(() => {});
      spyOn(component, 'checkDRGValid').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
    });

    it('should call setInquiryMode, setEncounter, disable fields, setup DRG subscriptions, and hide spinner', () => {
      (component as any).onAssignedField();

      expect((component as any).setInquiryMode).toHaveBeenCalledWith(
        component['theData'], 'DI', 'DC', component.theForm, 'Discharge - Read-Only', component.gridData
      );
      expect(component['encounterModel'].setEncounter).toHaveBeenCalledWith(component['theData']);
      expect(component.theForm.get('GeneralTab').get('LOS').disabled).toBeTrue();
      expect(component.theForm.get('GeneralTab').get('PrincipalPayer').disabled).toBeTrue();
      expect(component.theForm.get('ChangesTab').get('PrincipalPayer').disabled).toBeTrue();
      expect(component.theForm.get('SeverityTab').get('APRMDC').disabled).toBeTrue();
      expect(component.setupDRGValidationSubscription).toHaveBeenCalled();
      expect(component.setupDRGEndDateValidationSubscription).toHaveBeenCalled();
      expect(component.checkDRGValid).toHaveBeenCalled();
      expect(spinnerSpy.hide).toHaveBeenCalled();
    });

    it('should call accessLogAdd when not from storage and skip when from storage', () => {
      (component as any).onAssignedField(false);
      expect((component as any).accessLogAdd).toHaveBeenCalled();

      (component as any).accessLogAdd.calls.reset();
      (component as any).onAssignedField(true);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    it('should push Diagnoses and Procedures groups for each data entry', () => {
      component['theData'] = {
        ...component['theData'],
        Diagnoses: [{ Dx: { OID: 1 } }, { Dx: { OID: 2 } }],
        Procedures: [{ Procedure: { OID: 1 }, CPTModifierDetails: [] }],
      } as any;

      (component as any).onAssignedField();

      const diagnoses = component.theForm.get('GeneralTab').get('Diagnoses') as UntypedFormArray;
      expect(diagnoses.length).toBe(3); // Original 1 + 2 pushed

      const procedures = component.theForm.get('ProceduresTab').get('Procedures') as UntypedFormArray;
      expect(procedures.length).toBe(2); // Original 1 + 1 pushed
    });
  });
});
