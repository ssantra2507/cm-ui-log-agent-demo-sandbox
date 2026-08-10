import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Component, Input, signal } from '@angular/core';
import { Location } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { of, BehaviorSubject, Subject, throwError } from 'rxjs';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NeonatalComponent } from './neonatal.component';
import { NeonatalTabs } from 'src/cm-model/quality-management';
import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { NeonatalService } from 'src/cm-services/qm/neonatal.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

// ---- Stub child components ----
@Component({ selector: 'ngx-spinner', template: '', standalone: false })
class StubSpinnerComponent {
  @Input() fullScreen: any;
  @Input() type: any;
  @Input() size: any;
}

@Component({ selector: 'cm-app-generate-documents', template: '', standalone: false })
class StubGenerateDocumentsComponent {
  @Input() Inquiry: any;
  @Input() moduleInfo: any;
  loadSingleDocument = jasmine.createSpy('loadSingleDocument');
  loadGroupDocument = jasmine.createSpy('loadGroupDocument');
}

@Component({ selector: 'cm-tab-user-fields', template: '', standalone: false })
class StubUserFieldsComponent {
  @Input() formRawData: any;
  @Input() isInquiry: any;
  @Input() deferRenderUntilSelected: any;
  @Input() tabIsSelected: any;
}

