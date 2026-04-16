import { Location } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormArray } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
  RiskService as ApiRiskService,
} from 'projects/cm-midas-api';
import {
  AuthenticationService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  RegistrationService,
  AccessLogService,
} from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { RegistrationComponent } from './registration.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

describe('RegistrationComponent', () => {
  let component: RegistrationComponent;
  let fixture: ComponentFixture<RegistrationComponent>;

  const pillCloseEvent = new Subject<any>();
  const documentSidebarStatus$ = new BehaviorSubject<boolean>(false);

  const openItemsServiceMock = {
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(false),
    pillCloseEvent,
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue(false),
    initializeItemList: jasmine.createSpy('initializeItemList'),
    cmItemList: { OpenItems: [{ route: '', componentKey: '' }] },
    updateOpenItem: jasmine.createSpy('updateOpenItem'),
    addOpenItem: jasmine.createSpy('addOpenItem'),
    getOpenItems: jasmine.createSpy('getOpenItems').and.returnValue([]),
    saveDataToSessionStorage: jasmine.createSpy('saveDataToSessionStorage'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
    getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
    getStoredData: jasmine.createSpy('getStoredData').and.returnValue(null),
    registerItem: jasmine.createSpy('registerItem').and.returnValue(0),
    removeItem: jasmine.createSpy('removeItem'),
    handleDirtyStatus: jasmine.createSpy('handleDirtyStatus'),
  };

  const registrationServiceMock = {
    getPatientRegistration: jasmine.createSpy('getPatientRegistration').and.returnValue(of({
      Data: { OID: 1, Name: 'Doe, John', UNVID: 'U-123', PatientIDNumbers: [], Physicians: [], AdvanceDirective: [], Contacts: [], Payer: [], PreviousPatientName: [], Races: [], Hispanic: 'Yes' },
      ExtScreenData: {},
    })),
    getIDTypes: jasmine.createSpy('getIDTypes').and.returnValue(of({
      Results: { Results: [{ OID: 1, Code: 'MRN', Name: 'MRN' }, { OID: 7, Code: 'UNV', Name: 'Universal ID' }], HasFacility: [] },
    })),
    getIdValidation: jasmine.createSpy('getIdValidation').and.returnValue(of([])),
    savePatientRegistration: jasmine.createSpy('savePatientRegistration').and.returnValue(of(1)),
    duplicateUniversalIDCheck: jasmine.createSpy('duplicateUniversalIDCheck').and.returnValue(of('')),
  };

  const dictionaryServiceMock = {
    getDictionaries: jasmine.createSpy('getDictionaries').and.returnValue(of([
      { DictNum: DictionaryEnum.Facilities, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.AdvanceDirective, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.States, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.Relationship, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.ContactType, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.InsPayer, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.InsStatus, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.InsGroupId, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.InsReimbType, Results: { Dict: [] } },
      { DictNum: DictionaryEnum.InsCoverageOpt, Results: { Dict: [] } },
    ])),
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of({ Results: { Dict: [] } })),
  };

  const authenticationServiceMock = {
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('REG') },
    getAuthUser: jasmine.createSpy('getAuthUser').and.returnValue({ UserOID: 1 }),
    getUser: jasmine.createSpy('getUser').and.returnValue({ UserOID: 1, UserName: 'test' }),
    authUser: { UserOID: 1 },
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(false),
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
    setPatient: jasmine.createSpy('setPatient'),
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({ Info: { Name: 'Doe, John', PatientOID: 1, EncounterOID: 0, SSN: '123-45-6789' }, PrivacyProfileInfo: {} })),
  };

  const coreServiceMock = {
    setCommonCodes: jasmine.createSpy('setCommonCodes'),
    getSecureComment: jasmine.createSpy('getSecureComment').and.returnValue(of({ Secured: false })),
    cleanupSecureCommentsFrom: jasmine.createSpy('cleanupSecureCommentsFrom'),
    countOfDocument: signal<boolean>(null),
    listOfDocument: signal<boolean>(null),
    documentCMDocListSet: jasmine.createSpy('documentCMDocListSet').and.returnValue(of({})),
  };

  const spinnerMock = { show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') };
  const lockingServiceMock = { removeLock: jasmine.createSpy('removeLock'), lockRecord: jasmine.createSpy('lockRecord').and.returnValue(of(null)) };
  const accessLogServiceMock = { addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of({})), setAccessLogAction: jasmine.createSpy('setAccessLogAction') };
  const helpServiceMock = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

  const rulesServiceMock = {
    setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
    setclikedsaveformStatus: jasmine.createSpy('setclikedsaveformStatus'),
    hasMandatoryField: jasmine.createSpy('hasMandatoryField').and.returnValue(false),
    processSetValueRules: jasmine.createSpy('processSetValueRules'),
    getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(of()),
  };

  const fieldRulesServiceMock = { getFieldRules: jasmine.createSpy('getFieldRules').and.returnValue(of([])), showRules$: new BehaviorSubject<boolean>(false) };
  const loaderServiceMock = { isLoading: new BehaviorSubject<boolean>(false) };

  const sidebarCommentServiceMock = {
    setCommentSidebarStatus: jasmine.createSpy('setCommentSidebarStatus'),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    getCommentSidebarStatus: jasmine.createSpy('getCommentSidebarStatus').and.returnValue(new BehaviorSubject<boolean>(false)),
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(documentSidebarStatus$),
    setCommentDetails: jasmine.createSpy('setCommentDetails'),
    setDocumentDetails: jasmine.createSpy('setDocumentDetails'),
    getCommentDetails: jasmine.createSpy('getCommentDetails').and.returnValue(new BehaviorSubject<any>(null)),
  };

  const documentServiceMock = {
    documentCount: jasmine.createSpy('documentCount').and.returnValue(of(0)),
    documentGenerateList: jasmine.createSpy('documentGenerateList').and.returnValue(of({ Items: [] })),
  };

  const toastServiceMock = { successToast: jasmine.createSpy('successToast'), ErrorToast: jasmine.createSpy('ErrorToast'), genericToast: jasmine.createSpy('genericToast') };

  const uiControlComponentServiceMock = {
    GenericUF: new Subject<boolean>(),
    UIControlValueChanges: new Subject<[string, unknown]>(),
    saveOrTabDeferGeneric: new Subject<boolean>(),
    formPatchCompleted: { set: jasmine.createSpy('set') },
    clearUIControlList: jasmine.createSpy('clearUIControlList'),
  };

  const locationMock = { go: jasmine.createSpy('go'), getState: jasmine.createSpy('getState').and.returnValue({}) };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    routeReuseStrategy: { shouldReuseRoute: null as any },
    url: '#/registration/REG/1',
    parseUrl: jasmine.createSpy('parseUrl').and.returnValue({ root: { children: { primary: { segments: [{ path: 'registration' }, { path: 'REG' }, { path: '1' }] } } } }),
    serializeUrl: jasmine.createSpy('serializeUrl').and.returnValue('#/registration/REG/1'),
    events: of(),
  };

  const cdMock = { markForCheck: jasmine.createSpy('markForCheck'), detectChanges: jasmine.createSpy('detectChanges') };

  beforeEach(async () => {
    await TestBed.overrideComponent(RegistrationComponent, {
      set: { template: '<div></div>' },
    }).configureTestingModule({
      declarations: [RegistrationComponent],
      imports: [
        ReactiveFormsModule, FormsModule, HttpClientTestingModule, RouterTestingModule,
        ToastrModule.forRoot({ positionClass: 'toast-bottom-center', preventDuplicates: true, timeOut: 4000, closeButton: true, tapToDismiss: true }),
        NgIdleKeepaliveModule.forRoot(), TypeaheadModule.forRoot(), TooltipModule.forRoot(),
      ],
      providers: [
        UntypedFormBuilder, CMValidators, BsModalService, BsModalRef,
        ApiRegistrationService, ApiPatientService, ApiCoreService, ApiAuthService, ApiHelpService, ApiRiskService,
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: RegistrationService, useValue: registrationServiceMock },
        { provide: DictionaryService, useValue: dictionaryServiceMock },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: RulesService, useValue: rulesServiceMock },
        { provide: FieldRulesService, useValue: fieldRulesServiceMock },
        { provide: LoaderService, useValue: loaderServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: DocumentService, useValue: documentServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentServiceMock },
        { provide: UIControlComponentService, useValue: uiControlComponentServiceMock },
        { provide: Location, useValue: locationMock },
        { provide: Router, useValue: routerMock },
        { provide: ChangeDetectorRef, useValue: cdMock },
        { provide: ActivatedRoute, useValue: {
          snapshot: { paramMap: { get: (key: string) => {
            const map = { FunctionCode: 'REG', EpisodeOID: '0', PatientOID: '1', EncounterOID: '0', UserOID: '1' };
            return map[key] || null;
          } } },
        } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RegistrationComponent);
    component = fixture.componentInstance;
    // Ensure ngOnDestroy doesn't crash during fixture cleanup
    component['accessLog'] = { GenericID: 0, Action: null, OID: null } as any;
    component['AccessLogSaved'] = true;
    component.storageKey = 'test_key';
    component['finalCleanUpForDocList'] = false;
  });

  afterEach(() => {
    // Ensure accessLog is always set for cleanup
    if (component) {
      component['accessLog'] = component['accessLog'] || { GenericID: 0, Action: null, OID: null } as any;
      component['AccessLogSaved'] = true;
      component['finalCleanUpForDocList'] = false;
    }
  });

  describe('INITIAL STATE', () => {
    it('should create the component with default property values', () => {
      expect(component).toBeTruthy();
      expect(component.patientData).toEqual({});
      expect(component.UNVIDAlreadyExists).toBeFalse();
      expect(component.hasUNVID).toBeFalse();
      expect(component.isInsuranceDependentGridExpanded).toBeTrue();
      expect(component.physiciansTabBtnClicked).toBeFalse();
      expect(component.directivesTabBtnClicked).toBeFalse();
      expect(component.insuranceTabBtnClicked).toBeFalse();
      expect(component.contactsTabBtnClicked).toBeFalse();
      expect(component.demographicsTabBtnClicked).toBeFalse();
      expect(component.isContactDependentGridExpanded).toBeTrue();
      expect(component.renderedUF).toBeFalse();
      expect(component.isInvalidUF).toBeFalse();
      expect(component.sidebarEnabled).toBeFalse();
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(component.documentLength).toBe(0);
    });

    it('should have patRegForm with all expected controls', () => {
      expect(component.patRegForm).toBeTruthy();
      expect(component.patRegForm.get('Name')).toBeTruthy();
      expect(component.patRegForm.get('UNVID')).toBeTruthy();
      expect(component.patRegForm.get('DOB')).toBeTruthy();
      expect(component.patRegForm.get('Sex')).toBeTruthy();
      expect(component.patRegForm.get('PatientIDNumbers')).toBeTruthy();
      expect(component.patRegForm.get('Physicians')).toBeTruthy();
      expect(component.patRegForm.get('Payer')).toBeTruthy();
      expect(component.patRegForm.get('Contacts')).toBeTruthy();
    });

    it('should have countEffect defined and gridData set', () => {
      expect(component.countEffect).toBeDefined();
      expect(component.gridData.length).toBe(5);
    });
  });

  describe('filterOutUNV', () => {
    it('should remove UNV entries and keep others', () => {
      const input = [
        { OID: 1, Code: 'SSN', Name: 'SSN' },
        { OID: 2, Code: 'MRN', Name: 'MRN' },
        { OID: 7, Code: 'UNV', Name: 'Universal ID' },
      ];
      const result = component.filterOutUNV(input);
      expect(result.length).toBe(2);
      expect(result.find(r => r.Code === 'UNV')).toBeUndefined();
    });

    it('should return empty array when all entries are UNV', () => {
      const input = [{ OID: 7, Code: 'UNV', Name: 'Universal ID' }];
      expect(component.filterOutUNV(input).length).toBe(0);
    });

    it('should return all entries when none are UNV', () => {
      const input = [{ OID: 1, Code: 'SSN', Name: 'SSN' }];
      expect(component.filterOutUNV(input).length).toBe(1);
    });
  });

  describe('invalidIDs', () => {
    it('should return true when any ID has Valid string with length > 0', () => {
      const ids = [
        { PatientIDNumber: '123', PatientIDType: { OID: 1 }, Valid: 'This is not valid' },
      ];
      expect(component.invalidIDs(ids as any)).toBeTrue();
    });

    it('should return false when all IDs have empty Valid string', () => {
      const ids = [
        { PatientIDNumber: '123', PatientIDType: { OID: 1 }, Valid: '' },
      ];
      expect(component.invalidIDs(ids as any)).toBeFalse();
    });

    it('should return false for empty array', () => {
      expect(component.invalidIDs([])).toBeFalse();
    });
  });

  describe('setFormStatus', () => {
    it('should mark form dirty and touched when isDirty is true', () => {
      component.isDirty = true;
      const markAsDirtySpy = spyOn(component.patRegForm, 'markAsDirty');
      const markAsTouchedSpy = spyOn(component.patRegForm, 'markAsTouched');
      component.setFormStatus();
      expect(markAsDirtySpy).toHaveBeenCalled();
      expect(markAsTouchedSpy).toHaveBeenCalled();
    });

    it('should mark form pristine and untouched when isDirty is false', () => {
      component.isDirty = false;
      const markAsPristineSpy = spyOn(component.patRegForm, 'markAsPristine');
      const markAsUntouchedSpy = spyOn(component.patRegForm, 'markAsUntouched');
      component.setFormStatus();
      expect(markAsPristineSpy).toHaveBeenCalled();
      expect(markAsUntouchedSpy).toHaveBeenCalled();
    });
  });

  describe('validateTab', () => {
    it('should return a validator function', () => {
      const validator = component.validateTab();
      expect(typeof validator).toBe('function');
    });

    it('should return null when submittedInvalid is false', () => {
      component['submittedInvalid'] = false;
      const result = component.validateTab()();
      expect(result).toBeNull();
    });
  });

  describe('alreadyExistingUNVID', () => {
    it('should return null when UNVIDAlreadyExists is false', () => {
      component.UNVIDAlreadyExists = false;
      const validator = component.alreadyExistingUNVID();
      expect(validator()).toBeNull();
    });

    it('should return error object when UNVIDAlreadyExists is true', () => {
      component.UNVIDAlreadyExists = true;
      const validator = component.alreadyExistingUNVID();
      expect(validator()).toEqual({ duplicateUniversalID: 'This Universal ID exists on another patient.' });
    });
  });

  describe('ngDoCheck', () => {
    it('should call setItemIsDirty when patRegForm is dirty', () => {
      openItemsServiceMock.setItemIsDirty.calls.reset();
      component.patRegForm.markAsDirty();
      component.ngDoCheck();
      expect(openItemsServiceMock.setItemIsDirty).toHaveBeenCalledWith(component['footerItemIndex'], true);
    });

    it('should call handleDirtyStatus', () => {
      openItemsServiceMock.handleDirtyStatus.calls.reset();
      component.ngDoCheck();
      expect(openItemsServiceMock.handleDirtyStatus).toHaveBeenCalled();
    });

    it('should not call setItemIsDirty when patRegForm is pristine', () => {
      openItemsServiceMock.setItemIsDirty.calls.reset();
      component.patRegForm.markAsPristine();
      component.ngDoCheck();
      expect(openItemsServiceMock.setItemIsDirty).not.toHaveBeenCalled();
    });
  });

  describe('updateFacilityState', () => {
    it('should disable facility when PatientIDType OID is 0', () => {
      const patIdArr = component.patRegForm.get('PatientIDNumbers') as UntypedFormArray;
      patIdArr.controls[0].get('PatientIDType').setValue({ OID: 0, Code: '', Name: '' });
      component.hasFacility = [];
      component.updateFacilityState();
      expect(patIdArr.controls[0].get('Facility').disabled).toBeTrue();
    });

    it('should enable facility when PatientIDType has matching hasFacility with YN=1', () => {
      const patIdArr = component.patRegForm.get('PatientIDNumbers') as UntypedFormArray;
      patIdArr.controls[0].get('PatientIDType').setValue({ OID: 2, Code: 'MRN', Name: 'MRN' });
      component.hasFacility = [{ OID: 2, YN: 1 }] as any;
      component.updateFacilityState();
      expect(patIdArr.controls[0].get('Facility').enabled).toBeTrue();
    });

    it('should disable facility when hasFacility YN is 0', () => {
      const patIdArr = component.patRegForm.get('PatientIDNumbers') as UntypedFormArray;
      patIdArr.controls[0].get('PatientIDType').setValue({ OID: 2, Code: 'MRN', Name: 'MRN' });
      component.hasFacility = [{ OID: 2, YN: 0 }] as any;
      component.updateFacilityState();
      expect(patIdArr.controls[0].get('Facility').disabled).toBeTrue();
    });
  });

  describe('viewMoreLess button handlers', () => {
    it('should set physiciansTabBtnClicked', () => {
      component.viewMoreLessPhysiciansBtnClicked(true);
      expect(component.physiciansTabBtnClicked).toBeTrue();
    });

    it('should set directivesTabBtnClicked', () => {
      component.viewMoreLessDirectivesBtnClicked(true);
      expect(component.directivesTabBtnClicked).toBeTrue();
    });

    it('should set insuranceTabBtnClicked', () => {
      component.toggleViewMoreLessBtn(true);
      expect(component.insuranceTabBtnClicked).toBeTrue();
    });

    it('should set contactsTabBtnClicked', () => {
      component.viewMoreLessContactsBtnClicked(true);
      expect(component.contactsTabBtnClicked).toBeTrue();
    });

    it('should set demographicsTabBtnClicked', () => {
      component.viewMoreLessDemographicsBtnClicked(true);
      expect(component.demographicsTabBtnClicked).toBeTrue();
    });
  });

  describe('grid expand/collapse handlers', () => {
    it('should set isContactDependentGridExpanded', () => {
      component.contactsDependentGridClicked(false);
      expect(component.isContactDependentGridExpanded).toBeFalse();
    });

    it('should set isInsuranceDependentGridExpanded', () => {
      component.insuranceDependentGridClicked(false);
      expect(component.isInsuranceDependentGridExpanded).toBeFalse();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct param', () => {
      helpServiceMock.loadHelpDocument.calls.reset();
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('PatientRegistration_PatReg');
    });
  });

  describe('getTabReferences', () => {
    it('should return PatRegTabReference', () => {
      const result = component['getTabReferences']();
      expect(result).toBeTruthy();
      expect(result.ByField).toBeTruthy();
    });
  });

  describe('loadUFOnSelect', () => {
    it('should call buildPatientData and set renderedUF true when e is truthy and renderedUF is false', () => {
      component['renderedUF'] = false;
      spyOn(component, 'buildPatientData').and.callFake(() => {});
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.buildPatientData).toHaveBeenCalled();
      expect(component['renderedUF']).toBeTrue();
    });

    it('should not call buildPatientData when renderedUF is already true', () => {
      component['renderedUF'] = true;
      spyOn(component, 'buildPatientData').and.callFake(() => {});
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.buildPatientData).not.toHaveBeenCalled();
    });

    it('should not call buildPatientData when e is falsy', () => {
      component['renderedUF'] = false;
      spyOn(component, 'buildPatientData').and.callFake(() => {});
      component.loadUFOnSelect();
      expect(component.buildPatientData).not.toHaveBeenCalled();
    });
  });

  describe('buildPatientData', () => {
    it('should merge patRegForm values into patientData when not inquiry mode', () => {
      component.isInquiryMode = false;
      component.patientData = { OID: 1 } as any;
      component.patRegForm.get('Name').setValue('Test, User');
      spyOn(component as any, 'cleanUpForm').and.callFake(() => {});
      component.buildPatientData();
      expect(component.patientData['Name']).toBe('Test, User');
    });

    it('should not modify patientData when in inquiry mode', () => {
      component.isInquiryMode = true;
      component.patientData = { OID: 1, Name: 'Original' } as any;
      component.buildPatientData();
      expect(component.patientData['Name']).toBe('Original');
    });

    it('should re-enable and re-disable Age and UNVID during build', () => {
      component.isInquiryMode = false;
      component.patRegForm.get('Age').disable();
      component.patRegForm.get('UNVID').disable();
      spyOn(component as any, 'cleanUpForm').and.callFake(() => {});
      component.buildPatientData();
      expect(component.patRegForm.get('Age').disabled).toBeTrue();
      expect(component.patRegForm.get('UNVID').disabled).toBeTrue();
    });

    it('should not re-disable fields that were already enabled', () => {
      component.isInquiryMode = false;
      component.patRegForm.get('Age').enable();
      component.patRegForm.get('UNVID').enable();
      component.patRegForm.get('PreviousPatientName').enable();
      spyOn(component as any, 'cleanUpForm').and.callFake(() => {});
      component.buildPatientData();
      expect(component.patRegForm.get('Age').enabled).toBeTrue();
      expect(component.patRegForm.get('UNVID').enabled).toBeTrue();
      expect(component.patRegForm.get('PreviousPatientName').enabled).toBeTrue();
    });
  });

  describe('resetFormArrays', () => {
    it('should reset all form arrays to single empty row', () => {
      component.resetFormArrays();
      expect((component.patRegForm.get('PatientIDNumbers') as UntypedFormArray).length).toBe(1);
      expect((component.patRegForm.get('Physicians') as UntypedFormArray).length).toBe(1);
      expect((component.patRegForm.get('AdvanceDirective') as UntypedFormArray).length).toBe(1);
      expect((component.patRegForm.get('Contacts') as UntypedFormArray).length).toBe(1);
      expect((component.patRegForm.get('Payer') as UntypedFormArray).length).toBe(1);
      expect((component.patRegForm.get('PreviousPatientName') as UntypedFormArray).length).toBe(1);
    });
  });

  describe('getPatientData', () => {
    it('should set patientData, patientName, hasUNVID and call assignFields on success', () => {
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'setPatReg').and.callFake(() => {});
      component.getPatientData();
      expect(component.patientData).toBeTruthy();
      expect(component.patientName).toBe('Doe, John');
      expect(component.hasUNVID).toBeTrue();
      expect(component['theData'].Hispanic).toBe('Y');
    });

    it('should set Hispanic to N when not Yes', () => {
      registrationServiceMock.getPatientRegistration.and.returnValue(of({
        Data: { OID: 1, Name: 'Test', UNVID: '', Hispanic: 'No', PatientIDNumbers: [], Physicians: [], AdvanceDirective: [], Contacts: [], Payer: [], PreviousPatientName: [], Races: [] },
        ExtScreenData: {},
      }));
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'setPatReg').and.callFake(() => {});
      component.getPatientData();
      expect(component['theData'].Hispanic).toBe('N');
      // Reset mock
      registrationServiceMock.getPatientRegistration.and.returnValue(of({
        Data: { OID: 1, Name: 'Doe, John', UNVID: 'U-123', PatientIDNumbers: [], Physicians: [], AdvanceDirective: [], Contacts: [], Payer: [], PreviousPatientName: [], Races: [], Hispanic: 'Yes' },
        ExtScreenData: {},
      }));
    });

    it('should call handleCriticalError on failure', () => {
      const { throwError } = require('rxjs');
      registrationServiceMock.getPatientRegistration.and.returnValue(throwError(() => new Error('fail')));
      spyOn(component as any, 'handleCriticalError').and.callFake(() => {});
      component.getPatientData();
      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
      registrationServiceMock.getPatientRegistration.and.returnValue(of({
        Data: { OID: 1, Name: 'Doe, John', UNVID: 'U-123', PatientIDNumbers: [], Physicians: [], AdvanceDirective: [], Contacts: [], Payer: [], PreviousPatientName: [], Races: [], Hispanic: 'Yes' },
        ExtScreenData: {},
      }));
    });
  });

  describe('getPatientFromDB', () => {
    it('should set new patient data when patientOID is 0', () => {
      component['patientOID'] = 0;
      patientServiceMock.setPatient.calls.reset();
      component['getPatientFromDB']();
      expect(component.patient.Info.PatientOID).toBe(0);
      expect(component.patient.Info.Name).toBe('New Patient');
      expect(patientServiceMock.setPatient).toHaveBeenCalled();
    });

    it('should call getPatDemo when patientOID > 0 and set patient description with Name and SSN', () => {
      component['patientOID'] = 1;
      component['encounterOID'] = 0;
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component['getPatientFromDB']();
      expect(patientServiceMock.getPatDemo).toHaveBeenCalledWith(1, 0);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ description: 'Doe,  John 123-45-6789' });
    });

    it('should not call setPatient when newPatient is true', () => {
      component['patientOID'] = 1;
      component['encounterOID'] = 0;
      patientServiceMock.setPatient.calls.reset();
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component['getPatientFromDB'](true);
      expect(patientServiceMock.setPatient).not.toHaveBeenCalled();
    });

    it('should handle patient with no SSN', () => {
      patientServiceMock.getPatDemo.and.returnValue(of({ Info: { Name: 'Smith, Jane', PatientOID: 2, EncounterOID: 0 }, PrivacyProfileInfo: {} }));
      component['patientOID'] = 2;
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component['getPatientFromDB']();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ description: 'Smith,  Jane' });
      patientServiceMock.getPatDemo.and.returnValue(of({ Info: { Name: 'Doe, John', PatientOID: 1, EncounterOID: 0, SSN: '123-45-6789' }, PrivacyProfileInfo: {} }));
    });
  });

  describe('setPatReg', () => {
    it('should initialize null arrays to empty arrays', () => {
      component.patientData = {} as any;
      component['setPatReg']();
      expect(component.patientData.AdvanceDirective).toEqual([]);
      expect(component.patientData.Contacts).toEqual([]);
      expect(component.patientData.PatientIDNumbers).toEqual([]);
      expect(component.patientData.Payer).toEqual([]);
      expect(component.patientData.Physicians).toEqual([]);
      expect(component.patientData.PreviousPatientName).toEqual([]);
      expect(component.patientData.Races).toEqual([]);
    });

    it('should preserve existing arrays', () => {
      component.patientData = { Contacts: [{ ContactName: 'Test' }] } as any;
      component['setPatReg']();
      expect(component.patientData.Contacts.length).toBe(1);
    });
  });

  describe('isAlreadyExistingUNVID', () => {
    it('should return early when hasUNVID is true', () => {
      component.hasUNVID = true;
      registrationServiceMock.duplicateUniversalIDCheck.calls.reset();
      component.isAlreadyExistingUNVID();
      expect(registrationServiceMock.duplicateUniversalIDCheck).not.toHaveBeenCalled();
    });

    it('should call duplicateUniversalIDCheck when UNVID has value and does not start with U-', () => {
      component.hasUNVID = false;
      component.patRegForm.get('UNVID').setValue('12345');
      component.patRegForm.get('OID').setValue('1');
      registrationServiceMock.duplicateUniversalIDCheck.calls.reset();
      component.isAlreadyExistingUNVID();
      expect(registrationServiceMock.duplicateUniversalIDCheck).toHaveBeenCalledWith('1', '12345');
    });

    it('should set UNVIDAlreadyExists to true when duplicate found', () => {
      component.hasUNVID = false;
      component.patRegForm.get('UNVID').setValue('12345');
      component.patRegForm.get('OID').setValue('1');
      registrationServiceMock.duplicateUniversalIDCheck.and.returnValue(of('duplicate'));
      component.isAlreadyExistingUNVID();
      expect(component.UNVIDAlreadyExists).toBeTrue();
      registrationServiceMock.duplicateUniversalIDCheck.and.returnValue(of(''));
    });

    it('should set UNVIDAlreadyExists to false when UNVID starts with U-', () => {
      component.hasUNVID = false;
      component.patRegForm.get('UNVID').setValue('U-12345');
      component.UNVIDAlreadyExists = true;
      component.isAlreadyExistingUNVID();
      expect(component.UNVIDAlreadyExists).toBeFalse();
    });

    it('should set UNVIDAlreadyExists to false when UNVID is empty', () => {
      component.hasUNVID = false;
      component.patRegForm.get('UNVID').setValue('');
      component.UNVIDAlreadyExists = true;
      component.isAlreadyExistingUNVID();
      expect(component.UNVIDAlreadyExists).toBeFalse();
    });
  });

  describe('closeAccessLogReg', () => {
    it('should call accessLogAdd when AccessLogSaved is false', () => {
      component['AccessLogSaved'] = false;
      component.patient = { Info: { Name: 'Test' } } as any;
      component['accessLog'] = {} as any;
      component['functionCode'] = 'REG' as any;
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component.closeAccessLogReg();
      expect(component.closeEvent).toBe('Destroy');
      expect((component as any).accessLogAdd).toHaveBeenCalled();
    });

    it('should call accessLogAdd when fromCloseEvent is true even if AccessLogSaved', () => {
      component['AccessLogSaved'] = true;
      component.patient = { Info: { Name: 'Test' } } as any;
      component['accessLog'] = {} as any;
      component['functionCode'] = 'REG' as any;
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component.closeAccessLogReg(true);
      expect((component as any).accessLogAdd).toHaveBeenCalled();
    });

    it('should not call accessLogAdd when AccessLogSaved is true and not from close event', () => {
      component['AccessLogSaved'] = true;
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component.closeAccessLogReg();
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });
  });

  describe('validateForm', () => {
    it('should set documentGenerateSelected, call buildPatientData and saveForm', () => {
      spyOn(component, 'buildPatientData').and.callFake(() => {});
      spyOn(component, 'saveForm').and.callFake(async () => {});
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(component.buildPatientData).toHaveBeenCalled();
      expect(component.saveForm).toHaveBeenCalled();
    });
  });

  describe('documentListToast', () => {
    it('should show warning toast when documentLength is 0', () => {
      component.documentLength = 0;
      toastServiceMock.genericToast.calls.reset();
      component.documentListToast();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'No documents to display', 'No documents have been added to the document list.', 'warning'
      );
    });

    it('should call toggleDocumentSidebar when documentLength > 0', () => {
      component.documentLength = 5;
      spyOn(component, 'toggleDocumentSidebar').and.callFake(() => {});
      component.documentListToast();
      expect(component.toggleDocumentSidebar).toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar', () => {
    it('should return early when sidebar enabled and _Abstract invalid', () => {
      component['sidebarEnabled'] = true;
      component['theForm'] = component.patRegForm;
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.toggleDocumentSidebar();
      // _Abstract doesn't exist so .valid is undefined/falsy
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should toggle document sidebar status when no invalid controls', () => {
      component['sidebarEnabled'] = false;
      component['documentSidebarEnabled'] = false;
      component['theForm'] = component.patRegForm;
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
      component.toggleDocumentSidebar();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should return early when documentSidebarEnabled and documentList is invalid', () => {
      component['sidebarEnabled'] = false;
      component['documentSidebarEnabled'] = true;
      component['theForm'] = component.patRegForm;
      // Add invalid documentList control
      const invalidCtrl = component['fb'].array([]);
      invalidCtrl.setErrors({ invalid: true });
      component.patRegForm.addControl('documentList', invalidCtrl);
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.toggleDocumentSidebar();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe('countOfList', () => {
    it('should call documentCount with provided valueData', () => {
      documentServiceMock.documentCount.calls.reset();
      const testData = { PatientOID: 1 } as any;
      component.countOfList(testData);
      expect(documentServiceMock.documentCount).toHaveBeenCalledWith(testData);
    });

    it('should use this.valueData when no argument provided', () => {
      documentServiceMock.documentCount.calls.reset();
      component['valueData'] = { PatientOID: 5 } as any;
      component.countOfList();
      expect(documentServiceMock.documentCount).toHaveBeenCalledWith({ PatientOID: 5 } as any);
    });
  });

  describe('storageListener', () => {
    it('should call countOfList when event key is doc-updated', () => {
      spyOn(component, 'countOfList').and.callFake(() => {});
      component.storageListener({ key: 'doc-updated' } as StorageEvent);
      expect(component.countOfList).toHaveBeenCalled();
    });

    it('should not call countOfList for other event keys', () => {
      spyOn(component, 'countOfList').and.callFake(() => {});
      component.storageListener({ key: 'other-key' } as StorageEvent);
      expect(component.countOfList).not.toHaveBeenCalled();
    });
  });

  describe('getDataToStore', () => {
    it('should call buildPatientData when functionCode is REG', () => {
      component['functionCode'] = 'REG' as any;
      component['child'] = null;
      spyOn(component, 'buildPatientData').and.callFake(() => {});
      component['getDataToStore']();
      expect(component.buildPatientData).toHaveBeenCalled();
    });

    it('should not call buildPatientData when functionCode is not REG', () => {
      component['functionCode'] = 'REGI' as any;
      component['child'] = null;
      spyOn(component, 'buildPatientData').and.callFake(() => {});
      component['getDataToStore']();
      expect(component.buildPatientData).not.toHaveBeenCalled();
    });

    it('should get userFieldsData from child when child exists', () => {
      component['functionCode'] = 'REGI' as any;
      const mockChild = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ fields: [] }) } as any;
      component['child'] = mockChild;
      const result = component['getDataToStore']();
      expect(mockChild.userFieldsData).toHaveBeenCalled();
      expect(result.extScreenData).toEqual({ fields: [] } as any);
    });

    it('should return RegistrationStorageEntity with all expected fields', () => {
      component['functionCode'] = 'REGI' as any;
      component['child'] = null;
      component.patientName = 'Test Patient';
      component['patientOID'] = 1;
      component.hasUNVID = true;
      const result = component['getDataToStore']();
      expect(result.patientName).toBe('Test Patient');
      expect(result.PatientOID).toBe(1);
      expect(result.hasUNVID).toBeTrue();
      expect(result.functionCode).toBe('REGI');
    });
  });

  describe('navigateToUserFieldsTab', () => {
    it('should activate user fields tab and set invalidTabAndFields when tab found', () => {
      const mockTab = { heading: 'User Fields', active: false };
      component['formTabs'] = { tabs: [{ heading: 'Demographics' }, mockTab] } as any;
      component['renderedUF'] = false;
      component['invalidTabAndFields'] = new Map();
      component['navigateToUserFieldsTab']();
      expect(mockTab.active).toBeTrue();
      expect(component['renderedUF']).toBeTrue();
    });

    it('should do nothing when formTabs is null', () => {
      component['formTabs'] = null;
      expect(() => component['navigateToUserFieldsTab']()).not.toThrow();
    });

    it('should not change renderedUF when already true', () => {
      const mockTab = { heading: 'User Fields', active: false };
      component['formTabs'] = { tabs: [mockTab] } as any;
      component['renderedUF'] = true;
      component['navigateToUserFieldsTab']();
      expect(component['renderedUF']).toBeTrue();
    });

    it('should do nothing when User Fields tab not found', () => {
      component['formTabs'] = { tabs: [{ heading: 'Demographics' }] } as any;
      component['invalidTabAndFields'] = new Map();
      component['navigateToUserFieldsTab']();
      expect(component['invalidTabAndFields'].size).toBe(0);
    });
  });

  describe('ngOnDestroy', () => {
    function setupNgOnDestroy() {
      component['lastDocumentStatus'] = false;
      component.storageKey = 'test_key';
      component['accessLog'] = { GenericID: 0, Action: null, OID: null } as any;
      component['AccessLogSaved'] = true;
      component['finalCleanUpForDocList'] = false;
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      spyOn(component.countEffect, 'destroy').and.callFake(() => {});
    }

    it('should call cleanup operations including countEffect.destroy', () => {
      setupNgOnDestroy();
      component.ngOnDestroy();
      expect(component.countEffect.destroy).toHaveBeenCalled();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should call onClosePillRemoveDocDetails when finalCleanUpForDocList is true', () => {
      setupNgOnDestroy();
      component['finalCleanUpForDocList'] = true;
      spyOn(component as any, 'onClosePillRemoveDocDetails').and.callFake(() => {});
      component.ngOnDestroy();
      expect((component as any).onClosePillRemoveDocDetails).toHaveBeenCalledWith('test_key');
    });
  });

  describe('updateMandatoryFlags', () => {
    it('should update hasMandatoryUserFields when extScreenData and child exist', () => {
      component['extScreenData'] = { RootField: { Fields: [] } } as any;
      component['child'] = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}),
        theForm: component.patRegForm,
      } as any;
      component['hasMandatory'] = false;
      component['navigateToUserFieldsTab'] = jasmine.createSpy();
      component['updateMandatoryFlags']();
      expect(component['child'].userFieldsData).toHaveBeenCalled();
    });

    it('should reset isInvalidUF when no mandatory fields', () => {
      component['extScreenData'] = { RootField: { Fields: [] } } as any;
      component['child'] = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}),
        theForm: component.patRegForm,
      } as any;
      component['hasMandatory'] = false;
      component['hasMandatoryUserFields'] = false;
      component['isInvalidUF'] = true;
      component['updateMandatoryFlags']();
      expect(component['isInvalidUF']).toBeFalse();
    });

    it('should not update when extScreenData is null', () => {
      component['extScreenData'] = null;
      component['child'] = { userFieldsData: jasmine.createSpy() } as any;
      component['updateMandatoryFlags']();
      expect(component['child'].userFieldsData).not.toHaveBeenCalled();
    });
  });

  describe('loadLocalDictionaries', () => {
    it('should load ID types, filter out UNV, set hasFacility, and load all dictionaries', () => {
      registrationServiceMock.getIDTypes.calls.reset();
      dictionaryServiceMock.getDictionaries.calls.reset();
      component['loadLocalDictionaries']();
      expect(registrationServiceMock.getIDTypes).toHaveBeenCalled();
      expect(component['idType']).toBeTruthy();
      expect(dictionaryServiceMock.getDictionaries).toHaveBeenCalled();
      // Verify dictionary assignments from tap callback
      expect(component['facilities']).toBeTruthy();
      expect(component['advanceDirective']).toBeTruthy();
      expect(component['states']).toBeTruthy();
      expect(component['relationship']).toBeTruthy();
      expect(component['contactType']).toBeTruthy();
      expect(component['insPayer']).toBeTruthy();
      expect(component['insStatus']).toBeTruthy();
      expect(component['insGroupId']).toBeTruthy();
      expect(component['insReimbType']).toBeTruthy();
      expect(component['insCoverageOpt']).toBeTruthy();
    });
  });

  describe('getDocumentCount', () => {
    it('should call countOfList and documentCount', () => {
      spyOn(component, 'countOfList').and.callFake(() => {});
      documentServiceMock.documentCount.calls.reset();
      component['valueData'] = { PatientOID: 1 } as any;
      component.getDocumentCount();
      expect(component.countOfList).toHaveBeenCalled();
      expect(documentServiceMock.documentCount).toHaveBeenCalled();
    });
  });

  describe('registerForSidebarDocument', () => {
    it('should subscribe to document sidebar status', () => {
      sidebarCommentServiceMock.getDocumentSidebarStatus.calls.reset();
      component.registerForSidebarDocument();
      expect(sidebarCommentServiceMock.getDocumentSidebarStatus).toHaveBeenCalled();
    });

    it('should set document details when status is true', () => {
      sidebarCommentServiceMock.setDocumentDetails.calls.reset();
      component['patientOID'] = 1;
      component['encounterOID'] = 0;
      component.registerForSidebarDocument();
      documentSidebarStatus$.next(true);
      expect(sidebarCommentServiceMock.setDocumentDetails).toHaveBeenCalled();
      expect(component.documentSidebarEnabled).toBeTrue();
      documentSidebarStatus$.next(false);
    });
  });

  describe('documentListForm', () => {
    it('should create a form group from document data', () => {
      const data = { DocumentOID: 123, Comment: 'test comment', Document: { Name: 'Doc1' }, SentDate: '01/01/2026', SentBy: 'User' } as any;
      const result = component.documentListForm(data, 0);
      expect(result.get('DocumentOID').value).toBe(123);
      expect(result.get('DocumentComment').value).toBe('test comment');
      expect(result.get('DocumentName').value).toBe('Doc1');
    });

    it('should handle null Document gracefully', () => {
      const data = { DocumentOID: 0, Comment: '', Document: null, SentDate: null, SentBy: null } as any;
      const result = component.documentListForm(data, 1);
      expect(result.get('DocumentOID').value).toBe(0);
      expect(result.get('DocumentName').value).toBe('');
    });
  });


  describe('finishSave', () => {
    beforeEach(() => {
      component.patient = { Info: { PatientOID: 1 } } as any;
      component.patientData = { OID: 1, LockID: null } as any;
      component['child'] = null;
      component['theForm'] = component.patRegForm;
    });

    it('should save and call successToast on response', () => {
      spyOn(component as any, 'getPatientFromDB').and.callFake(() => {});
      spyOn(component as any, 'accessLogApi').and.callFake(() => {});
      spyOn(component as any, 'loadTheData').and.callFake(() => {});
      spyOn(component as any, 'rewriteURL').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      toastServiceMock.successToast.calls.reset();
      component.finishSave(false);
      expect(toastServiceMock.successToast).toHaveBeenCalled();
      expect((component as any).loadTheData).toHaveBeenCalled();
    });

    it('should navigate away when saveAndCloseStatus is true', () => {
      spyOn(component as any, 'getPatientFromDB').and.callFake(() => {});
      spyOn(component as any, 'accessLogApi').and.callFake(() => {});
      spyOn(component as any, 'cleanupPage').and.callFake(() => {});
      spyOn(component as any, 'getReturnRoute').and.returnValue('/home');
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.finishSave(true);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should call accessLogAdd for new patient (OID === 0)', () => {
      component.patientData.OID = 0;
      component.patient = { Info: { PatientOID: 0 } } as any;
      component['accessLog'] = { PatientOID: 0 } as any;
      spyOn(component as any, 'getPatientFromDB').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      spyOn(component as any, 'loadTheData').and.callFake(() => {});
      spyOn(component as any, 'rewriteURL').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component['functionCode'] = 'REG' as any;
      component.finishSave(false);
      expect((component as any).accessLogAdd).toHaveBeenCalled();
      expect(component['AccessLogSaved']).toBeTrue();
    });

    it('should call accessLogApi for existing patient (OID !== 0)', () => {
      component.patientData.OID = 5;
      spyOn(component as any, 'getPatientFromDB').and.callFake(() => {});
      spyOn(component as any, 'accessLogApi').and.callFake(() => {});
      spyOn(component as any, 'loadTheData').and.callFake(() => {});
      spyOn(component as any, 'rewriteURL').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.finishSave(false);
      expect((component as any).accessLogApi).toHaveBeenCalled();
    });

    it('should get userFieldsData from child when child exists', () => {
      const mockChild = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ fields: [] }),
        theForm: { markAsPristine: jasmine.createSpy() },
      } as any;
      component['child'] = mockChild;
      spyOn(component as any, 'getPatientFromDB').and.callFake(() => {});
      spyOn(component as any, 'accessLogApi').and.callFake(() => {});
      spyOn(component as any, 'loadTheData').and.callFake(() => {});
      spyOn(component as any, 'rewriteURL').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.finishSave(false);
      expect(mockChild.userFieldsData).toHaveBeenCalled();
      expect(coreServiceMock.cleanupSecureCommentsFrom).toHaveBeenCalled();
    });

    it('should handle documentGenerateSelected singleDocument', () => {
      component.documentGenerateSelected = 'singleDocument';
      component['generateDocumentsComponent'] = { loadSingleDocument: jasmine.createSpy(), loadGroupDocument: jasmine.createSpy() } as any;
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.finishSave(false);
      expect(component['generateDocumentsComponent'].loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should handle documentGenerateSelected groupDocument', () => {
      component.documentGenerateSelected = 'groupDocument';
      component['generateDocumentsComponent'] = { loadSingleDocument: jasmine.createSpy(), loadGroupDocument: jasmine.createSpy() } as any;
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.finishSave(false);
      expect(component['generateDocumentsComponent'].loadGroupDocument).toHaveBeenCalled();
    });

    it('should handle null/falsy response from save', () => {
      registrationServiceMock.savePatientRegistration.and.returnValue(of(null));
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      toastServiceMock.successToast.calls.reset();
      component.finishSave(false);
      expect(toastServiceMock.successToast).not.toHaveBeenCalled();
      registrationServiceMock.savePatientRegistration.and.returnValue(of(1));
    });

    it('should call handleError on save failure', () => {
      const { throwError } = require('rxjs');
      registrationServiceMock.savePatientRegistration.and.returnValue(throwError(() => new Error('save fail')));
      spyOn(component as any, 'handleError').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.finishSave(false);
      expect((component as any).handleError).toHaveBeenCalled();
      registrationServiceMock.savePatientRegistration.and.returnValue(of(1));
    });
  });

  describe('rewriteURL', () => {
    it('should update URL segments and open items', () => {
      component['patientOID'] = 99;
      component['functionCode'] = 'REG' as any;
      component['footerItemIndex'] = 0;
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component['rewriteURL']();
      expect(routerMock.parseUrl).toHaveBeenCalled();
      expect(locationMock.go).toHaveBeenCalled();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ componentKey: 'REG|99' });
    });
  });

  describe('extractFiles', () => {
    it('should extract file OID and Name from nested structures', () => {
      const files = [
        { File: { File: { OID: 1, Name: 'file1.pdf' } } },
        { File: { OID: 2, Name: 'file2.pdf' } },
        { OID: 3, Name: 'file3.pdf' },
      ];
      const result = component['extractFiles'](files);
      expect(result.length).toBe(3);
      expect(result[0].File.OID).toBe(1);
      expect(result[1].File.OID).toBe(2);
      expect(result[2].File.OID).toBe(3);
    });

    it('should filter out items with OID 0 or missing', () => {
      const files = [
        { File: { OID: 0, Name: 'none' } },
        { OID: 0, Name: 'none' },
      ];
      const result = component['extractFiles'](files);
      expect(result.length).toBe(0);
    });
  });

  describe('accessLogApi', () => {
    it('should call addAuditLog with correct action and default null oid', () => {
      component['accessLog'] = { Action: null, OID: null } as any;
      accessLogServiceMock.addAuditLog.calls.reset();
      component['accessLogApi']('Access');
      expect(component['accessLog'].Action).toBe('Access');
      expect(component['accessLog'].OID).toBeNull();
      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
    });

    it('should set oid when provided', () => {
      component['accessLog'] = { Action: null, OID: null } as any;
      component['accessLogApi']('Modify', 5);
      expect(component['accessLog'].OID).toBe(5);
    });
  });

  describe('cleanUpForm', () => {
    it('should call clearEmpty for all patient data arrays', () => {
      component.patientData = {
        PatientIDNumbers: [], Races: [], Physicians: [],
        AdvanceDirective: [], Contacts: [], Payer: [], PreviousPatientName: [],
      } as any;
      spyOn(component as any, 'clearEmpty').and.callFake(() => {});
      component['cleanUpForm']();
      expect((component as any).clearEmpty).toHaveBeenCalledTimes(7);
    });
  });


  describe('initializePageTracking - not from storage', () => {
    it('should set functionCode and patientOID from params and call getPatientData', () => {
      openItemsServiceMock.getOrInitializePill.and.returnValue(false);
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'getPatientData').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.initializePageTracking({ FunctionCode: 'REG', PatientOID: '5' });
      expect(component['functionCode']).toBe('REG');
      expect(component['patientOID'] as any).toBe('5');
      expect(component.getPatientData).toHaveBeenCalled();
    });

    it('should default functionCode to REG and patientOID to 0 when params missing', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'getPatientData').and.callFake(() => {});
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.initializePageTracking({});
      expect(component['functionCode']).toBe('REG');
      expect(component['patientOID']).toBe(0);
    });

  });

  describe('processSessionStorageData', () => {
    it('should parse session storage data and call documentCMDocListSet', () => {
      component.storageKey = 'test_docList';
      const mockData = { '123': { DocumentComment: 'test', Files: [{ OID: 1, Name: 'file.pdf' }] } };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockData));
      coreServiceMock.documentCMDocListSet.calls.reset();
      component['processSessionStorageData']();
      expect(coreServiceMock.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should handle null session storage data', () => {
      component.storageKey = 'test_docList';
      spyOn(sessionStorage, 'getItem').and.returnValue(null);
      coreServiceMock.documentCMDocListSet.calls.reset();
      component['processSessionStorageData']();
      expect(coreServiceMock.documentCMDocListSet).not.toHaveBeenCalled();
    });

    it('should skip expandedDocumentOID entry', () => {
      component.storageKey = 'test_docList';
      const mockData = { expandedDocumentOID: '5', '123': { DocumentComment: 'test', Files: [] } };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockData));
      coreServiceMock.documentCMDocListSet.calls.reset();
      component['processSessionStorageData']();
      expect(coreServiceMock.documentCMDocListSet).toHaveBeenCalledTimes(1);
    });

    it('should extract files when Files array has data', () => {
      component.storageKey = 'test_docList';
      const mockData = { '123': { DocumentComment: 'test', Files: [{ File: { OID: 1, Name: 'file.pdf' } }] } };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockData));
      coreServiceMock.documentCMDocListSet.calls.reset();
      component['processSessionStorageData']();
      expect(coreServiceMock.documentCMDocListSet).toHaveBeenCalledTimes(1);
    });

    it('should handle null DocumentComment', () => {
      component.storageKey = 'test_docList';
      const mockData = { '123': { DocumentComment: null, Files: null } };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockData));
      coreServiceMock.documentCMDocListSet.calls.reset();
      component['processSessionStorageData']();
      expect(coreServiceMock.documentCMDocListSet).toHaveBeenCalledTimes(1);
    });
  });

  describe('documentListSave', () => {
    it('should not do anything when documentList is empty', () => {
      component['theForm'] = component.patRegForm;
      component.patRegForm.addControl('documentList', component['fb'].array([]));
      coreServiceMock.documentCMDocListSet.calls.reset();
      component['documentListSave']();
      expect(coreServiceMock.documentCMDocListSet).not.toHaveBeenCalled();
    });

    it('should call documentCMDocListSet for dirty/touched documents', () => {
      component['theForm'] = component.patRegForm;
      const docGroup = component['fb'].group({
        DocumentOID: [123],
        DocumentComment: ['test comment'],
        DocumentName: ['Doc1'],
        Files: component['fb'].array([]),
        SentDate: ['01/01/2026'],
        SentBy: ['User'],
      });
      docGroup.get('DocumentComment').markAsDirty();
      if (!component.patRegForm.get('documentList')) {
        component.patRegForm.addControl('documentList', component['fb'].array([docGroup]));
      } else {
        (component.patRegForm.get('documentList') as UntypedFormArray).push(docGroup);
      }
      coreServiceMock.documentCMDocListSet.calls.reset();
      component['documentListSave']();
      expect(coreServiceMock.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    beforeEach(() => {
      jasmine.clock().install();
    });
    afterEach(() => {
      jasmine.clock().uninstall();
    });

    it('should call super.ngAfterViewInit and registerForSidebarDocument', () => {
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => {});
      component.ngAfterViewInit();
      expect(component.registerForSidebarDocument).toHaveBeenCalled();
    });

    it('should reset and re-enable document sidebar when documentSidebarEnabled is true', () => {
      component['documentSidebarEnabled'] = true;
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => {});
      sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
      component.ngAfterViewInit();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      jasmine.clock().tick(500);
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.registerForSidebarDocument).toHaveBeenCalledTimes(2);
    });
  });

  describe('afterUserFieldsLoaded', () => {
    beforeEach(() => {
      jasmine.clock().install();
      component.patientData = {
        PatientIDNumbers: [{ Facility: { OID: 1, Code: 'F', Name: 'Fac' }, PatientIDNumber: '123', PatientIDType: { OID: 2, Code: 'MRN', Name: 'MRN' } }],
        Physicians: [{ Physicians: { OID: 1, Code: 'P', Name: 'Dr' }, PrimaryPhysicianFlag: 'Y' }],
        AdvanceDirective: [{ AdvanceDirective: { OID: 1 }, Designee: 'D', DocumentLocation: 'L' }],
        Contacts: [{ ContactName: 'C', ContactType: { OID: 1 }, Relationship: { OID: 1 } }],
        Payer: [{ Payer: { OID: 1 }, Status: { OID: 1 } }],
        PreviousPatientName: [],
        Races: [],
        Name: 'Doe,John',
      } as any;
      component['theData'] = component.patientData;
      component.hasFacility = [{ OID: 2, YN: 1 }] as any;
      component.hasUNVID = false;
      component.navParams = null;
      component.isDirty = false;
      component['accessLog'] = {} as any;
      component.patient = { Info: { Name: 'Test' } } as any;
      spyOn(component as any, 'setInquiryMode').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
    });

    afterEach(() => {
      jasmine.clock().uninstall();
    });

    it('should build form arrays, patch values, disable Age, call setFormStatus, and execute setTimeout callback', () => {
      component['afterUserFieldsLoaded']();
      jasmine.clock().tick(1);
      const patIdArr = component.patRegForm.get('PatientIDNumbers') as UntypedFormArray;
      const phyArr = component.patRegForm.get('Physicians') as UntypedFormArray;
      const advArr = component.patRegForm.get('AdvanceDirective') as UntypedFormArray;
      const conArr = component.patRegForm.get('Contacts') as UntypedFormArray;
      const payArr = component.patRegForm.get('Payer') as UntypedFormArray;
      expect(patIdArr.length).toBe(2);
      expect(phyArr.length).toBe(2);
      expect(advArr.length).toBe(2);
      expect(conArr.length).toBe(2);
      expect(payArr.length).toBe(2);
      expect(component.patRegForm.get('Age').disabled).toBeTrue();
      expect((component as any).accessLogAdd).toHaveBeenCalled();
    });

    it('should disable UNVID when hasUNVID is true and apply navParams', () => {
      component.hasUNVID = true;
      component.navParams = { firstName: 'Jane', lastName: 'Smith' };
      component['afterUserFieldsLoaded']();
      jasmine.clock().tick(1);
      expect(component.patRegForm.get('UNVID').disabled).toBeTrue();
      expect(component.patRegForm.get('Name').value).toContain('Smith');
    });

    it('should not call accessLogAdd when fromStorage is true', () => {
      component['afterUserFieldsLoaded'](true);
      jasmine.clock().tick(1);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    it('should set validation display when hasMandatory is true', () => {
      component['hasMandatory'] = true;
      rulesServiceMock.setValidationDisplayStatus.calls.reset();
      component['afterUserFieldsLoaded']();
      jasmine.clock().tick(1);
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(true);
    });
  });

  describe('onAssignedField', () => {
    it('should call setInquiryMode with correct parameters', () => {
      component.patientData = {} as any;
      spyOn(component as any, 'setInquiryMode').and.callFake(() => {});
      component['onAssignedField']();
      expect((component as any).setInquiryMode).toHaveBeenCalledWith(
        component.patientData, 'REGI', 'REG', component.patRegForm, 'Patient Registration - Read-Only', component.gridData
      );
    });
  });

  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => {});
      spyOn(component, 'initializePageTracking').and.callFake(() => {});
      spyOn(component, 'countOfList').and.callFake(() => {});
      spyOn(component as any, 'getPatientFromDB').and.callFake(() => {});
    });

    it('should initialize component properties, call loadLocalDictionaries and initializePageTracking', () => {
      component.ngOnInit();
      expect(component['functionCode']).toBe('REG');
      expect(component['patientOID']).toBe(1);
      expect(component['encounterOID']).toBe(0);
      expect(coreServiceMock.setCommonCodes).toHaveBeenCalled();
      expect(spinnerMock.show).toHaveBeenCalled();
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(false);
      expect((component as any).loadLocalDictionaries).toHaveBeenCalled();
      expect(component.initializePageTracking).toHaveBeenCalled();
      expect(component.patRegForm.get('documentList')).toBeTruthy();
      expect(component['valueData']).toBeTruthy();
      expect(component.countOfList).toHaveBeenCalled();
    });

    it('should set navParams when stateNavParams has navParams', () => {
      locationMock.getState.and.returnValue({ navParams: { firstName: 'Jane', lastName: 'Smith' } });
      component.ngOnInit();
      expect(component.navParams).toEqual({ firstName: 'Jane', lastName: 'Smith' });
      locationMock.getState.and.returnValue({});
    });

    it('should call getEditFromView when functionCode ends with I', () => {
      // Override route params to return REGI
      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.paramMap, 'get').and.callFake((key: string) => {
        if (key === 'FunctionCode') return 'REGI';
        if (key === 'PatientOID') return '1';
        if (key === 'EpisodeOID') return '0';
        if (key === 'EncounterOID') return '0';
        if (key === 'UserOID') return '1';
        return null;
      });
      authenticationServiceMock.cmFunctions.getEditFromView.calls.reset();
      component.ngOnInit();
      expect(authenticationServiceMock.cmFunctions.getEditFromView).toHaveBeenCalledWith('REGI');
    });
  });

  describe('initializePageTracking - from storage', () => {
    beforeEach(() => {
      jasmine.clock().install();
    });
    afterEach(() => {
      jasmine.clock().uninstall();
    });

    it('should restore all stored data and call assignFields via setTimeout', () => {
      const storedData = {
        functionCode: 'REG', PatientOID: 5, patientName: 'Stored Patient',
        patientData: { OID: 5, Name: 'Stored' }, hasUNVID: true, extScreenData: null,
        submittedInvalid: false, accessLogID: 10, demographicsTabBtnClicked: true,
        physiciansTabBtnClicked: false, directivesTabBtnClicked: false,
        insuranceTabBtnClicked: false, contactsTabBtnClicked: false,
        isContactDependentGridExpanded: true, isInsuranceDependentGridExpanded: true,
        invalidTabAndFields: new Map(), hasMandatoryField: false,
        isInvalidUf: false, hasMandatoryUserFieldsRules: false, isInvalidDocSidebar: false,
        isDirty: false, patient: { Info: { Name: 'Stored, Patient', PatientOID: 5, SSN: '999-99-9999' } },
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(storedData as any);
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      component.initializePageTracking({ FunctionCode: 'REG', PatientOID: '5' });
      jasmine.clock().tick(20);
      expect(component['functionCode']).toBe('REG');
      expect(component['patientOID']).toBe(5);
      expect(component.patientName).toBe('Stored Patient');
      expect(component.hasUNVID).toBeTrue();
      expect(component.demographicsTabBtnClicked).toBeTrue();
      expect(patientServiceMock.setPatient).toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalled();
    });

    it('should set isInvalidUF true when hasMandatoryUserFieldsRules is true and handle null patient', () => {
      const storedData = {
        functionCode: 'REG', PatientOID: 5, patientName: 'Test', patientData: {},
        hasUNVID: false, extScreenData: null, submittedInvalid: false, accessLogID: 0,
        demographicsTabBtnClicked: false, physiciansTabBtnClicked: false,
        directivesTabBtnClicked: false, insuranceTabBtnClicked: false, contactsTabBtnClicked: false,
        isContactDependentGridExpanded: true, isInsuranceDependentGridExpanded: true,
        invalidTabAndFields: new Map(), hasMandatoryField: false,
        isInvalidUf: false, hasMandatoryUserFieldsRules: true, isInvalidDocSidebar: false,
        isDirty: false, patient: null,
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(storedData as any);
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      component.initializePageTracking({ FunctionCode: 'REG', PatientOID: '5' });
      jasmine.clock().tick(20);
      expect(component['isInvalidUF']).toBeTrue();
      expect(component['hasMandatoryUserFields']).toBeTrue();
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => {});
      spyOn(component, 'buildPatientData').and.callFake(() => {});
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => {});
      spyOn(component as any, 'documentListSave').and.callFake(() => {});
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      spyOn(component, 'finishSave').and.callFake(() => {});
      component['renderedUF'] = true;
      component['child'] = null;
      component['extScreenData'] = null;
      component['isLoading'] = false;
    });

    it('should call finishSave when form is valid and no invalid IDs', async () => {
      component.patRegForm.get('Name').clearValidators();
      component.patRegForm.get('Name').setValue('Test,User');
      component.patRegForm.get('UNVID').clearValidators();
      component.patRegForm.get('DOB').clearValidators();
      component.patRegForm.get('Sex').clearValidators();
      component.patRegForm.get('DOB').setValue('01/01/2000');
      component.patRegForm.get('Sex').setValue('M');
      component.patRegForm.updateValueAndValidity();
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      await component.saveForm();
      expect(component.finishSave).toHaveBeenCalledWith(false);
    });

    it('should call processInvalidSave when form is invalid', async () => {
      component.patRegForm.get('Name').setValue('');
      component.patRegForm.get('Name').updateValueAndValidity();
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      await component.saveForm();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });


    it('should set saveOnly to null when saveAndCloseStatus is true', async () => {
      component.patRegForm.get('Name').clearValidators();
      component.patRegForm.get('Name').setValue('Test,User');
      component.patRegForm.get('UNVID').clearValidators();
      component.patRegForm.get('DOB').clearValidators();
      component.patRegForm.get('Sex').clearValidators();
      component.patRegForm.get('DOB').setValue('01/01/2000');
      component.patRegForm.get('Sex').setValue('M');
      component.patRegForm.updateValueAndValidity();
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      await component.saveForm(true);
      expect(component['saveOnly']).toBeNull();
      expect(component.finishSave).toHaveBeenCalledWith(true);
    });

    it('should call processSetValueRules when extScreenData exists and UF not rendered', async () => {
      component['renderedUF'] = false;
      component['extScreenData'] = { RootField: { Fields: [] } } as any;
      component.patRegForm.get('Name').clearValidators();
      component.patRegForm.get('Name').setValue('Test,User');
      component.patRegForm.get('UNVID').clearValidators();
      component.patRegForm.get('DOB').clearValidators();
      component.patRegForm.get('Sex').clearValidators();
      component.patRegForm.get('DOB').setValue('01/01/2000');
      component.patRegForm.get('Sex').setValue('M');
      component.patRegForm.updateValueAndValidity();
      rulesServiceMock.processSetValueRules.calls.reset();
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      await component.saveForm();
      expect(rulesServiceMock.processSetValueRules).toHaveBeenCalled();
    });

    it('should filter out Blocked SSN from validation results', async () => {
      component.patRegForm.get('Name').clearValidators();
      component.patRegForm.get('Name').setValue('Test,User');
      component.patRegForm.get('UNVID').clearValidators();
      component.patRegForm.get('DOB').clearValidators();
      component.patRegForm.get('Sex').clearValidators();
      component.patRegForm.get('DOB').setValue('01/01/2000');
      component.patRegForm.get('Sex').setValue('M');
      component.patRegForm.updateValueAndValidity();
      registrationServiceMock.getIdValidation.and.returnValue(of([
        { PatientIDNumber: '<Blocked>', Valid: 'error' },
        { PatientIDNumber: '123', Valid: '' },
      ]));
      await component.saveForm();
      expect(component.finishSave).toHaveBeenCalled();
    });
  });

  describe('validateTab - branch coverage', () => {
    it('should return invalidTab when submittedInvalid is true and active tab has invalid controls', () => {
      component['submittedInvalid'] = true;
      component['activeTabHeading'] = 'Demographics';
      component['tabReference'] = { ByField: {}, ByTab: { Demographics: ['Name', 'DOB'] } };
      component.patRegForm.get('Name').setValue('');
      component.patRegForm.get('Name').updateValueAndValidity();
      const result = component.validateTab()();
      expect(result).toEqual({ invalidTab: 'Demographics' });
    });
  });
});