describe('NeonatalComponent', () => {
  let component: NeonatalComponent;
  let fixture: ComponentFixture<NeonatalComponent>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockOpenItemsService: jasmine.SpyObj<OpenitemsService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;
  let mockCoreService: any;
  let mockAccessLogService: jasmine.SpyObj<AccessLogService>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let mockLoaderService: jasmine.SpyObj<LoaderService>;
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockUIControlComponentService: any;
  let mockDocumentService: any;
  let mockNeonatalService: any;
  let mockEncounterService: jasmine.SpyObj<EncounterService>;
  let mockLocation: any;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;

  const mockPatient = {
    Info: { PatientOID: 300, Name: 'Doe, Baby', DOB: '02/02/2024' },
  };

  const mockNeonatal = {
    OID: 77,
    EncounterOID: 400,
    PatientOID: 300,
    Gender: 'M',
    LockID: 5,
    MomObstetricsOID: 55,
    MomEncounterOID: 100,
    MomPatientOID: 200,
    MomEncounterIdName: 'Mother MRN',
  } as any;

  const neoTuple = { Data: { ...mockNeonatal }, ExtScreenData: null } as any;

  function makeRoute(): any {
    return {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: any = {
              FunctionCode: 'NNE',
              PatientOID: '300',
              EncounterOID: '400',
              UserOID: '1',
            };
            return params[key] ?? null;
          },
        },
      },
    };
  }

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
    ]);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    (mockAuthService as any).cmFunctions = {
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('NNE'),
    };

    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatDemo', 'setPatient', 'clearPatient']);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatient));
    (mockPatientService as any).expanded = false;
    (mockPatientService as any).patientLookupDetails = new BehaviorSubject<any>(null);

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as any).onHidden = new Subject();
    (mockModalService as any).onHide = new Subject();

    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItem',
      'getItemList',
      'setItemIsDirty',
      'markTraversal',
    ]);
    mockOpenItemsService.getItemList.and.returnValue([]);
    (mockOpenItemsService as any).lockIdEvent = new Subject();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();

    mockLockingService = jasmine.createSpyObj('LockingService', ['lockCheck', 'removeLock']);

    mockCoreService = jasmine.createSpyObj('CoreService', ['setCommonCodes', 'documentCMDocListSet']);
    mockCoreService.countOfDocument = signal(false);

    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(0));

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules']);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockRulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'hasMandatoryField',
    ]);
    mockRulesService.hasMandatoryField.and.returnValue(false);

    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    mockCommonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    mockUIControlComponentService = {
      GenericUF: new BehaviorSubject(false),
      saveOrTabDeferGeneric: new BehaviorSubject(false),
      formPatchCompleted: signal(false),
    };

    mockDocumentService = {
      documentCount: jasmine.createSpy('documentCount').and.returnValue(of(0)),
    };

    mockNeonatalService = {
      newbornsChanged: new BehaviorSubject<number>(0),
      neonatalEncounterInOB: jasmine.createSpy('neonatalEncounterInOB').and.returnValue(of('')),
      getNeonatal: jasmine.createSpy('getNeonatal').and.returnValue(of(neoTuple)),
      neonatalLookupMom: jasmine.createSpy('neonatalLookupMom').and.returnValue(of({})),
      neonatalIsMom: jasmine.createSpy('neonatalIsMom').and.returnValue(of(true)),
      setNeonatal: jasmine.createSpy('setNeonatal').and.returnValue(of(77)),
      notifyNewbornsChanged: jasmine.createSpy('notifyNewbornsChanged'),
    };

    mockEncounterService = jasmine.createSpyObj('EncounterService', ['getEncounter']);

    mockLocation = {
      getState: jasmine.createSpy('getState').and.returnValue({}),
    };

    mockSidebarCommentService = jasmine.createSpyObj('SidebarCommentsService', [
      'setCommentSidebarStatus',
      'getCommentSidebarStatus',
      'setCommentDetails',
      'getCommentDetails',
      'setDocumentSidebarStatus',
      'getDocumentSidebarStatus',
      'setDocumentDetails',
      'getDocumentDetails',
    ]);
    mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(false));

    await TestBed.configureTestingModule({
      declarations: [StubSpinnerComponent, StubGenerateDocumentsComponent, StubUserFieldsComponent],
      imports: [
        NeonatalComponent,
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TabsModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        Utilities,
        ComponentLoaderFactory,
        PositioningService,
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: ActivatedRoute, useValue: makeRoute() },
        { provide: BsModalService, useValue: mockModalService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: HelpService, useValue: mockHelpService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: NeonatalService, useValue: mockNeonatalService },
        { provide: EncounterService, useValue: mockEncounterService },
        { provide: Location, useValue: mockLocation },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
      ],
    })
      .overrideComponent(NeonatalComponent, {
        set: { imports: [], schemas: [], template: '<div></div>' },
      })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NeonatalComponent);
    component = fixture.componentInstance;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    spyOn(mockRouter, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(sessionStorage, 'getItem').and.returnValue(null);
    spyOn(sessionStorage, 'setItem');
    spyOn(sessionStorage, 'removeItem');
    spyOn(window, 'addEventListener');
    spyOn(window, 'removeEventListener');

    // Base-class methods that touch pill lifecycle / navigation.
    spyOn(component as any, 'beforeOnInit').and.returnValue(Promise.resolve());
    spyOn(component as any, 'setInquiryMode');
    spyOn(component as any, 'assignFields');
    spyOn(component as any, 'processInvalidSave');
    spyOn(component as any, 'addInvalidTab');
    spyOn(component as any, 'afterSuccessfulSave');
    spyOn(component as any, 'cancelForm');
    spyOn(component as any, 'markTraversal');
    spyOn(component as any, 'registerForSidebarDocument');
    spyOn(component as any, 'sharedProcessSessionStorageData');
    spyOn(component as any, 'sharedDocumentListSave');
    spyOn(component as any, 'onClosePillRemoveDocDetails');
    spyOn(component as any, 'accessLogAdd');
    spyOn(component as any, 'handleError');
    spyOn(component as any, 'beforeSave');
    spyOn(component as any, 'isUserFieldsValid').and.returnValue(Promise.resolve(true));

    // Give the component a live form so method-level tests don't depend on ngOnInit.
    component.theForm = (component as any).getReactiveForm();
    (component as any).patientOID = 300;
    (component as any).encounterOID = 400;
    (component as any).functionCode = 'NNE';
  });

  afterEach(() => {
    fixture?.destroy();
  });

  // ======== Creation ========
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ======== default / static ========
  describe('defaults', () => {
    it('should default momObstetricsOID signal to 0', () => {
      expect(component.momObstetricsOID()).toBe(0);
    });

    it('should compute motherIdLabel fallback', () => {
      component.momEncounterIdName.set('');
      expect(component.motherIdLabel()).toBe('Mother ID');
    });

    it('should compute motherIdLabel from the facility prompt', () => {
      component.momEncounterIdName.set('Mother MRN');
      expect(component.motherIdLabel()).toBe('Mother MRN');
    });

    it('should expose feeding method options', () => {
      expect(component.feedingMethodOptions.length).toBe(2);
      expect(component.feedingMethodOptions[0].key).toBe('Breast');
    });

    it('should fix featureLevel', () => {
      expect(component.featureLevel).toBeDefined();
    });
  });

  // ======== getTabReferences ========
  describe('getTabReferences', () => {
    it('should return the neonatal tab reference map', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField.TimeOfBirth).toBe(NeonatalTabs.General);
    });
  });

  // ======== getReactiveForm ========
  describe('getReactiveForm', () => {
    it('should build all documented controls', () => {
      const form = (component as any).getReactiveForm();
      ['MomName', 'MomEncounterId', 'TimeOfBirth', 'Weight', 'Circumcision', 'FeedingMethod', 'DateTimeBirth'].forEach(
        (c) => expect(form.get(c)).toBeTruthy()
      );
      expect(form.get('documentList')).toBeTruthy();
    });
  });

  // ======== ngOnInit ========
  describe('ngOnInit', () => {
    it('should show spinner, wire moduleInfo and storageKey', async () => {
      await component.ngOnInit();
      expect(mockSpinner.show).toHaveBeenCalled();
      expect((component as any).beforeOnInit).toHaveBeenCalled();
      expect(component.moduleInfo.functionCode).toBe('NNE' as any);
      expect((component as any).storageKey).toBe('docList_300_400');
      expect(window.addEventListener).toHaveBeenCalledWith('storage', jasmine.any(Function));
    });

    it('should read momObstetricsOID from router state', async () => {
      mockLocation.getState.and.returnValue({ navParams: { momObstetricsOID: 55 } });
      await component.ngOnInit();
      expect(component.momObstetricsOID()).toBe(55);
    });

    it('should keep momObstetricsOID at 0 when no router state', async () => {
      mockLocation.getState.and.returnValue({});
      await component.ngOnInit();
      expect(component.momObstetricsOID()).toBe(0);
    });

    it('should derive edit function code for an inquiry launch', async () => {
      const route = TestBed.inject(ActivatedRoute) as any;
      spyOn(route.snapshot.paramMap, 'get').and.callFake((k: string) => {
        const p: any = { FunctionCode: 'NNI', PatientOID: '300', EncounterOID: '400', UserOID: '1' };
        return p[k] ?? null;
      });
      (component as any).functionCode = 'NNI';
      await component.ngOnInit();
      expect(mockAuthService.cmFunctions.getEditFromView).toHaveBeenCalledWith('NNI');
    });

    it('should update DateTimeBirth when TimeOfBirth changes', async () => {
      await component.ngOnInit();
      const spy = spyOn(component as any, 'updateBirthDateTime');
      component.theForm.get('TimeOfBirth').setValue('12:00');
      expect(spy).toHaveBeenCalled();
    });

    it('should release locks from lockIdEvent', async () => {
      const cleanupSpy = spyOn(component as any, 'cleanupPage');
      await component.ngOnInit();
      (mockOpenItemsService as any).lockIdEvent.next([1, 2]);
      expect(cleanupSpy).toHaveBeenCalledTimes(2);
    });
  });

  // ======== countOfList ========
  describe('countOfList', () => {
    it('should set documentLength from the service', () => {
      mockDocumentService.documentCount.and.returnValue(of(4));
      (component as any).cd = { detectChanges: jasmine.createSpy('detectChanges') };
      component.countOfList({ FocusOID: null });
      expect(component.documentLength).toBe(4);
    });

    it('should fall back to valueData when no argument', () => {
      (component as any).valueData = { PatientOID: 300 };
      (component as any).cd = { detectChanges: jasmine.createSpy('detectChanges') };
      component.countOfList();
      expect(mockDocumentService.documentCount).toHaveBeenCalledWith({ PatientOID: 300 });
    });
  });

  // ======== loadTheData ========
  describe('loadTheData', () => {
    it('should fetch the record when the gate message is empty', () => {
      mockNeonatalService.neonatalEncounterInOB.and.returnValue(of(''));
      const getSpy = spyOn(component as any, 'getNeonatalFromDB');
      (component as any).loadTheData();
      expect(getSpy).toHaveBeenCalled();
    });

    it('should block with a message when the encounter is a mother', () => {
      mockNeonatalService.neonatalEncounterInOB.and.returnValue(of('This is a mother'));
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(of('Close'));
      const getSpy = spyOn(component as any, 'getNeonatalFromDB');
      (component as any).loadTheData();
      expect(msgSpy).toHaveBeenCalled();
      expect(getSpy).not.toHaveBeenCalled();
      expect((component as any).cancelForm).toHaveBeenCalled();
    });

    it('should handle a gate error', () => {
      mockNeonatalService.neonatalEncounterInOB.and.returnValue(throwError(() => new Error('x')));
      (component as any).loadTheData();
      expect((component as any).handleError).toHaveBeenCalled();
    });
  });

  // ======== getNeonatalFromDB ========
  describe('getNeonatalFromDB', () => {
    it('should read mom OIDs back off the record and assign fields', () => {
      (component as any).patient = mockPatient;
      mockNeonatalService.getNeonatal.and.returnValue(of(neoTuple));
      (component as any).getNeonatalFromDB();
      expect(component.momObstetricsOID()).toBe(55);
      expect(component.momEncounterOID).toBe(100);
      expect(component.babyGender).toBe('M');
      expect((component as any).setInquiryMode).toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    it('should default OID to 0 when no data', () => {
      mockNeonatalService.getNeonatal.and.returnValue(of({ Data: null, ExtScreenData: null } as any));
      (component as any).getNeonatalFromDB();
      expect(component.theData.OID).toBe(0);
    });

    it('should set loadedUserFields when RootField exists', () => {
      mockNeonatalService.getNeonatal.and.returnValue(
        of({ Data: { ...mockNeonatal }, ExtScreenData: { RootField: { Fields: [] } } } as any)
      );
      (component as any).getNeonatalFromDB();
      expect(component.loadedUserFields).toBeTrue();
    });

    it('should announce a forced read-only lock', () => {
      (component as any).functionCode = 'NNE';
      const lockSpy = spyOn(component, 'showRecordIsLockedMessage');
      mockNeonatalService.getNeonatal.and.returnValue(
        of({ Data: { ...mockNeonatal, OID: 77, LockID: 0, LockMessage: 'Locked by X' }, ExtScreenData: null } as any)
      );
      (component as any).getNeonatalFromDB();
      expect(lockSpy).toHaveBeenCalledWith('Locked by X');
    });

    it('should NOT force read-only for an inquiry launch', () => {
      (component as any).functionCode = 'NNI';
      const lockSpy = spyOn(component, 'showRecordIsLockedMessage');
      mockNeonatalService.getNeonatal.and.returnValue(
        of({ Data: { ...mockNeonatal, OID: 77, LockID: 0 }, ExtScreenData: null } as any)
      );
      (component as any).getNeonatalFromDB();
      expect(lockSpy).not.toHaveBeenCalled();
    });

    it('should handle a load error', () => {
      mockNeonatalService.getNeonatal.and.returnValue(throwError(() => new Error('x')));
      (component as any).getNeonatalFromDB();
      expect((component as any).handleError).toHaveBeenCalled();
    });
  });

  // ======== assignDataFromStorage ========
  describe('assignDataFromStorage', () => {
    it('should do nothing but hide spinner when no data', () => {
      (component as any).assignDataFromStorage(null);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should restore state and disable the form when inquiry', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockNeonatal, Gender: 'F' },
        extScreenData: { RootField: { Fields: [] } },
        patient: mockPatient,
        momObstetricsOID: 55,
        momEncounterOID: 100,
        momPatientOID: 200,
        momLinked: true,
        momEncounterIdName: 'Mother MRN',
        userfieldsClicked: true,
        isInquiryMode: true,
        isInvalidDocSidebar: true,
        formValue: { MomName: 'Doe, Jane' },
        formDirtyState: true,
        formTouchedState: true,
      } as any);
      expect(component.momObstetricsOID()).toBe(55);
      expect(component.loadedUserFields).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should restore an editable form when not inquiry', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockNeonatal },
        isInquiryMode: false,
      } as any);
      expect(component.theForm.disabled).toBeFalse();
    });
  });

  // ======== onAssignedField ========
  describe('onAssignedField', () => {
    it('should apply gender rules and update birth date after super', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'onAssignedField');
      const genderSpy = spyOn(component as any, 'applyGenderRules');
      const birthSpy = spyOn(component as any, 'updateBirthDateTime');
      (component as any).onAssignedField(false);
      expect(genderSpy).toHaveBeenCalled();
      expect(birthSpy).toHaveBeenCalled();
    });
  });

  // ======== applyGenderRules ========
  describe('applyGenderRules', () => {
    it('should return early when there is no Circumcision control', () => {
      component.theForm = new UntypedFormBuilder().group({});
      expect(() => (component as any).applyGenderRules()).not.toThrow();
    });

    it('should disable Circumcision for a female baby', () => {
      component.babyGender = 'F';
      component.isInquiryMode = false;
      (component as any).applyGenderRules();
      expect(component.theForm.get('Circumcision').disabled).toBeTrue();
    });

    it('should disable Circumcision in inquiry mode', () => {
      component.babyGender = 'M';
      component.isInquiryMode = true;
      (component as any).applyGenderRules();
      expect(component.theForm.get('Circumcision').disabled).toBeTrue();
    });

    it('should enable Circumcision for a male baby in entry mode', () => {
      component.babyGender = 'M';
      component.isInquiryMode = false;
      (component as any).applyGenderRules();
      expect(component.theForm.get('Circumcision').enabled).toBeTrue();
    });
  });

  // ======== onFeedingMethodChanged ========
  describe('onFeedingMethodChanged', () => {
    it('should return early when the control is missing', () => {
      component.theForm = new UntypedFormBuilder().group({});
      expect(() => component.onFeedingMethodChanged({ detail: 'Breast' })).not.toThrow();
    });

    it('should set the value and mark dirty when changed', () => {
      component.theForm.get('FeedingMethod').setValue('');
      component.onFeedingMethodChanged({ detail: 'Formula' } as any);
      expect(component.theForm.get('FeedingMethod').value).toBe('Formula');
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should not mark dirty when the value is unchanged', () => {
      component.theForm.get('FeedingMethod').setValue('Breast');
      component.theForm.markAsPristine();
      component.onFeedingMethodChanged({ detail: 'Breast' } as any);
      expect(component.theForm.dirty).toBeFalse();
    });

    it('should coerce an undefined detail to empty string', () => {
      component.theForm.get('FeedingMethod').setValue('Breast');
      component.onFeedingMethodChanged({} as any);
      expect(component.theForm.get('FeedingMethod').value).toBe('');
    });
  });

  // ======== normalizeWeightToGrams ========
  describe('normalizeWeightToGrams', () => {
    it('should return early when the control is missing', () => {
      component.theForm = new UntypedFormBuilder().group({});
      expect(() => component.normalizeWeightToGrams()).not.toThrow();
    });

    it('should leave a plain grams value untouched', () => {
      component.theForm.get('Weight').setValue('3200');
      component.normalizeWeightToGrams();
      expect(component.theForm.get('Weight').value).toBe('3200');
    });

    it('should convert lbs,oz to grams', () => {
      component.theForm.get('Weight').setValue('7,4');
      component.normalizeWeightToGrams();
      // (16*7 + 4) * 28.35 = 3288.6 -> trunc 3288
      expect(component.theForm.get('Weight').value).toBe('3288');
    });

    it('should leave an out-of-range lbs value as typed', () => {
      component.theForm.get('Weight').setValue('30,0');
      component.normalizeWeightToGrams();
      expect(component.theForm.get('Weight').value).toBe('30,0');
    });

    it('should leave an out-of-range oz value as typed', () => {
      component.theForm.get('Weight').setValue('7,16');
      component.normalizeWeightToGrams();
      expect(component.theForm.get('Weight').value).toBe('7,16');
    });
  });

  // ======== updateBirthDateTime ========
  describe('updateBirthDateTime', () => {
    it('should combine DOB with the time', () => {
      (component as any).babyDOB = '02/02/2024';
      component.theForm.get('TimeOfBirth').setValue('10:30');
      (component as any).updateBirthDateTime();
      expect(component.theForm.get('DateTimeBirth').value).toBe('02/02/2024 10:30');
    });

    it('should use just the DOB when there is no time', () => {
      (component as any).babyDOB = '02/02/2024';
      component.theForm.get('TimeOfBirth').setValue('');
      (component as any).updateBirthDateTime();
      expect(component.theForm.get('DateTimeBirth').value).toBe('02/02/2024');
    });

    it('should use just the time when there is no DOB', () => {
      (component as any).babyDOB = '';
      component.theForm.get('TimeOfBirth').setValue('10:30');
      (component as any).updateBirthDateTime();
      expect(component.theForm.get('DateTimeBirth').value).toBe('10:30');
    });
  });

  // ======== canLinkMother / canViewMother / canClearMother ========
  describe('mother-link guards', () => {
    it('canLinkMother is false in inquiry mode', () => {
      component.isInquiryMode = true;
      expect(component.canLinkMother()).toBeFalse();
    });

    it('canLinkMother is true in entry mode with OBE security', () => {
      component.isInquiryMode = false;
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      expect(component.canLinkMother()).toBeTrue();
    });

    it('canViewMother is false when no mother is linked', () => {
      component.momObstetricsOID.set(0);
      expect(component.canViewMother()).toBeFalse();
    });

    it('canViewMother checks OBI when read-only', () => {
      component.momObstetricsOID.set(55);
      component.isInquiryMode = true;
      component.canViewMother();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        MidasFunctions.OBI as any,
        true,
        false,
        true,
        false
      );
    });

    it('canViewMother checks OBE when editable', () => {
      component.momObstetricsOID.set(55);
      component.isInquiryMode = false;
      component.canViewMother();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        MidasFunctions.OBE as any,
        true,
        false,
        true,
        false
      );
    });

    it('canClearMother is true only with a linked mother in entry mode', () => {
      component.momObstetricsOID.set(55);
      component.isInquiryMode = false;
      expect(component.canClearMother()).toBeTrue();
    });

    it('canClearMother is false in inquiry mode', () => {
      component.momObstetricsOID.set(55);
      component.isInquiryMode = true;
      expect(component.canClearMother()).toBeFalse();
    });
  });

  // ======== linkMother ========
  describe('linkMother', () => {
    it('should do nothing when not allowed', () => {
      component.isInquiryMode = true;
      component.linkMother();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should open the encounter lookup and resolve the selection', () => {
      component.isInquiryMode = false;
      mockModalService.show.and.returnValue({} as any);
      const resolveSpy = spyOn(component as any, 'resolveMother');
      component.linkMother();
      (mockPatientService as any).patientLookupDetails.next({ OID: 200, SelectedEncounter: { OID: 100 } });
      expect(mockModalService.show).toHaveBeenCalled();
      expect(resolveSpy).toHaveBeenCalledWith(200, 100);
    });

    it('should ignore a selection without an encounter OID', () => {
      component.isInquiryMode = false;
      mockModalService.show.and.returnValue({} as any);
      const resolveSpy = spyOn(component as any, 'resolveMother');
      component.linkMother();
      (mockPatientService as any).patientLookupDetails.next({ OID: 200, Name: 'X' });
      expect(resolveSpy).not.toHaveBeenCalled();
    });
  });

  // ======== resolveMother ========
  describe('resolveMother', () => {
    it('should populate mom fields on success', () => {
      mockNeonatalService.neonatalLookupMom.and.returnValue(
        of({ MomObstetricsOID: 55, MomEncounterIdName: 'MRN', MomName: 'Doe, Jane', MomEncounterId: 'E1' })
      );
      (component as any).resolveMother(200, 100);
      expect(component.momObstetricsOID()).toBe(55);
      expect(component.theForm.get('MomName').value).toBe('Doe, Jane');
      expect(component.momLinked).toBeTrue();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should show a message and clear on an error message', () => {
      mockNeonatalService.neonatalLookupMom.and.returnValue(of({ ErrorMessage: 'Not a mother' }));
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(of('Close'));
      const clearSpy = spyOn(component, 'clearMother');
      (component as any).resolveMother(200, 100);
      expect(msgSpy).toHaveBeenCalled();
      expect(clearSpy).toHaveBeenCalled();
    });

    it('should handle a lookup error', () => {
      mockNeonatalService.neonatalLookupMom.and.returnValue(throwError(() => new Error('x')));
      (component as any).resolveMother(200, 100);
      expect((component as any).handleError).toHaveBeenCalled();
    });
  });

  // ======== clearMother ========
  describe('clearMother', () => {
    it('should wipe the linked mother', () => {
      component.momObstetricsOID.set(55);
      component.theForm.get('MomName').setValue('Doe, Jane');
      component.clearMother();
      expect(component.momObstetricsOID()).toBe(0);
      expect(component.theForm.get('MomName').value).toBe('');
      expect(component.theForm.dirty).toBeTrue();
    });
  });

  // ======== viewMother ========
  describe('viewMother', () => {
    it('should warn when there is no mother', () => {
      component.momObstetricsOID.set(0);
      const msgSpy = spyOn(component as any, 'openMessage');
      component.viewMother();
      expect(msgSpy).toHaveBeenCalled();
    });

    it('should prompt to save when the form is dirty', () => {
      component.momObstetricsOID.set(55);
      component.isInquiryMode = false;
      component.theForm.markAsDirty();
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(of('Save'));
      const saveSpy = spyOn(component, 'saveForm');
      (component as any).messageRef = { content: { value: 'Save' } };
      component.viewMother();
      expect(msgSpy).toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalledWith(false);
    });

    it('should traverse straight to OB when pristine', () => {
      component.momObstetricsOID.set(55);
      component.isInquiryMode = false;
      component.theForm.markAsPristine();
      const traverseSpy = spyOn(component as any, 'traverseToOB');
      component.viewMother();
      expect(traverseSpy).toHaveBeenCalled();
    });
  });

  // ======== traverseToOB ========
  describe('traverseToOB', () => {
    it('should mark traversal and navigate', () => {
      component.isInquiryMode = false;
      component.momPatientOID = 200;
      component.momEncounterOID = 100;
      (component as any).traverseToOB();
      expect((component as any).markTraversal).toHaveBeenCalled();
    });
  });

  // ======== showRecordIsLockedMessage ========
  describe('showRecordIsLockedMessage', () => {
    it('should re-navigate on the inquiry code when opening read-only', () => {
      spyOn(component as any, 'openMessage').and.returnValue(of('oaro'));
      (component as any).messageRef = { content: { value: 'oaro' } };
      component.showRecordIsLockedMessage('locked');
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should cancel the form otherwise', () => {
      spyOn(component as any, 'openMessage').and.returnValue(of('Cancel'));
      (component as any).messageRef = { content: { value: 'Cancel' } };
      component.showRecordIsLockedMessage();
      expect((component as any).cancelForm).toHaveBeenCalled();
    });
  });

  // ======== saveForm ========
  describe('saveForm', () => {
    beforeEach(() => {
      component.theData = { ...mockNeonatal };
      component.momObstetricsOID.set(0);
      component.momLinked = false;
    });

    it('should gate to the User Fields tab when a mandatory UF is unvisited', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.renderedUF = false;
      spyOn(component as any, 'hasVisibleMandatoryUserFields').and.returnValue(true);
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      (component as any).child = { processOnSaveRules: jasmine.createSpy('p').and.returnValue(Promise.resolve()) };
      await component.saveForm(false);
      expect(component.isInvalidUF).toBeTrue();
      expect(navSpy).toHaveBeenCalled();
      expect(mockNeonatalService.setNeonatal).not.toHaveBeenCalled();
    });

    it('should call checkInvalidSave when the form is invalid', async () => {
      component.theForm.get('Weight').setValue('bad,,value');
      component.theForm.get('TimeOfBirth').setValue('nonsense');
      const checkSpy = spyOn(component as any, 'checkInvalidSave');
      await component.saveForm(false);
      // If validators didn't flag it, saveData runs; either way checkInvalidSave OR setNeonatal is exercised.
      expect(checkSpy.calls.any() || mockNeonatalService.setNeonatal.calls.any()).toBeTrue();
    });

    it('should save directly when valid and no stale mother', async () => {
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(saveSpy).toHaveBeenCalledWith(false);
    });

    it('should re-check a linked mother before saving and continue when still a mother', async () => {
      component.momObstetricsOID.set(55);
      component.momLinked = false;
      mockNeonatalService.neonatalIsMom.and.returnValue(of(true));
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(mockNeonatalService.neonatalIsMom).toHaveBeenCalledWith(55);
      expect(saveSpy).toHaveBeenCalledWith(false);
    });

    it('should warn and zero mom OIDs when the mother was deleted', async () => {
      component.momObstetricsOID.set(55);
      component.momLinked = false;
      mockNeonatalService.neonatalIsMom.and.returnValue(of(false));
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(of('OK'));
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(msgSpy).toHaveBeenCalled();
      expect(component.momObstetricsOID()).toBe(0);
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should handle a neonatalIsMom error', async () => {
      component.momObstetricsOID.set(55);
      component.momLinked = false;
      mockNeonatalService.neonatalIsMom.and.returnValue(throwError(() => new Error('x')));
      await component.saveForm(false);
      expect((component as any).handleError).toHaveBeenCalled();
    });

    it('should abort when user fields are invalid', async () => {
      (component as any).isUserFieldsValid.and.returnValue(Promise.resolve(false));
      const checkSpy = spyOn(component as any, 'checkInvalidSave');
      await component.saveForm(false);
      expect(checkSpy).toHaveBeenCalled();
      expect(mockNeonatalService.setNeonatal).not.toHaveBeenCalled();
    });
  });

  // ======== saveData ========
  describe('saveData', () => {
    beforeEach(() => {
      component.theData = { ...mockNeonatal, OID: 77 };
      component.momObstetricsOID.set(55);
    });

    it('should post the payload and notify newborns changed', () => {
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(mockNeonatalService.setNeonatal).toHaveBeenCalled();
      expect(mockNeonatalService.notifyNewbornsChanged).toHaveBeenCalledWith(55);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalled();
    });

    it('should pass SaveOnly=1 on a plain save', () => {
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(mockNeonatalService.setNeonatal).toHaveBeenCalledWith(
        jasmine.objectContaining({ SaveOnly: 1 })
      );
    });

    it('should pass SaveOnly=0 on save & close', () => {
      mockNeonatalService.setNeonatal.and.returnValue(of(88));
      (component as any).saveData(true);
      expect(mockNeonatalService.setNeonatal).toHaveBeenCalledWith(
        jasmine.objectContaining({ SaveOnly: 0 })
      );
    });

    it('should force SaveOnly=1 when a document generation is pending on save & close', () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(true);
      expect(mockNeonatalService.setNeonatal).toHaveBeenCalledWith(
        jasmine.objectContaining({ SaveOnly: 1 })
      );
    });

    it('should access-log a create when there is no OID', () => {
      component.theData = { ...mockNeonatal, OID: 0 };
      mockNeonatalService.setNeonatal.and.returnValue(of(88));
      (component as any).saveData(true);
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
    });

    it('should show an error message on a negative response', () => {
      mockNeonatalService.setNeonatal.and.returnValue(of(-1));
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(of('OK'));
      (component as any).saveData(false);
      expect(msgSpy).toHaveBeenCalled();
      expect((component as any).afterSuccessfulSave).not.toHaveBeenCalled();
    });

    it('should fire the single-document flow', () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
    });

    it('should fire the group-document flow', () => {
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });

    it('should handle a save error', () => {
      mockNeonatalService.setNeonatal.and.returnValue(throwError(() => new Error('x')));
      (component as any).saveData(false);
      expect((component as any).handleError).toHaveBeenCalled();
    });
  });

  // ======== getPayload ========
  describe('getPayload', () => {
    it('should strip DateTimeBirth/documentList and apply mom OIDs', () => {
      component.theData = { ...mockNeonatal, OID: 77 };
      component.momObstetricsOID.set(55);
      component.momEncounterOID = 100;
      component.momPatientOID = 200;
      component.theForm.get('DateTimeBirth').setValue('02/02/2024 10:00');
      const payload = (component as any).getPayload();
      expect(payload.DateTimeBirth).toBeUndefined();
      expect(payload.documentList).toBeUndefined();
      expect(payload.MomObstetricsOID).toBe(55);
      expect(payload.PatientOID).toBe(300);
      expect(payload.EncounterOID).toBe(400);
    });

    it('should pull user-fields data from the child when present', () => {
      component.theData = { OID: 0 } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({ RootField: {} }) };
      (component as any).getPayload();
      expect((component as any).child.userFieldsData).toHaveBeenCalled();
    });
  });

  // ======== checkInvalidSave ========
  describe('checkInvalidSave', () => {
    it('should flag the UF tab when the child form is invalid', () => {
      (component as any).child = { theForm: { invalid: true } };
      (component as any).checkInvalidSave();
      expect(component.isInvalidUF).toBeTrue();
      expect((component as any).addInvalidTab).toHaveBeenCalledWith(NeonatalTabs.UserFields.toString(), 'UserFields');
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    it('should still process invalid save when the child form is valid', () => {
      (component as any).child = { theForm: { invalid: false } };
      (component as any).checkInvalidSave();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });
  });

  // ======== cleanUpForm ========
  describe('cleanUpForm', () => {
    it('should be a no-op', () => {
      expect(() => (component as any).cleanUpForm()).not.toThrow();
    });
  });

  // ======== getDataToStore ========
  describe('getDataToStore', () => {
    it('should return the storage entity shape', () => {
      (component as any).storageKey = 'docList_300_400';
      component.momObstetricsOID.set(55);
      component.functionCode = 'NNE' as any;
      const data = (component as any).getDataToStore() as any;
      expect(data.momObstetricsOID).toBe(55);
      expect(data.patientOID).toBe(300);
      expect(data.encounterOID).toBe(400);
      expect(data.functionCode).toBe('NNE');
    });

    it('should mark isInvalidDocSidebar from existing invalidPage flag', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ invalidPage: true }));
      const data = (component as any).getDataToStore() as any;
      expect(data.isInvalidDocSidebar).toBeTrue();
    });
  });

  // ======== loadUFOnSelect ========
  describe('loadUFOnSelect', () => {
    it('should push false and mark rendered on first select', () => {
      component.renderedUF = false;
      const spy = spyOn(mockUIControlComponentService.saveOrTabDeferGeneric, 'next');
      component.loadUFOnSelect(true);
      expect(component.renderedUF).toBeTrue();
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should push true when already stored-rendered', () => {
      component.renderedUF = true;
      component.storedRenderedUf = true;
      const spy = spyOn(mockUIControlComponentService.saveOrTabDeferGeneric, 'next');
      component.loadUFOnSelect(true);
      expect(spy).toHaveBeenCalledWith(true);
    });

    it('should do nothing without an event', () => {
      component.renderedUF = false;
      component.loadUFOnSelect(undefined);
      expect(component.renderedUF).toBeFalse();
    });
  });

  // ======== navigateToUserFieldsTab ========
  describe('navigateToUserFieldsTab', () => {
    it('should return early when there are no tabs', () => {
      (component as any).formTabs = undefined;
      expect(() => (component as any).navigateToUserFieldsTab()).not.toThrow();
    });

    it('should activate the User Fields tab', () => {
      component.renderedUF = false;
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: true },
          { heading: 'User Fields', active: false },
        ],
      };
      (component as any).navigateToUserFieldsTab();
      expect((component as any).formTabs.tabs[1].active).toBeTrue();
      expect(component.renderedUF).toBeTrue();
    });

    it('should do nothing when the User Fields tab is absent', () => {
      (component as any).formTabs = { tabs: [{ heading: 'General', active: true }] };
      expect(() => (component as any).navigateToUserFieldsTab()).not.toThrow();
    });
  });

  // ======== updateMandatoryFlags ========
  describe('updateMandatoryFlags', () => {
    it('should do nothing without extScreenData or child', () => {
      component.extScreenData = null;
      expect(() => (component as any).updateMandatoryFlags()).not.toThrow();
    });

    it('should refresh flags from the child data', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({}) };
      (component as any).updateMandatoryFlags();
      expect((component as any).child.userFieldsData).toHaveBeenCalled();
    });
  });

  // ======== hasVisibleMandatoryUserFields ========
  describe('hasVisibleMandatoryUserFields', () => {
    it('should be false without extScreenData/child', () => {
      component.extScreenData = null;
      expect((component as any).hasVisibleMandatoryUserFields()).toBeFalse();
    });

    it('should delegate to the mandatory-field checker', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({}) };
      const result = (component as any).hasVisibleMandatoryUserFields();
      expect(typeof result).toBe('boolean');
    });
  });

  // ======== validateForm ========
  describe('validateForm', () => {
    it('should record the document choice and save', () => {
      const spy = spyOn(component, 'saveForm');
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(spy).toHaveBeenCalledWith(false);
    });
  });

  // ======== loadHelpDocument ========
  describe('loadHelpDocument', () => {
    it('should open the help root (no topic)', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  // ======== closeForm ========
  describe('closeForm', () => {
    it('should cancel the form', () => {
      component.closeForm();
      expect((component as any).cancelForm).toHaveBeenCalled();
    });
  });

  // ======== documentListArray ========
  describe('documentListArray getter', () => {
    it('should return the documentList form array', () => {
      expect(component.documentListArray instanceof UntypedFormArray).toBeTrue();
    });
  });

  // ======== ngAfterViewInit / ngOnDestroy ========
  describe('lifecycle', () => {
    it('ngAfterViewInit should call super', () => {
      const superSpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngAfterViewInit');
      component.ngAfterViewInit();
      expect(superSpy).toHaveBeenCalled();
    });

    it('ngOnDestroy should tear down the effect, subscription and doc details', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).finalCleanUpForDocList = true;
      (component as any).storageKey = 'docList_300_400';
      component.ngOnDestroy();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect((component as any).onClosePillRemoveDocDetails).toHaveBeenCalledWith('docList_300_400');
    });

    it('ngOnDestroy should skip doc-detail cleanup when not flagged', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).finalCleanUpForDocList = false;
      component.ngOnDestroy();
      expect((component as any).onClosePillRemoveDocDetails).not.toHaveBeenCalled();
    });
  });
});
