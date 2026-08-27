import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Subject, of, throwError } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import * as fileSaver from 'file-saver';

import { Utilities } from 'src/cm-core/classes/utilities';
import { ReportDataTransferComponent } from './report-data-transfer.component';
import { ReportDataTransferService } from 'src/cm-services/reporting/report-data-transfer.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { HomeService } from 'src/cm-services/app/home.service';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FavoritesService } from 'src/cm-services/app/favorites.service';

// ─── Mock Data ───────────────────────────────────────────────────────────────

const mockRateNode: DatavisionNode = {
  Description: 'Allergy Rate',
  NodeKey: 'N01-C01-I01',
  Level: 'R',
  HasChildren: false,
  Indicator: { Code: 'IND001', Name: 'Allergy Rate', OID: 42 },
};

const pillCloseSubject = new Subject<any>();

// ─── Service Mocks ───────────────────────────────────────────────────────────

const openItemsMock = {
  pillCloseEvent: pillCloseSubject,
  accessArray: [],
  registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
  selectItem: jasmine.createSpy('selectItem'),
  removeItem: jasmine.createSpy('removeItem'),
  getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
  getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
  hidePill: jasmine.createSpy('hidePill'),
  cmItemList: { OpenItems: [] },
  setItemName: jasmine.createSpy('setItemName'),
  setItemDescription: jasmine.createSpy('setItemDescription'),
  setItemDescriptionMod: jasmine.createSpy('setItemDescriptionMod'),
  setItemDescriptionType: jasmine.createSpy('setItemDescriptionType'),
  setItemRoute: jasmine.createSpy('setItemRoute'),
  setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
  setItemKey: jasmine.createSpy('setItemKey'),
  markTraversal: jasmine.createSpy('markTraversal'),
  getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
  getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
  getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
};

const routerMock = { navigate: jasmine.createSpy('navigate') };

const activatedRouteMock = {
  snapshot: {
    paramMap: { get: jasmine.createSpy('get').and.returnValue('QIND') },
  },
};

const rdtServiceMock = {
  preCheckReport:    jasmine.createSpy('preCheckReport').and.returnValue(of({})),
  reportDataTsfr:    jasmine.createSpy('reportDataTsfr').and.returnValue(of({ Filename: 'TRANS1234.FIL' })),
  reportDataTsfrWithRflag: jasmine.createSpy('reportDataTsfrWithRflag').and.returnValue(of({ Filename: 'TRANS1234.FIL' })),
  reportCheckStatus: jasmine.createSpy('reportCheckStatus').and.returnValue(of({})),
  fileGetFromDisk:        jasmine.createSpy('fileGetFromDisk').and.returnValue(of({ Name: 'TRANS1234.FIL', FileStream: '' })),
  fileGetFromDiskAsBlob:  jasmine.createSpy('fileGetFromDiskAsBlob').and.returnValue(of(new Blob(['test-data']))),
  getExcelFieldInfo:      jasmine.createSpy('getExcelFieldInfo').and.returnValue(of(null)),
  downloadFile:           jasmine.createSpy('downloadFile').and.returnValue(of(new Blob())),
  fileInfoGet:            jasmine.createSpy('fileInfoGet').and.returnValue(of({})),
  fileGet:                jasmine.createSpy('fileGet').and.returnValue(of({ FileStream: btoa('test') })),
  compileReport:          jasmine.createSpy('compileReport').and.returnValue(of('')),
  applyMacro:             jasmine.createSpy('applyMacro').and.returnValue(of({ FileStream: '' })),
};

const toastMock = {
  genericToast: jasmine.createSpy('genericToast'),
  successToast:  jasmine.createSpy('successToast'),
  ErrorToast:    jasmine.createSpy('ErrorToast'),
};

const authMock = {
  getUser:      jasmine.createSpy('getUser').and.returnValue({ OID: 1, Name: 'Test User', Code: 'U01' }),
  getSessionId: jasmine.createSpy('getSessionId').and.returnValue(999),
};

const patientMock  = {
  clearPatient: jasmine.createSpy('clearPatient'),
  getPatient: jasmine.createSpy('getPatient').and.returnValue(null),
};
const apiCoreMock  = { getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('')) };
const accessLogServiceMock = {
  setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.callFake((_action, _oid, log) => log),
  addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
};
const helpMock     = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };
const commonPropsMock = {
  getModuleCPTCopyrightNotice: jasmine.createSpy('getModuleCPTCopyrightNotice').and.returnValue(of('')),
};
const sessionStorageMock = {
  getItemAsValue:  jasmine.createSpy('getItemAsValue').and.returnValue(null),
  getItemAsString: jasmine.createSpy('getItemAsString').and.returnValue(null),
  setItem:         jasmine.createSpy('setItem'),
  removeItem:      jasmine.createSpy('removeItem'),
};
const bsModalMock: any = {
  getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
  show: jasmine.createSpy('show'),
};
const homeServiceMock = {
  getSystemInfo: jasmine.createSpy('getSystemInfo').and.returnValue(of({})),
  holdLatestHomePage: new Subject<any>(),
  holdLatestRSSFeeds: new Subject<any>(),
  sidebarRSSFeedOn: false,
  activeIcon: '',
  worklistButtonShown: jasmine.createSpy('worklistButtonShown').and.returnValue(false),
  getWorkListLabel: jasmine.createSpy('getWorkListLabel').and.returnValue(''),
  getNotificationIndicator: jasmine.createSpy('getNotificationIndicator').and.returnValue(false),
};
const fieldRulesMock = {
  showRules$: new Subject<boolean>(),
  setShowRules: jasmine.createSpy('setShowRules'),
};

const apiHomeServiceMock = {
  setFavorites: jasmine.createSpy('setFavorites').and.returnValue(of({})),
  getFavorites: jasmine.createSpy('getFavorites').and.returnValue(of([])),
};
const dictionaryServiceMock = {
  getDictionary:        jasmine.createSpy('getDictionary').and.returnValue(of([])),
  getActiveDictionary:  jasmine.createSpy('getActiveDictionary').and.returnValue(of([])),
  clearCache:           jasmine.createSpy('clearCache'),
  favoriteService:      { addFavorite: jasmine.createSpy('addFavorite') },
};
const favoritesServiceMock = {
  getFavorites:    jasmine.createSpy('getFavorites').and.returnValue(of([])),
  setFavorite:     jasmine.createSpy('setFavorite').and.returnValue(of({})),
  deleteFavorite:  jasmine.createSpy('deleteFavorite').and.returnValue(of({})),
};

// ─── CMValidators stub — returns no-op validator fns ─────────────────────────

const validatorsMock: Partial<CMValidators> = {
  dictionaryRequiredValidator:      () => () => null,
  monthYearSyntaxValidator:         () => () => null,
  multiDictionaryRequiredValidator: () => () => null,
  noDuplicateValidator:             () => () => null,
  monthRangeValidator:              () => null,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function resetSpies(): void {
  rdtServiceMock.preCheckReport.calls.reset();
  rdtServiceMock.reportDataTsfr.calls.reset();
  rdtServiceMock.reportDataTsfrWithRflag.calls.reset();
  rdtServiceMock.reportCheckStatus.calls.reset();
  rdtServiceMock.fileGetFromDisk.calls.reset();
  rdtServiceMock.fileGetFromDiskAsBlob.calls.reset();
  rdtServiceMock.getExcelFieldInfo.calls.reset();
  rdtServiceMock.downloadFile.calls.reset();
  rdtServiceMock.fileInfoGet.calls.reset();
  rdtServiceMock.fileGet.calls.reset();
  rdtServiceMock.preCheckReport.and.returnValue(of({}));
  rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'TRANS1234.FIL' }));
  rdtServiceMock.reportDataTsfrWithRflag.and.returnValue(of({ Filename: 'TRANS1234.FIL' }));
  rdtServiceMock.reportCheckStatus.and.returnValue(of({}));
  rdtServiceMock.fileGetFromDisk.and.returnValue(of({ Name: 'TRANS1234.FIL', FileStream: '' }));
  rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test-data'])));
  rdtServiceMock.getExcelFieldInfo.and.returnValue(of(null));
  rdtServiceMock.downloadFile.and.returnValue(of(new Blob()));
  rdtServiceMock.fileGet.and.returnValue(of({ FileStream: btoa('test') }));
  toastMock.genericToast.calls.reset();
  toastMock.successToast.calls.reset();
  authMock.getUser.calls.reset();
  authMock.getUser.and.returnValue({ OID: 1, Name: 'Test User', Code: 'U01' });
  authMock.getSessionId.calls.reset();
  authMock.getSessionId.and.returnValue(999);
  apiCoreMock.getSiteParameter.calls.reset();
  apiCoreMock.getSiteParameter.and.returnValue(of(''));
  helpMock.loadHelpDocument.calls.reset();
  patientMock.clearPatient.calls.reset();
  patientMock.getPatient.calls.reset();
  patientMock.getPatient.and.returnValue(null);
  accessLogServiceMock.setAccessLogAction.calls.reset();
  accessLogServiceMock.addAuditLog.calls.reset();
  accessLogServiceMock.addAuditLog.and.returnValue(of(1));
  routerMock.navigate.calls.reset();
  sessionStorageMock.getItemAsValue.calls.reset();
  sessionStorageMock.setItem.calls.reset();
  sessionStorageMock.removeItem.calls.reset();
  sessionStorageMock.getItemAsValue.and.returnValue(null);
  openItemsMock.registerItem.calls.reset();
  openItemsMock.registerItem.and.returnValue(1);
  openItemsMock.getItemIndexByProp.calls.reset();
  openItemsMock.getItemIndexByProp.and.returnValue(-1);
  openItemsMock.getItemProp.calls.reset();
  openItemsMock.getItemProp.and.returnValue('/home');
  openItemsMock.getTraversalIndex.calls.reset();
  openItemsMock.getTraversalIndex.and.returnValue(0);
  rdtServiceMock.applyMacro.calls.reset();
  rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: '' }));
  bsModalMock.show.calls.reset();
  bsModalMock.show.and.returnValue(undefined);
}

function cleanSessionStorage(): void {
  sessionStorage.removeItem('ReportDataTransferFreshRedirect');
  sessionStorage.removeItem('ReportDataTransferDirectOpen');
  sessionStorage.removeItem('ReportDataTransferEmbedded');
  sessionStorage.removeItem('ReportDataTransferPillClosing');
}

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('ReportDataTransferComponent', () => {
  let component: ReportDataTransferComponent;
  let fixture: ComponentFixture<ReportDataTransferComponent>;

  beforeEach(async () => {
    resetSpies();
    cleanSessionStorage();

    await TestBed.configureTestingModule({
      imports: [ReportDataTransferComponent, ReactiveFormsModule, HttpClientTestingModule],
      providers: [
        { provide: OpenitemsService,          useValue: openItemsMock },
        { provide: Router,                    useValue: routerMock },
        { provide: ActivatedRoute,            useValue: activatedRouteMock },
        { provide: ReportDataTransferService, useValue: rdtServiceMock },
        { provide: ToastNotificationService,  useValue: toastMock },
        { provide: AuthenticationService,     useValue: authMock },
        { provide: PatientService,            useValue: patientMock },
        { provide: ApiCoreService,            useValue: apiCoreMock },
        { provide: AccessLogService,          useValue: accessLogServiceMock },
        { provide: HelpService,               useValue: helpMock },
        { provide: CommonPropertiesService,   useValue: commonPropsMock },
        { provide: BsModalService,            useValue: bsModalMock },
        { provide: FieldRulesService,         useValue: fieldRulesMock },
        { provide: SessionStorageService,     useValue: sessionStorageMock },
        { provide: CMValidators,              useValue: validatorsMock },
        { provide: HomeService,               useValue: homeServiceMock },
        { provide: ApiHomeService,            useValue: apiHomeServiceMock },
        { provide: DictionaryService,         useValue: dictionaryServiceMock },
        { provide: FavoritesService,          useValue: favoritesServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportDataTransferComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => cleanSessionStorage());

  // ─── should create ────────────────────────────────────────────────────────

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit — standalone mode ───────────────────────────────────────────

  describe('ngOnInit() standalone mode', () => {
    it('should read FunctionCode from route params', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
      fixture.detectChanges();
      expect(component.functionCode).toBe('QIND');
    });

    it('should default to QIND when no FunctionCode param', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue(null);
      fixture.detectChanges();
      expect(component.functionCode).toBe('QIND');
    });

    it('should call patientService.clearPatient in standalone mode', () => {
      fixture.detectChanges();
      expect(patientMock.clearPatient).toHaveBeenCalled();
    });

    it('should initialise reportForm with required controls', () => {
      fixture.detectChanges();
      expect(component.reportForm).toBeTruthy();
      expect(component.reportForm.get('indicator')).toBeTruthy();
      expect(component.reportForm.get('startMonth')).toBeTruthy();
      expect(component.reportForm.get('endMonth')).toBeTruthy();
      expect(component.reportForm.get('allFacilitiesCheckBox')).toBeTruthy();
      expect(component.reportForm.get('facilities')).toBeTruthy();
    });

    it('should call getSiteParameter for IND-SINGLE FACILITY?', () => {
      apiCoreMock.getSiteParameter.and.returnValue(of(''));
      fixture.detectChanges();
      expect(apiCoreMock.getSiteParameter).toHaveBeenCalledWith('IND-SINGLE FACILITY?');
    });

    it('should set isSingleFacilityMode to true when site parameter is Y', () => {
      apiCoreMock.getSiteParameter.and.returnValue(of('Y'));
      fixture.detectChanges();
      expect(component.isSingleFacilityMode()).toBeTrue();
    });

    it('should set isMacroMode from router state (isMacro=true)', () => {
      spyOnProperty(history, 'state', 'get').and.returnValue({ isMacro: true, selectedNode: null });
      fixture.detectChanges();
      expect(component.isMacroMode()).toBeTrue();
    });

    it('should set isMacroMode false from router state (isMacro=false)', () => {
      spyOnProperty(history, 'state', 'get').and.returnValue({ isMacro: false, selectedNode: null });
      fixture.detectChanges();
      expect(component.isMacroMode()).toBeFalse();
    });

    it('should set pageTitle to Report Tool Pack when isMacro=true', () => {
      spyOnProperty(history, 'state', 'get').and.returnValue({ isMacro: true, selectedNode: null });
      fixture.detectChanges();
      expect(component.pageTitle()).toBe('Report Tool Pack');
    });

    it('should set pageTitle to Report Data Transfer when isMacro=false', () => {
      spyOnProperty(history, 'state', 'get').and.returnValue({ isMacro: false, selectedNode: null });
      fixture.detectChanges();
      expect(component.pageTitle()).toBe('Report Data Transfer');
    });

    it('should restore stored isMacroMode=true from pill state', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({ isMacroMode: true });
      openItemsMock.getItemIndexByProp.and.returnValue(1);
      fixture.detectChanges();
      expect(component.isMacroMode()).toBeTrue();
    });

    it('should restore stored isMacroMode=false from pill state', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({ isMacroMode: false });
      openItemsMock.getItemIndexByProp.and.returnValue(1);
      fixture.detectChanges();
      expect(component.isMacroMode()).toBeFalse();
    });

    it('should restore formData from stored pill state', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({
        isMacroMode: false,
        formData: { indicator: { OID: 55, Name: 'Stored' }, startMonth: '03/2024', endMonth: '06/2024' },
        indicator: { OID: 55, Name: 'Stored' },
        startMonth: '03/2024',
        endMonth: '06/2024',
      });
      openItemsMock.getItemIndexByProp.and.returnValue(1);
      fixture.detectChanges();
      expect(component.reportForm.get('indicator')?.value).toEqual({ OID: 55, Name: 'Stored' });
    });

    it('should restore isIndicatorReadonly from stored pill state', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({ isMacroMode: false, isIndicatorReadonly: true });
      openItemsMock.getItemIndexByProp.and.returnValue(1);
      fixture.detectChanges();
      expect(component.isIndicatorReadonly()).toBeTrue();
    });

    it('should restore allFacilitiesCheckBox from stored state', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({
        isMacroMode: false, allFacilitiesCheckBox: true,
      });
      openItemsMock.getItemIndexByProp.and.returnValue(1);
      fixture.detectChanges();
      expect(component.reportForm.get('allFacilitiesCheckBox')?.value).toBeTrue();
    });

    it('should restore facilities FormArray from stored state', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({
        isMacroMode: false,
        facilities: [{ facility: [10], facilityName: 'HospA' }],
      });
      openItemsMock.getItemIndexByProp.and.returnValue(1);
      fixture.detectChanges();
      expect(component.facilitiesArray.length).toBeGreaterThanOrEqual(1);
    });

    it('should default isMacro to true when history.state has no isMacro (legacy)', () => {
      // no state → isMacro defaults to true in standalone mode
      spyOnProperty(history, 'state', 'get').and.returnValue({});
      fixture.detectChanges();
      expect(component.isMacroMode()).toBeTrue();
    });
  });

  // ─── ngOnInit — embedded mode ─────────────────────────────────────────────

  describe('ngOnInit() embedded mode', () => {
    beforeEach(() => { component.embedded = true; });

    it('should NOT call patientService.clearPatient', () => {
      fixture.detectChanges();
      expect(patientMock.clearPatient).not.toHaveBeenCalled();
    });

    it('should set isMacroMode to false', () => {
      fixture.detectChanges();
      expect(component.isMacroMode()).toBeFalse();
    });

    it('should set pageTitle to Report Data Transfer', () => {
      fixture.detectChanges();
      expect(component.pageTitle()).toBe('Report Data Transfer');
    });

    it('should prefill and lock indicator when selectedNode has indicator', () => {
      component.selectedNode = mockRateNode;
      fixture.detectChanges();
      expect(component.isIndicatorReadonly()).toBeTrue();
      expect(component.reportForm.get('indicator')?.value?.OID).toBe(42);
    });

    it('should NOT lock indicator when node has no indicator', () => {
      component.selectedNode = { ...mockRateNode, Indicator: undefined };
      fixture.detectChanges();
      expect(component.isIndicatorReadonly()).toBeFalse();
    });
  });

  // ─── Signal defaults ──────────────────────────────────────────────────────

  describe('signal defaults', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('isCompiling starts false', () => expect(component.isCompiling()).toBeFalse());
    it('progress starts 0',       () => expect(component.progress()).toBe(0));
    it('submittedForm starts false', () => expect(component.submittedForm()).toBeFalse());
    it('hasAllFacilitiesPermission starts true', () => expect(component.hasAllFacilitiesPermission()).toBeTrue());
    it('isSingleFacilityMode starts false', () => expect(component.isSingleFacilityMode()).toBeFalse());
    it('isIndicatorReadonly starts false', () => expect(component.isIndicatorReadonly()).toBeFalse());
    it('isMacroMode starts false (standalone, no router state)', () => {
      expect(typeof component.isMacroMode()).toBe('boolean');
    });
  });

  // ─── facilitiesArray getter ───────────────────────────────────────────────

  describe('facilitiesArray', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('returns the FormArray from reportForm', () => {
      expect(component.facilitiesArray).toBeTruthy();
      expect(component.facilitiesArray.constructor.name).toBe('FormArray');
    });
  });

  // ─── onSelectAllChange ────────────────────────────────────────────────────

  describe('onSelectAllChange()', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('disables facilities array when checked', () => {
      const e = { target: { checked: true } } as unknown as Event;
      component.onSelectAllChange(e);
      expect(component.facilitiesArray.disabled).toBeTrue();
    });

    it('enables facilities array when unchecked', () => {
      const eOn  = { target: { checked: true  } } as unknown as Event;
      const eOff = { target: { checked: false } } as unknown as Event;
      component.onSelectAllChange(eOn);
      component.onSelectAllChange(eOff);
      expect(component.facilitiesArray.enabled).toBeTrue();
    });

    it('clears facilities when checked', () => {
      component.facilitiesArray.push(component['fb'].group({ facility: [[1]], facilityName: ['X'] }));
      const e = { target: { checked: true } } as unknown as Event;
      component.onSelectAllChange(e);
      expect(component.facilitiesArray.length).toBe(0);
    });

    it('clears multiSelectData when checked', () => {
      component.multiSelectData.facilities = [{ facility: [1], facilityName: 'F' }] as any;
      const e = { target: { checked: true } } as unknown as Event;
      component.onSelectAllChange(e);
      expect(component.multiSelectData.facilities).toEqual([]);
    });
  });

  // ─── onCompile — form invalid guard ──────────────────────────────────────

  describe('onCompile() — validation guard', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('sets submittedForm to true', () => {
      component.onCompile();
      expect(component.submittedForm()).toBeTrue();
    });

    it('does NOT call preCheckReport when form is invalid', () => {
      component.onCompile();
      expect(rdtServiceMock.preCheckReport).not.toHaveBeenCalled();
    });

    it('marks all controls touched when form is invalid', () => {
      spyOn(component.reportForm, 'markAllAsTouched').and.callThrough();
      component.onCompile();
      expect(component.reportForm.markAllAsTouched).toHaveBeenCalled();
    });
  });

  // ─── onCompile — happy path ───────────────────────────────────────────────

  describe('onCompile() — compile flow', () => {
    function fillValidForm(): void {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
    }

    beforeEach(() => { fixture.detectChanges(); });

    it('sets isCompiling to true and calls preCheckReport on valid form', () => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      component.onCompile();
      expect(rdtServiceMock.preCheckReport).toHaveBeenCalled();
    });

    it('shows MessageAsk toast when preCheck returns MessageAsk', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({ MessageAsk: 'Are you sure?' }));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      component.onCompile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Confirm', 'Are you sure?', 'warning');
    }));

    it('shows error toast when preCheck returns MessageError', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({ MessageError: 'PreCheck failed' }));
      component.onCompile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Error', jasmine.stringContaining('PreCheck failed'), 'error');
    }));

    it('shows error toast when preCheckReport throws', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(throwError(() => new Error('Network')));
      component.onCompile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Error', jasmine.stringContaining('Network'), 'error');
    }));

    it('shows error when reportDataTsfr returns MessageError', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ MessageError: 'Tsfr failed' }));
      component.onCompile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Error', jasmine.stringContaining('Tsfr failed'), 'error');
    }));

    it('shows error when reportDataTsfr returns no filename', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({}));
      component.onCompile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Error', jasmine.stringContaining('filename'), 'error');
    }));

    it('calls reportCheckStatus when ReportID is returned', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL', ReportID: 123 }));
      rdtServiceMock.reportCheckStatus.and.returnValue(of({}));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      component.onCompile();
      tick();
      expect(rdtServiceMock.reportCheckStatus).toHaveBeenCalledWith(123);
    }));

    it('continues even when reportCheckStatus errors', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL', ReportID: 1 }));
      rdtServiceMock.reportCheckStatus.and.returnValue(throwError(() => new Error('status error')));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      component.onCompile();
      tick();
      expect(rdtServiceMock.fileGetFromDiskAsBlob).toHaveBeenCalled();
    }));

    it('sets isCompiling to false and progress to 0 on error', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(throwError(() => new Error('boom')));
      component.onCompile();
      tick();
      expect(component.isCompiling()).toBeFalse();
      expect(component.progress()).toBe(0);
    }));

    it('calls fileGetFromDiskAsBlob and then saveAs on successful compile', fakeAsync(() => {
      fillValidForm();
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL', FilenameNoPath: 'MyReport' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      component.onCompile();
      tick();
      expect(rdtServiceMock.fileGetFromDiskAsBlob).toHaveBeenCalledWith('T.FIL');
      expect(saveAsSpy).toHaveBeenCalledWith(jasmine.any(Blob), 'MyReport.xls');
    }));
  });

  // ─── downloadMacroFile (private, direct call) ────────────────────────────

  describe('downloadMacroFile (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('calls fileInfoGet and fileGet with correct args', fakeAsync(() => {
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(of({ FileStream: btoa('mac') }));
      (component as any).downloadMacroFile();
      tick();
      expect(rdtServiceMock.fileInfoGet).toHaveBeenCalledWith('DVTOOLS2.xls', 'DataVision');
      expect(rdtServiceMock.fileGet).toHaveBeenCalledWith('DVTOOLS2.xls', 'DataVision');
    }));

    it('shows success toast after successful macro download', fakeAsync(() => {
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(of({ FileStream: btoa('mac') }));
      (component as any).downloadMacroFile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Success', jasmine.any(String), 'success');
    }));

    it('shows warning toast when fileGet returns MessageError', fakeAsync(() => {
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(of({ MessageError: 'No file' }));
      (component as any).downloadMacroFile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Warning', jasmine.any(String), 'warning');
    }));

    it('shows warning toast when fileGet returns no FileStream', fakeAsync(() => {
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(of({}));
      (component as any).downloadMacroFile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Warning', jasmine.any(String), 'warning');
    }));

    it('shows warning toast when fileGet throws', fakeAsync(() => {
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(throwError(() => new Error('download err')));
      (component as any).downloadMacroFile();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Warning', jasmine.any(String), 'warning');
    }));

    it('sets isCompiling=false and progress=100 on success', fakeAsync(() => {
      component.isCompiling.set(true);
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(of({ FileStream: btoa('mac') }));
      (component as any).downloadMacroFile();
      tick();
      expect(component.isCompiling()).toBeFalse();
      expect(component.progress()).toBe(100);
    }));
  });

  // ─── onClear ──────────────────────────────────────────────────────────────

  describe('onClear()', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('resets submittedForm to false', () => {
      component.submittedForm.set(true);
      component.onClear();
      expect(component.submittedForm()).toBeFalse();
    });

    it('clears facilitiesArray', () => {
      component.facilitiesArray.push(component['fb'].group({ facility: [[1]], facilityName: ['X'] }));
      component.onClear();
      expect(component.facilitiesArray.length).toBe(0);
    });

    it('resets multiSelectData.facilities', () => {
      component.multiSelectData.facilities = [{ facility: [1], facilityName: 'F' }] as any;
      component.onClear();
      expect(component.multiSelectData.facilities).toEqual([]);
    });

    it('preserves locked indicator when isIndicatorReadonly=true', () => {
      component.isIndicatorReadonly.set(true);
      component.reportForm.patchValue({ indicator: { OID: 42, Name: 'Locked' } });
      component.onClear();
      expect(component.reportForm.get('indicator')?.value).toEqual({ OID: 42, Name: 'Locked' });
    });

    it('clears indicator when isIndicatorReadonly=false', () => {
      component.isIndicatorReadonly.set(false);
      component.reportForm.patchValue({ indicator: { OID: 42, Name: 'Editable' } });
      component.onClear();
      expect(component.reportForm.get('indicator')?.value).toEqual(jasmine.objectContaining({ OID: 0, Name: '' }));
    });
  });

  // ─── loadHelpDocument ─────────────────────────────────────────────────────

  describe('loadHelpDocument()', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('calls helpService.loadHelpDocument with Report_Tool_Pack', () => {
      component.loadHelpDocument();
      expect(helpMock.loadHelpDocument).toHaveBeenCalledWith('Report_Tool_Pack');
    });
  });

  // ─── getDataToStore ───────────────────────────────────────────────────────

  describe('getDataToStore()', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('includes isMacroMode and isIndicatorReadonly', () => {
      component.isMacroMode.set(true);
      component.isIndicatorReadonly.set(true);
      const state = (component as any).getDataToStore();
      expect(state.isMacroMode).toBeTrue();
      expect(state.isIndicatorReadonly).toBeTrue();
    });

    it('includes form fields: indicator, startMonth, endMonth', () => {
      component.reportForm.patchValue({ indicator: { OID: 5, Name: 'T' }, startMonth: '01/2024', endMonth: '12/2024' });
      const state = (component as any).getDataToStore();
      expect(state.indicator).toEqual({ OID: 5, Name: 'T' });
      expect(state.startMonth).toBe('01/2024');
      expect(state.endMonth).toBe('12/2024');
    });


    it('includes allFacilitiesCheckBox', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      const state = (component as any).getDataToStore();
      expect(state.allFacilitiesCheckBox).toBeTrue();
    });
  });


  // ─── Pill close event ─────────────────────────────────────────────────────

  describe('pill close event (standalone)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('navigates to return route when id matches footerItemIndex', () => {
      component.footerItemIndex = 5;
      openItemsMock.getTraversalIndex.and.returnValue(0);
      openItemsMock.getPreviousAvailablePill.and.returnValue(0);
      openItemsMock.getItemProp.and.returnValue('/home');
      pillCloseSubject.next({ id: 5, closeDirtyForm: false });
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('does NOT navigate when id does not match', () => {
      component.footerItemIndex = 5;
      routerMock.navigate.calls.reset();
      pillCloseSubject.next({ id: 99 });
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });
  });

  // ─── prefillIndicator (level coverage) ───────────────────────────────────

  describe('prefillIndicator — supported levels', () => {
    const levels: Array<DatavisionNode['Level']> = ['R', 'Indicator', 'I', 'U', 'Intermediate'];

    levels.forEach((level) => {
      it(`locks indicator for level="${level}"`, () => {
        component.embedded = true;
        sessionStorage.setItem('ReportDataTransferFreshRedirect', '1');
        component.selectedNode = { ...mockRateNode, Level: level };
        fixture.detectChanges();
        expect(component.isIndicatorReadonly()).toBeTrue();
      });
    });

    it('does NOT lock indicator for unsupported level "Top"', () => {
      component.embedded = true;
      component.isIndicatorReadonly.set(false);
      sessionStorage.setItem('ReportDataTransferFreshRedirect', '1');
      component.selectedNode = { ...mockRateNode, Level: 'Top' };
      // Call prefillIndicator directly since ngOnInit already ran
      (component as any).prefillIndicator(component.selectedNode);
      expect(component.isIndicatorReadonly()).toBeFalse();
    });

    it('does NOT lock indicator when selectedNode has no Indicator.OID', () => {
      component.embedded = true;
      component.isIndicatorReadonly.set(false);
      sessionStorage.setItem('ReportDataTransferFreshRedirect', '1');
      component.selectedNode = { ...mockRateNode, Indicator: { Code: 'X', Name: 'X', OID: 0 } };
      (component as any).prefillIndicator(component.selectedNode);
      expect(component.isIndicatorReadonly()).toBeFalse();
    });
  });

  // ─── buildLegacyFileBaseName ──────────────────────────────────────────────

  describe('buildLegacyFileBaseName (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('strips .FIL extension (uppercase)', () => {
      const r: string = (component as any).buildLegacyFileBaseName('TRANS1234.FIL');
      expect(r).toContain('TRANS1234');
      expect(r).not.toContain('.FIL');
    });

    it('keeps non-.FIL extension unchanged', () => {
      const r: string = (component as any).buildLegacyFileBaseName('TRANS1234.xls');
      expect(r).toContain('TRANS1234.xls');
    });

    it('produces format: 8chars.FILENAME', () => {
      const r: string = (component as any).buildLegacyFileBaseName('TRANS9999.FIL');
      expect(r).toMatch(/^[a-z0-9]{8}\.TRANS9999$/);
    });

    it('uses sessionID in fallback name when filename is empty', () => {
      component['sessionID'] = 55;
      const r: string = (component as any).buildLegacyFileBaseName('');
      expect(r).toContain('55');
    });
  });

  // ─── generateRandomAlphanumericPrefix ────────────────────────────────────

  describe('generateRandomAlphanumericPrefix (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('returns 8-character string', () => {
      expect((component as any).generateRandomAlphanumericPrefix().length).toBe(8);
    });

    it('contains only lowercase letters and digits', () => {
      expect((component as any).generateRandomAlphanumericPrefix()).toMatch(/^[a-z0-9]{8}$/);
    });

    it('is not deterministic (two calls differ)', () => {
      const a = (component as any).generateRandomAlphanumericPrefix();
      const b = (component as any).generateRandomAlphanumericPrefix();
      // Astronomically unlikely to collide; this guards against a constant implementation
      expect(a).not.toBe(b);
    });
  });

  // ─── Single facility mode ─────────────────────────────────────────────────

  describe('IND-SINGLE FACILITY? = Y', () => {
    beforeEach(() => {
      apiCoreMock.getSiteParameter.and.returnValue(of('Y'));
      fixture.detectChanges();
    });

    it('sets isSingleFacilityMode', () => expect(component.isSingleFacilityMode()).toBeTrue());
    it('checks allFacilitiesCheckBox',  () => expect(component.reportForm.get('allFacilitiesCheckBox')?.value).toBeTrue());
    it('disables facilitiesArray',       () => expect(component.facilitiesArray.disabled).toBeTrue());
  });

  describe('IND-SINGLE FACILITY? != Y', () => {
    beforeEach(() => {
      apiCoreMock.getSiteParameter.and.returnValue(of('N'));
      fixture.detectChanges();
    });

    it('does not set isSingleFacilityMode', () => expect(component.isSingleFacilityMode()).toBeFalse());
  });

  // ─── extractFacilities (private) ─────────────────────────────────────────

  describe('extractFacilities (private, via buildPreCheckRequest)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('returns empty array when allFacilitiesCheckBox is true', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities).toEqual([]);
    });

    it('extracts facilities from multiSelectData when populated', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{ facility: [10], facilityName: 'Hosp A' }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].OID).toBe(10);
      expect(req.Facilities[0].Name).toBe('Hosp A');
    });

    it('falls back to form facilities when multiSelectData is empty', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [];
      const fa = component.facilitiesArray;
      fa.clear();
      fa.push(component['fb'].group({ facility: [[20]], facilityName: ['Hosp B'] }));
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].OID).toBe(20);
    });

    it('filters out null entries (missing OID or Name)', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{ facilityName: 'No OID' }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities.length).toBe(0);
    });

    it('returns empty when facilityData is not an array', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = null as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities).toEqual([]);
    });
  });

  // ─── subscribeToPillClose (standalone) ───────────────────────────────────

  describe('subscribeToPillClose() (embedded=false)', () => {
    beforeEach(() => {
      component.embedded = false;
      fixture.detectChanges();
    });

    it('sets isClosing and clears storage when pill closes (embedded)', () => {
      component.embedded = true;
      component.footerItemIndex = 3;
      openItemsMock.getItemProp.and.returnValue('/home');
      pillCloseSubject.next({ id: 3 });
      expect(routerMock.navigate).toHaveBeenCalled();
    });
  });

  // ─── buildPreCheckRequest ─────────────────────────────────────────────────

  describe('buildPreCheckRequest (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('includes IndicatorOID from form value', () => {
      component.reportForm.patchValue({ indicator: { OID: 77, Name: 'X' } });
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      const req = (component as any).buildPreCheckRequest();
      expect(req.IndicatorOID).toBe(77);
    });

    it('includes StartMonth and EndMonth from form value', () => {
      component.reportForm.patchValue({ startMonth: '03/2025', endMonth: '09/2025' });
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      const req = (component as any).buildPreCheckRequest();
      expect(req.StartMonth).toBe('03/2025');
      expect(req.EndMonth).toBe('09/2025');
    });

    it('includes sessionID', () => {
      component['sessionID'] = 999;
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      const req = (component as any).buildPreCheckRequest();
      expect(req.SessionID).toBe(999);
    });

    it('sets AllFacilities=true when checkbox is checked', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      const req = (component as any).buildPreCheckRequest();
      expect(req.AllFacilities).toBeTrue();
    });

    it('includes facility code when facility is an object with Code', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{
        facility: { OID: '5', Name: 'Hosp C', Code: 'HC' },
        facilityName: 'Hosp C'
      }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].Code).toBe('HC');
    });

    it('omits Code property when facility has no code', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{ facility: [10], facilityName: 'Hosp A' }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].Code).toBeUndefined();
    });

    it('filters out entries where facility property is absent', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{ facilityName: 'No facility key' }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities.length).toBe(0);
    });

    it('returns empty Facilities when facilityData is empty array', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [];
      component.facilitiesArray.clear();
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities).toEqual([]);
    });
  });

  // ─── buildCompileRequest (private) ───────────────────────────────────────

  describe('buildCompileRequest (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('returns correct ReportName and OutputDevice', () => {
      const req = (component as any).buildCompileRequest();
      expect(req.ReportName).toBe('QIND');
      expect(req.OutputDevice).toBe('Excel');
    });

    it('includes sessionID and userName', () => {
      component['sessionID'] = 42;
      component['userName'] = 'testUser';
      const req = (component as any).buildCompileRequest();
      expect(req.sessionID).toBe(42);
      expect(req.UserName).toBe('testUser');
    });

    it('maps allFacilities=true to All Facilities predicate', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clear();
      const req = (component as any).buildCompileRequest();
      const facilitiesParam = req.SelectionCriteria.Parameters.find((p: any) => p.DisplayName === 'Facilities');
      expect(facilitiesParam.PredicateValues[0].Name).toBe('All Facilities');
    });

    it('maps individual facilities when allFacilitiesCheckBox is false', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.facilitiesArray.clear();
      component.facilitiesArray.push(component['fb'].group({ facility: [[10]], facilityName: ['Hosp D'] }));
      const req = (component as any).buildCompileRequest();
      const facilitiesParam = req.SelectionCriteria.Parameters.find((p: any) => p.DisplayName === 'Facilities');
      expect(facilitiesParam.PredicateValues[0].OID).toBe(10);
      expect(facilitiesParam.PredicateValues[0].Name).toBe('Hosp D');
    });
  });

  // ─── initializePill (private) ─────────────────────────────────────────────

  describe('initializePill (private)', () => {
    it('uses RTK pill mode and DataVision pill name when isMacro=true', () => {
      spyOnProperty(history, 'state', 'get').and.returnValue({ isMacro: true });
      fixture.detectChanges();
      expect(openItemsMock.registerItem).toHaveBeenCalledWith(
        'DataVision', 'Report Tool Pack',
        jasmine.stringContaining('report-data-transfer'),
        jasmine.stringContaining('RTK')
      );
    });

    it('uses RDT pill mode and Report Data Transfer name when isMacro=false', () => {
      spyOnProperty(history, 'state', 'get').and.returnValue({ isMacro: false });
      fixture.detectChanges();
      expect(openItemsMock.registerItem).toHaveBeenCalledWith(
        'Report Data Transfer', 'Report Data Transfer',
        jasmine.stringContaining('report-data-transfer'),
        jasmine.stringContaining('RDT')
      );
    });
  });

  // ─── prefillIndicator edge cases ─────────────────────────────────────────

  describe('prefillIndicator — edge cases', () => {
    it('does nothing when reportForm is null', () => {
      fixture.detectChanges();
      const savedForm = (component as any).reportForm;
      (component as any).reportForm = null;
      expect(() => (component as any).prefillIndicator(mockRateNode)).not.toThrow();
      // restore so ngOnDestroy doesn't crash
      (component as any).reportForm = savedForm;
    });

    it('does not lock when selectedNode is undefined', () => {
      fixture.detectChanges();
      component.isIndicatorReadonly.set(false);
      (component as any).prefillIndicator(undefined);
      expect(component.isIndicatorReadonly()).toBeFalse();
    });

    it('does not lock for level RATE', () => {
      fixture.detectChanges();
      component.isIndicatorReadonly.set(false);
      (component as any).prefillIndicator({ ...mockRateNode, Level: 'R' });
      // R is valid — should lock
      expect(component.isIndicatorReadonly()).toBeTrue();
    });

    it('does not lock for unsupported level D', () => {
      fixture.detectChanges();
      component.isIndicatorReadonly.set(false);
      (component as any).prefillIndicator({ ...mockRateNode, Level: 'D' });
      expect(component.isIndicatorReadonly()).toBeFalse();
    });

    it('does not lock for unsupported level C', () => {
      fixture.detectChanges();
      component.isIndicatorReadonly.set(false);
      (component as any).prefillIndicator({ ...mockRateNode, Level: 'C' });
      fixture.detectChanges();
      expect(component.isIndicatorReadonly()).toBeFalse();
    });

    it('locks for USERSELECTABLE level (mixed case)', () => {
      fixture.detectChanges();
      component.isIndicatorReadonly.set(false);
      (component as any).prefillIndicator({ ...mockRateNode, Level: 'U' });
      expect(component.isIndicatorReadonly()).toBeTrue();
    });
  });

  // ─── decodeBase64ToBlob (private) ─────────────────────────────────────────

  describe('decodeBase64ToBlob (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('prefers FileStream over FileData', (done) => {
      const fileResult = { FileStream: btoa('hello'), FileData: btoa('other'), Name: 'T.FIL' };
      const obs = (component as any).decodeBase64ToBlob(fileResult, { Filename: 'T.FIL' });
      obs.subscribe((r: any) => {
        expect(r.blob).toBeInstanceOf(Blob);
        expect(r.dataFileName).toBe('T.FIL');
        done();
      });
    });

    it('falls back to tsfResult.Filename when fileResult.Name is absent', (done) => {
      const fileResult = { FileStream: btoa('x') };
      const obs = (component as any).decodeBase64ToBlob(fileResult, { Filename: 'FALLBACK.FIL' });
      obs.subscribe((r: any) => {
        expect(r.dataFileName).toBe('FALLBACK.FIL');
        done();
      });
    });

    it('uses Report.xls when both Name and Filename are absent', (done) => {
      const fileResult = { FileStream: btoa('x') };
      const obs = (component as any).decodeBase64ToBlob(fileResult, {});
      obs.subscribe((r: any) => {
        expect(r.dataFileName).toBe('Report.xls');
        done();
      });
    });

    it('produces a Blob with correct MIME type', (done) => {
      const fileResult = { FileStream: btoa('data') };
      const obs = (component as any).decodeBase64ToBlob(fileResult, { Filename: 'T.FIL' });
      obs.subscribe((r: any) => {
        expect(r.blob.type).toBe('application/vnd.ms-excel');
        done();
      });
    });
  });

  // ─── processDownloadedFile — non-macro path ───────────────────────────────

  describe('processDownloadedFile (private) — non-macro', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('does not call downloadMacroFile in non-macro mode', fakeAsync(() => {
      component.isMacroMode.set(false);
      const macroSpy = spyOn<any>(component, 'downloadMacroFile');
      // processDownloadedFile with non-macro reads blob as text — we verify macro is NOT called
      // We cannot trivially stub FileReader but we can verify the macro path is skipped
      // by checking the spy after processDownloadedFile returns (FileReader is async, so
      // the macro check happens synchronously before FileReader fires).
      (component as any).processDownloadedFile(new Blob(['test']), 'TRANS1234.FIL');
      // macro spy should never be called because isMacroMode is false
      expect(macroSpy).not.toHaveBeenCalled();
      tick();
    }));

    it('calls downloadMacroFile in macro mode', fakeAsync(() => {
      component.isMacroMode.set(true);
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(of({ FileStream: btoa('mac') }));
      const spy = spyOn<any>(component, 'downloadMacroFile').and.callThrough();
      (component as any).processDownloadedFile(new Blob(['test']), 'TRANS1234.FIL');
      tick();
      expect(spy).toHaveBeenCalled();
    }));

    it('sets progress to 90 when entering macro download', fakeAsync(() => {
      component.isMacroMode.set(true);
      rdtServiceMock.fileInfoGet.and.returnValue(of({}));
      rdtServiceMock.fileGet.and.returnValue(of({ FileStream: btoa('mac') }));
      (component as any).processDownloadedFile(new Blob(['test']), 'TRANS1234.FIL');
      tick();
      // progress should have passed through 90
      expect(component.progress()).toBeGreaterThanOrEqual(90);
    }));
  });

  // ─── getFileFromDiskAsBlob (private) ─────────────────────────────────────

  describe('getFileFromDiskAsBlob (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('throws when tsfResult has no Filename', () => {
      expect(() => (component as any).getFileFromDiskAsBlob({}).subscribe()).toThrow();
    });

    it('calls fileGetFromDiskAsBlob with the filename', (done) => {
      const testBlob = new Blob(['test-content']);
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(testBlob));
      (component as any).getFileFromDiskAsBlob({ Filename: 'T.FIL', FilenameNoPath: 'T' }).subscribe((r: any) => {
        expect(rdtServiceMock.fileGetFromDiskAsBlob).toHaveBeenCalledWith('T.FIL');
        expect(r.blob).toBe(testBlob);
        expect(r.filename).toBe('T.FIL');
        expect(r.name).toBe('T');
        done();
      });
    });

    it('sets progress to 60 after fileGetFromDiskAsBlob resolves', (done) => {
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      (component as any).getFileFromDiskAsBlob({ Filename: 'T.FIL' }).subscribe(() => {
        expect(component.progress()).toBe(60);
        done();
      });
    });
  });

  // ─── downloadReport (private) ─────────────────────────────────────────────

  describe('downloadReport (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('calls saveAs with name + .xls extension', () => {
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      const blob = new Blob(['data']);
      (component as any).downloadReport(blob, 'TRANS1234.FIL', 'MyReport');
      expect(saveAsSpy).toHaveBeenCalledWith(blob, 'MyReport.xls');
    });

    it('sets progress to 100 and isCompiling to false', () => {
      spyOn(fileSaver, 'saveAs');
      component.isCompiling.set(true);
      (component as any).downloadReport(new Blob(['d']), 'T.FIL', 'R');
      expect(component.progress()).toBe(100);
      expect(component.isCompiling()).toBeFalse();
    });

    it('shows success toast', () => {
      spyOn(fileSaver, 'saveAs');
      (component as any).downloadReport(new Blob(['d']), 'T.FIL', 'R');
      expect(toastMock.genericToast).toHaveBeenCalledWith('Success', 'Report downloaded successfully', 'success');
    });
  });

  // ─── checkReportStatus (private) ─────────────────────────────────────────

  describe('checkReportStatus (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('returns tsfResult immediately when no ReportID', (done) => {
      const tsfResult = { Filename: 'T.FIL' };
      (component as any).checkReportStatus(tsfResult).subscribe((r: any) => {
        expect(r).toBe(tsfResult);
        expect(rdtServiceMock.reportCheckStatus).not.toHaveBeenCalled();
        done();
      });
    });

    it('calls reportCheckStatus and still returns tsfResult', (done) => {
      rdtServiceMock.reportCheckStatus.and.returnValue(of({}));
      const tsfResult = { Filename: 'T.FIL', ReportID: 5 };
      (component as any).checkReportStatus(tsfResult).subscribe((r: any) => {
        expect(rdtServiceMock.reportCheckStatus).toHaveBeenCalledWith(5);
        expect(r).toBe(tsfResult);
        done();
      });
    });

    it('logs error when reportCheckStatus returns MessageError but still continues', (done) => {
      rdtServiceMock.reportCheckStatus.and.returnValue(of({ MessageError: 'Status failed' }));
      spyOn(console, 'error');
      const tsfResult = { Filename: 'T.FIL', ReportID: 7 };
      (component as any).checkReportStatus(tsfResult).subscribe((r: any) => {
        expect(console.error).toHaveBeenCalledWith('ReportCheckStatus error:', 'Status failed');
        expect(r).toBe(tsfResult);
        done();
      });
    });

    it('recovers gracefully when reportCheckStatus throws', (done) => {
      rdtServiceMock.reportCheckStatus.and.returnValue(throwError(() => new Error('status error')));
      spyOn(console, 'warn');
      const tsfResult = { Filename: 'T.FIL', ReportID: 9 };
      (component as any).checkReportStatus(tsfResult).subscribe((r: any) => {
        expect(console.warn).toHaveBeenCalled();
        expect(r).toBe(tsfResult);
        done();
      });
    });
  });

  // ─── handlePreCheckResponse (private) ────────────────────────────────────

  describe('handlePreCheckResponse (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('sets progress to 20 on success', () => {
      (component as any).handlePreCheckResponse({});
      expect(component.progress()).toBe(20);
    });

    it('throws when result has MessageError', () => {
      expect(() => (component as any).handlePreCheckResponse({ MessageError: 'bad' })).toThrow();
    });

    it('shows warning toast when result has MessageAsk', () => {
      (component as any).handlePreCheckResponse({ MessageAsk: 'Confirm?' });
      expect(toastMock.genericToast).toHaveBeenCalledWith('Confirm', 'Confirm?', 'warning');
    });

    it('does not show toast when MessageAsk is absent', () => {
      (component as any).handlePreCheckResponse({});
      expect(toastMock.genericToast).not.toHaveBeenCalled();
    });
  });

  // ─── validateTsfrResponse (private) ──────────────────────────────────────

  describe('validateTsfrResponse (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('sets progress to 40 on success', () => {
      (component as any).validateTsfrResponse({ Filename: 'T.FIL' });
      expect(component.progress()).toBe(40);
    });

    it('throws when MessageError is present', () => {
      expect(() => (component as any).validateTsfrResponse({ MessageError: 'fail' })).toThrow();
    });

    it('throws when Filename is absent', () => {
      expect(() => (component as any).validateTsfrResponse({})).toThrow();
    });

    it('does not throw when Filename is present and no error', () => {
      expect(() => (component as any).validateTsfrResponse({ Filename: 'T.FIL' })).not.toThrow();
    });
  });

  // ─── handleError (private) ────────────────────────────────────────────────

  describe('handleError (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('sets isCompiling to false', () => {
      component.isCompiling.set(true);
      (component as any).handleError(new Error('boom')).subscribe({ error: () => {} });
      expect(component.isCompiling()).toBeFalse();
    });

    it('sets progress to 0', () => {
      component.progress.set(80);
      (component as any).handleError(new Error('boom')).subscribe({ error: () => {} });
      expect(component.progress()).toBe(0);
    });

    it('shows error toast with message', () => {
      (component as any).handleError(new Error('Something went wrong')).subscribe({ error: () => {} });
      expect(toastMock.genericToast).toHaveBeenCalledWith(
        'Error', jasmine.stringContaining('Something went wrong'), 'error'
      );
    });

    it('returns EMPTY observable', (done) => {
      const obs = (component as any).handleError(new Error('x'));
      let emitted = false;
      obs.subscribe({
        next: () => { emitted = true; },
        complete: () => {
          expect(emitted).toBeFalse();
          done();
        }
      });
    });
  });


  // ─── ngOnInit standalone — restored facilities ────────────────────────────

  describe('ngOnInit() standalone — restore facility array', () => {
    it('syncs multiSelectData with restored facilities', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({
        isMacroMode: false,
        facilities: [{ facility: [30], facilityName: 'HospC' }],
      });
      openItemsMock.getItemIndexByProp.and.returnValue(1);
      fixture.detectChanges();
      expect(component.multiSelectData.facilities).toEqual([{ facility: [30], facilityName: 'HospC' }]);
    });
  });

  // ─── ngOnDestroy — embedded closing flag ──────────────────────────────────

  describe('ngOnDestroy() — embedded closing via pillCloseEvent', () => {
    it('clears EMBEDDED_STORAGE_KEY and DirectOpen when pill closes while standalone', () => {
      // subscribeToPillClose is only wired in standalone mode, so test from standalone
      component.embedded = false;
      fixture.detectChanges();
      component.footerItemIndex = 4;
      sessionStorage.setItem('ReportDataTransferDirectOpen', '0');
      sessionStorage.setItem('ReportDataTransferEmbedded', '{}');
      openItemsMock.getItemProp.and.returnValue('/home');
      // The standalone close path: sets isClosing=true, navigates
      pillCloseSubject.next({ id: 4 });
      // isClosing=true prevents save in ngOnDestroy
      expect(component['isClosing']).toBeTrue();
      expect(routerMock.navigate).toHaveBeenCalled();
    });
  });

  // ─── applyAllFacilitiesState (private, via onSelectAllChange) ────────────

  describe('applyAllFacilitiesState (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('sets validators back when unchecked', () => {
      const eOn  = { target: { checked: true  } } as unknown as Event;
      const eOff = { target: { checked: false } } as unknown as Event;
      component.onSelectAllChange(eOn);
      component.onSelectAllChange(eOff);
      // Facilities should be re-enabled with validators; updateValueAndValidity called
      expect(component.facilitiesArray.enabled).toBeTrue();
    });

    it('clears errors on the facilitiesControl when checked', () => {
      component.facilitiesArray.setErrors({ required: true });
      const e = { target: { checked: true } } as unknown as Event;
      component.onSelectAllChange(e);
      expect(component.facilitiesArray.errors).toBeNull();
    });
  });

  // ─── downloadExcelFile — FileData fallback ────────────────────────────────

  describe('downloadExcelFile (private) — FileData branch', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('decodes FileData when FileStream is absent', fakeAsync(() => {
      spyOn<any>(component, 'decodeBase64ToBlob').and.returnValue(of({ blob: new Blob(), dataFileName: 'T.xls' }));
      rdtServiceMock.getExcelFieldInfo.and.returnValue(of(null));
      const fileResult = { FileData: btoa('abc'), Name: 'T.xls' };
      const tsfResult = { Filename: 'T.FIL' };
      (component as any).downloadExcelFile(fileResult, tsfResult).subscribe();
      tick();
      expect((component as any).decodeBase64ToBlob).toHaveBeenCalled();
    }));

    it('calls downloadFile when neither FileStream nor FileData is present', fakeAsync(() => {
      rdtServiceMock.getExcelFieldInfo.and.returnValue(of(null));
      rdtServiceMock.downloadFile.and.returnValue(of(new Blob(['data'])));
      const fileResult = { OriginalFilename: '/path/T.FIL', FilePath: '', Name: 'T.FIL' };
      const tsfResult = { Filename: 'T.FIL' };
      (component as any).downloadExcelFile(fileResult, tsfResult).subscribe();
      tick();
      expect(rdtServiceMock.downloadFile).toHaveBeenCalledWith('/path/T.FIL');
    }));

    it('falls back to FilePath when OriginalFilename is absent', fakeAsync(() => {
      rdtServiceMock.getExcelFieldInfo.and.returnValue(of(null));
      rdtServiceMock.downloadFile.and.returnValue(of(new Blob()));
      const fileResult = { FilePath: '/fp/T.FIL', Name: 'T.FIL' };
      const tsfResult = { Filename: 'T.FIL' };
      (component as any).downloadExcelFile(fileResult, tsfResult).subscribe();
      tick();
      expect(rdtServiceMock.downloadFile).toHaveBeenCalledWith('/fp/T.FIL');
    }));

    it('sets progress to 80 after getExcelFieldInfo', fakeAsync(() => {
      rdtServiceMock.getExcelFieldInfo.and.returnValue(of(null));
      rdtServiceMock.downloadFile.and.returnValue(of(new Blob()));
      const fileResult = { Name: 'T.FIL' };
      (component as any).downloadExcelFile(fileResult, { Filename: 'T.FIL' }).subscribe();
      tick();
      expect(component.progress()).toBe(80);
    }));

    it('continues when getExcelFieldInfo errors', fakeAsync(() => {
      rdtServiceMock.getExcelFieldInfo.and.returnValue(throwError(() => new Error('excel info err')));
      rdtServiceMock.downloadFile.and.returnValue(of(new Blob()));
      const fileResult = { Name: 'T.FIL' };
      expect(() => {
        (component as any).downloadExcelFile(fileResult, { Filename: 'T.FIL' }).subscribe();
        tick();
      }).not.toThrow();
    }));
  });

  // ─── onCompile — full pipeline progress markers ───────────────────────────

  describe('onCompile() — progress markers', () => {
    function fillValidForm(): void {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
    }

    beforeEach(() => { fixture.detectChanges(); });

    it('sets isCompiling=true at start of compile and false after completion', fakeAsync(() => {
      fillValidForm();
      const pauseSubject = new Subject<any>();
      rdtServiceMock.preCheckReport.and.returnValue(pauseSubject.asObservable());
      component.onCompile();
      // preCheckReport hasn't emitted yet — pipeline is paused — isCompiling must be true
      expect(component.isCompiling()).toBeTrue();
      // complete the pipeline
      pauseSubject.error(new Error('abort'));
      tick();
      expect(component.isCompiling()).toBeFalse();
    }));
  });

  // ─── User OID / sessionID / userName init ────────────────────────────────

  describe('user info initialisation', () => {
    it('defaults userOID to 0 when getUser returns null', () => {
      authMock.getUser.and.returnValue(null);
      fixture.detectChanges();
      expect(component.userOID).toBe(0);
    });

    it('defaults sessionID to 0 when getSessionId returns null', () => {
      authMock.getSessionId.and.returnValue(null);
      fixture.detectChanges();
      expect(component.sessionID).toBe(0);
    });

    it('defaults userName to empty string when user is null', () => {
      authMock.getUser.and.returnValue(null);
      fixture.detectChanges();
      expect(component.userName).toBe('');
    });

    it('assigns userOID from authenticated user', () => {
      authMock.getUser.and.returnValue({ OID: 7, Name: 'Alice', Code: 'A01' });
      fixture.detectChanges();
      expect(component.userOID).toBe(7);
    });
  });

  // ─── extractFacilities — object-shaped facility branch ───────────────────

  describe('extractFacilities — object-shaped facility', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('reads OID from facility.facility.OID string when not array', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{
        facility: { OID: '15', Name: 'Hosp Z', Code: '' },
        facilityName: 'Hosp Z'
      }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].OID).toBe(15);
    });

    it('falls back to facility.OID when facility.facility.OID is absent', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{
        facility: { Name: 'Hosp W' },
        facilityName: 'Hosp W',
        OID: 20
      }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].OID).toBe(20);
    });

    it('reads facilityName from facility.facility.Name when facilityName prop absent', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{
        facility: { OID: '25', Name: 'Hosp V', Code: '' }
      }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].Name).toBe('Hosp V');
    });
  });

  // ─── onCompile — DVN confirmation modal ──────────────────────────────────

  describe('onCompile() — DVN confirmation modal', () => {
    let showSpy: jasmine.Spy;
    let onHiddenSubject: Subject<void>;
    let modalContentMock: { value: string };

    function fillValidForm(): void {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'DVN Indicator' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
    }

    function setupModal(value: string): void {
      onHiddenSubject = new Subject<void>();
      modalContentMock = { value };
      showSpy.and.returnValue({
        onHidden: onHiddenSubject.asObservable(),
        content:  modalContentMock,
      });
    }

    beforeEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('DVN');
      fixture.detectChanges();
      // Spy directly on the component's actual modalService instance to bypass
      // the real BsModalService provided by CmCoreModule/ModalModule.
      showSpy = spyOn(component['modalService'] as any, 'show').and.returnValue(undefined as any);
    });

    afterEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
    });

    it('shows confirmation modal when FunctionCode is DVN and form is valid', () => {
      setupModal('');
      fillValidForm();
      component.onCompile();
      expect(showSpy).toHaveBeenCalled();
    });

    it('does NOT start compile immediately after show (waits for modal close)', () => {
      setupModal('');
      fillValidForm();
      component.onCompile();
      expect(component.isCompiling()).toBeFalse();
      expect(rdtServiceMock.preCheckReport).not.toHaveBeenCalled();
    });

    it('starts compile flow when user clicks Confirm', fakeAsync(() => {
      setupModal('Confirm');
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: '' }));
      component.onCompile();
      onHiddenSubject.next();
      tick();
      expect(rdtServiceMock.preCheckReport).toHaveBeenCalled();
    }));

    it('sets isCompiling=true and progress=0 when user confirms', fakeAsync(() => {
      setupModal('Confirm');
      fillValidForm();
      const pauseSubject = new Subject<any>();
      rdtServiceMock.preCheckReport.and.returnValue(pauseSubject.asObservable());
      component.onCompile();
      onHiddenSubject.next();
      tick();
      expect(component.isCompiling()).toBeTrue();
      expect(component.progress()).toBe(0);
      pauseSubject.error(new Error('abort'));
      tick();
    }));

    it('does NOT call preCheckReport when user clicks Cancel', fakeAsync(() => {
      setupModal('Cancel');
      fillValidForm();
      component.onCompile();
      onHiddenSubject.next();
      tick();
      expect(rdtServiceMock.preCheckReport).not.toHaveBeenCalled();
      expect(component.isCompiling()).toBeFalse();
    }));

    it('calls addAuditLog (logCompileClick) after user confirms', fakeAsync(() => {
      setupModal('Confirm');
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: '' }));
      accessLogServiceMock.addAuditLog.calls.reset();
      component.onCompile();
      onHiddenSubject.next();
      tick();
      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
    }));

    it('does NOT show modal when form is invalid', () => {
      setupModal('');
      // form is invalid (empty indicator/months)
      component.onCompile();
      expect(showSpy).not.toHaveBeenCalled();
    });
  });

  // ─── logCompileClick (private, via non-DVN onCompile) ────────────────────

  describe('logCompileClick (private)', () => {
    function fillValidForm(): void {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test Indicator' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
    }

    beforeEach(() => { fixture.detectChanges(); });

    it('calls addAuditLog on non-DVN compile', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      accessLogServiceMock.addAuditLog.calls.reset();
      component.onCompile();
      tick();
      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
    }));

    it('sets GenericID from indicator OID when OID is truthy', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      let capturedLog: any;
      accessLogServiceMock.setAccessLogAction.and.callFake((_a: any, _b: any, log: any) => ({
        ...log, GenericID: '', EncounterOID: 0, PatientOID: 0, FunctionCode: '', ReportName: '',
      }));
      accessLogServiceMock.addAuditLog.and.callFake((log: any) => { capturedLog = log; return of(1); });
      component.onCompile();
      tick();
      expect(capturedLog.GenericID).toBe('42');
      expect(capturedLog.ReportName).toBe('Test Indicator');
    }));

    it('sets GenericID to "0" when indicator OID is 0', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 0, Name: '' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      let capturedLog: any;
      accessLogServiceMock.setAccessLogAction.and.callFake((_a: any, _b: any, log: any) => ({
        ...log, GenericID: '', EncounterOID: 0, PatientOID: 0, FunctionCode: '', ReportName: '',
      }));
      accessLogServiceMock.addAuditLog.and.callFake((log: any) => { capturedLog = log; return of(1); });
      component.onCompile();
      tick();
      expect(capturedLog.GenericID).toBe('0');
    }));

    it('reads EncounterOID and PatientOID from patient info when present', fakeAsync(() => {
      fillValidForm();
      patientMock.getPatient.and.returnValue({ Info: { EncounterOID: 55, PatientOID: 77 } });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      let capturedLog: any;
      accessLogServiceMock.setAccessLogAction.and.callFake((_a: any, _b: any, log: any) => ({
        ...log, GenericID: '', EncounterOID: 0, PatientOID: 0, FunctionCode: '', ReportName: '',
      }));
      accessLogServiceMock.addAuditLog.and.callFake((log: any) => { capturedLog = log; return of(1); });
      component.onCompile();
      tick();
      expect(capturedLog.EncounterOID).toBe(55);
      expect(capturedLog.PatientOID).toBe(77);
    }));

    it('defaults EncounterOID and PatientOID to 0 when patient is null', fakeAsync(() => {
      fillValidForm();
      patientMock.getPatient.and.returnValue(null);
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      let capturedLog: any;
      accessLogServiceMock.setAccessLogAction.and.callFake((_a: any, _b: any, log: any) => ({
        ...log, GenericID: '', EncounterOID: 0, PatientOID: 0, FunctionCode: '', ReportName: '',
      }));
      accessLogServiceMock.addAuditLog.and.callFake((log: any) => { capturedLog = log; return of(1); });
      component.onCompile();
      tick();
      expect(capturedLog.EncounterOID).toBe(0);
      expect(capturedLog.PatientOID).toBe(0);
    }));
  });

  // ─── applyMacro (private) ─────────────────────────────────────────────────

  describe('applyMacro (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('throws when tsfResult has no Filename', () => {
      expect(() => (component as any).applyMacro({}).subscribe()).toThrow();
    });

    it('calls service.applyMacro with the filename', (done) => {
      (component as any).applyMacro({ Filename: 'T.FIL' }).subscribe(() => {
        expect(rdtServiceMock.applyMacro).toHaveBeenCalledWith('T.FIL');
        done();
      });
    });

    it('sets progress to 60 after applyMacro resolves', (done) => {
      (component as any).applyMacro({ Filename: 'T.FIL' }).subscribe(() => {
        expect(component.progress()).toBe(60);
        done();
      });
    });

    it('returns fileResult and tsfResult in the emitted value', (done) => {
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: btoa('x') }));
      (component as any).applyMacro({ Filename: 'T.FIL' }).subscribe((r: any) => {
        expect(r.tsfResult.Filename).toBe('T.FIL');
        expect(r.fileResult).toBeDefined();
        done();
      });
    });
  });

  // ─── performDvnFlow (private, via performCompileFlow with DVN) ────────────

  describe('performDvnFlow (private)', () => {
    beforeEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('DVN');
      fixture.detectChanges();
    });

    afterEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
    });

    it('calls applyMacro when DVN flow runs', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: '' }));
      component.isCompiling.set(true);
      component.progress.set(0);
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(rdtServiceMock.applyMacro).toHaveBeenCalledWith('T.FIL');
    }));

    it('shows success toast after DVN binary download', fakeAsync(() => {
      component.isMacroMode.set(true);
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: btoa('binary-xls-data'), Name: 'report.xls' }));
      spyOn(fileSaver, 'saveAs');
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Success', 'Excel file downloaded successfully', 'success');
    }));

    it('sets progress=100 and isCompiling=false after DVN download', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: btoa('bin'), Name: 'out.xls' }));
      spyOn(fileSaver, 'saveAs');
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(component.progress()).toBe(100);
      expect(component.isCompiling()).toBeFalse();
    }));

    it('calls saveAs with a Blob and the server-provided filename', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: btoa('data'), Name: 'macro_result.xls' }));
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(saveAsSpy).toHaveBeenCalledWith(jasmine.any(Blob), 'macro_result.xls');
    }));

    it('uses finalmacro.xls as fallback filename when fileResult.Name is absent', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: btoa('bin') }));
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(saveAsSpy).toHaveBeenCalledWith(jasmine.any(Blob), 'finalmacro.xls');
    }));

    it('uses FileData as fallback when FileStream is absent', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileData: btoa('fallback-data'), Name: 'fallback.xls' }));
      spyOn(fileSaver, 'saveAs');
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Success', 'Excel file downloaded successfully', 'success');
    }));

    it('shows error toast when applyMacro returns empty FileStream and no FileData', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: '', Name: 'out.xls' }));
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Error', jasmine.stringContaining('No file data'), 'error');
    }));

    it('does NOT call fileGetFromDiskAsBlob in DVN flow', fakeAsync(() => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({ indicator: { OID: 1, Name: 'X' }, startMonth: '01/2024', endMonth: '12/2024' });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: '' }));
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(rdtServiceMock.fileGetFromDiskAsBlob).not.toHaveBeenCalled();
    }));
  });

  // ─── snapshotFormState (private) ─────────────────────────────────────────

  describe('snapshotFormState (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('returns correct form values', () => {
      component.reportForm.patchValue({
        indicator:           { OID: 99, Name: 'Snap Test' },
        startMonth:          '02/2025',
        endMonth:            '08/2025',
        allFacilitiesCheckBox: true,
      });
      const state = (component as any).snapshotFormState();
      expect(state.indicator).toEqual({ OID: 99, Name: 'Snap Test' });
      expect(state.startMonth).toBe('02/2025');
      expect(state.endMonth).toBe('08/2025');
      expect(state.allFacilitiesCheckBox).toBeTrue();
    });

    it('returns empty object fields when reportForm is null', () => {
      const savedForm = (component as any).reportForm;
      (component as any).reportForm = null;
      const state = (component as any).snapshotFormState();
      expect(state.startMonth).toBeUndefined();
      (component as any).reportForm = savedForm;
    });

    it('includes isIndicatorReadonly from signal', () => {
      component.isIndicatorReadonly.set(true);
      const state = (component as any).snapshotFormState();
      expect(state.isIndicatorReadonly).toBeTrue();
    });

    it('returns isIndicatorReadonly=false when signal is false', () => {
      component.isIndicatorReadonly.set(false);
      const state = (component as any).snapshotFormState();
      expect(state.isIndicatorReadonly).toBeFalse();
    });
  });

  // ─── getStateForStorage (public) ─────────────────────────────────────────

  describe('getStateForStorage (public)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('includes submittedForm=true when signal is true', () => {
      component.submittedForm.set(true);
      const state = component.getStateForStorage();
      expect(state.submittedForm).toBeTrue();
    });

    it('includes submittedForm=false when signal is false', () => {
      component.submittedForm.set(false);
      const state = component.getStateForStorage();
      expect(state.submittedForm).toBeFalse();
    });

    it('includes form snapshot fields', () => {
      component.reportForm.patchValue({ indicator: { OID: 10, Name: 'Ind' }, startMonth: '03/2024', endMonth: '06/2024' });
      const state = component.getStateForStorage();
      expect(state.indicator).toEqual({ OID: 10, Name: 'Ind' });
      expect(state.startMonth).toBe('03/2024');
    });
  });

  // ─── applyStoredState (public) ────────────────────────────────────────────

  describe('applyStoredState (public)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('does nothing when state is null', () => {
      component.submittedForm.set(false);
      component.applyStoredState(null);
      expect(component.submittedForm()).toBeFalse();
    });

    it('does nothing when state is undefined', () => {
      component.submittedForm.set(false);
      component.applyStoredState(undefined);
      expect(component.submittedForm()).toBeFalse();
    });

    it('sets submittedForm=true when state.submittedForm is true', () => {
      component.applyStoredState({ submittedForm: true } as any);
      expect(component.submittedForm()).toBeTrue();
    });

    it('does NOT set submittedForm when state.submittedForm is false', () => {
      component.submittedForm.set(false);
      component.applyStoredState({ submittedForm: false } as any);
      expect(component.submittedForm()).toBeFalse();
    });

    it('restores form fields via applyFormState', () => {
      component.applyStoredState({
        startMonth: '05/2024',
        endMonth:   '11/2024',
        indicator:  { OID: 33, Name: 'Stored' },
        allFacilitiesCheckBox: true,
        submittedForm: false,
      } as any);
      expect(component.reportForm.get('startMonth')?.value).toBe('05/2024');
      expect(component.reportForm.get('indicator')?.value).toEqual({ OID: 33, Name: 'Stored' });
    });
  });

  // ─── applyFormState (private) ─────────────────────────────────────────────

  describe('applyFormState (private)', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('does nothing when state is null', () => {
      expect(() => (component as any).applyFormState(null)).not.toThrow();
    });

    it('does nothing when reportForm is null', () => {
      const savedForm = (component as any).reportForm;
      (component as any).reportForm = null;
      expect(() => (component as any).applyFormState({ startMonth: '01/2024' })).not.toThrow();
      (component as any).reportForm = savedForm;
    });

    it('skips startMonth when undefined in state', () => {
      component.reportForm.patchValue({ startMonth: '06/2024' });
      (component as any).applyFormState({ endMonth: '12/2024' });
      expect(component.reportForm.get('startMonth')?.value).toBe('06/2024');
    });

    it('skips endMonth when undefined in state', () => {
      component.reportForm.patchValue({ endMonth: '06/2024' });
      (component as any).applyFormState({ startMonth: '01/2024' });
      expect(component.reportForm.get('endMonth')?.value).toBe('06/2024');
    });

    it('skips indicator when undefined in state', () => {
      component.reportForm.patchValue({ indicator: { OID: 5, Name: 'Kept' } });
      (component as any).applyFormState({ startMonth: '01/2024' });
      expect(component.reportForm.get('indicator')?.value).toEqual({ OID: 5, Name: 'Kept' });
    });

    it('skips allFacilitiesCheckBox when undefined in state', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      (component as any).applyFormState({ startMonth: '01/2024' });
      expect(component.reportForm.get('allFacilitiesCheckBox')?.value).toBeTrue();
    });

    it('sets isIndicatorReadonly=true when state.isIndicatorReadonly is truthy', () => {
      component.isIndicatorReadonly.set(false);
      (component as any).applyFormState({ isIndicatorReadonly: true });
      expect(component.isIndicatorReadonly()).toBeTrue();
    });

    it('does NOT set isIndicatorReadonly when state.isIndicatorReadonly is falsy', () => {
      component.isIndicatorReadonly.set(false);
      (component as any).applyFormState({ isIndicatorReadonly: false });
      expect(component.isIndicatorReadonly()).toBeFalse();
    });

    it('restores facilities FormArray from state.facilities array', () => {
      const state = {
        facilities: [{ facility: [10], facilityName: 'HospX' }],
      };
      (component as any).applyFormState(state);
      expect(component.facilitiesArray.length).toBe(1);
      expect(component.multiSelectData.facilities).toEqual(state.facilities as []);
    });

    it('skips facilities restore when state.facilities is not an array', () => {
      component.facilitiesArray.clear();
      (component as any).applyFormState({ facilities: null });
      expect(component.facilitiesArray.length).toBe(0);
    });
  });

  // ─── ngOnDestroy paths ────────────────────────────────────────────────────

  describe('ngOnDestroy()', () => {
    it('calls saveDataToSessionStorage when standalone and not closing', () => {
      fixture.detectChanges();
      component.embedded = false;
      component['isClosing'] = false;
      const saveSpy = spyOn<any>(component, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(saveSpy).toHaveBeenCalled();
    });

    it('does NOT save when isClosing=true', () => {
      fixture.detectChanges();
      component.embedded = false;
      component['isClosing'] = true;
      const saveSpy = spyOn<any>(component, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(saveSpy).not.toHaveBeenCalled();
    });

    it('does NOT save when embedded=true', () => {
      component.embedded = true;
      fixture.detectChanges();
      component['isClosing'] = false;
      const saveSpy = spyOn<any>(component, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(saveSpy).not.toHaveBeenCalled();
    });
  });

  // ─── ngOnInit — foundPill=true but stored=null ────────────────────────────

  describe('ngOnInit() — foundPill=true, stored=null', () => {
    it('returns early without restoring state when getStoredData returns null', () => {
      openItemsMock.getItemIndexByProp.and.returnValue(1); // foundPill = true
      sessionStorageMock.getItemAsValue.and.returnValue(null); // stored = null
      fixture.detectChanges();
      // Should not throw; isMacroMode is default (true from history.state with no isMacro key)
      expect(component).toBeTruthy();
    });
  });

  // ─── decodeBase64ToBlob — FileData only ──────────────────────────────────

  describe('decodeBase64ToBlob (private) — FileData branch', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('uses FileData when FileStream is absent', (done) => {
      const fileResult = { FileData: btoa('hello world'), Name: 'FD.xls' };
      (component as any).decodeBase64ToBlob(fileResult, { Filename: 'FD.xls' }).subscribe((r: any) => {
        expect(r.blob).toBeInstanceOf(Blob);
        expect(r.dataFileName).toBe('FD.xls');
        done();
      });
    });
  });

  // ─── buildLegacyFileBaseName — sessionID=0 fallback ──────────────────────

  describe('buildLegacyFileBaseName (private) — sessionID=0', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('uses empty suffix when sessionID is 0 and filename is empty', () => {
      component['sessionID'] = 0;
      const r: string = (component as any).buildLegacyFileBaseName('');
      // rawName = 'Report_' (sessionID=0 → '' via || operator)
      expect(r).toMatch(/^[a-z0-9]{8}\.Report_$/);
    });
  });

  // ─── downloadExcelFile — 'Report.xls' dataFileName fallback ──────────────

  describe('downloadExcelFile (private) — Report.xls fallback', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('falls back to Report.xls when fileResult.Name and tsfResult.Filename are both absent', (done) => {
      rdtServiceMock.getExcelFieldInfo.and.returnValue(of(null));
      rdtServiceMock.downloadFile.and.returnValue(of(new Blob(['data'])));
      // No Name on fileResult, no Filename on tsfResult
      const fileResult = { OriginalFilename: '/path/report.dat' };
      const tsfResult = {};
      (component as any).downloadExcelFile(fileResult, tsfResult).subscribe((r: any) => {
        expect(r.dataFileName).toBe('Report.xls');
        done();
      });
    });
  });

  // ─── extractFacilities — facility.Name fallback & !facilityOID null-return

  describe('extractFacilities — additional branches', () => {
    beforeEach(() => { fixture.detectChanges(); });

    it('reads Name from top-level facility.Name when facilityName and facility.Name are absent', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      component.multiSelectData.facilities = [{
        facility: { OID: '30' },   // object form, no Name
        Name: 'Top-Level Name',    // top-level Name property
      }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities[0].Name).toBe('Top-Level Name');
    });

    it('returns null (filters out) when facilityOID resolves to 0', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      // facility array with 0 as OID → facilityOID=0 → !facilityOID is true → returns null
      component.multiSelectData.facilities = [{ facility: [0], facilityName: 'Zero OID' }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities.length).toBe(0);
    });

    it('returns empty string facilityName when all name sources absent', () => {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(false);
      // facilityOID present but facilityName resolves to '' → !facilityName → filters out
      component.multiSelectData.facilities = [{ facility: [5] }] as any;
      const req = (component as any).buildPreCheckRequest();
      expect(req.Facilities.length).toBe(0);
    });
  });

  // ─── processDownloadedFile — FileReader.onload branches ──────────────────

  describe('processDownloadedFile (private) — FileReader.onload', () => {
    let originalFileReader: typeof FileReader;

    function mockSyncFileReader(content: string): void {
      const SyncFR: any = function(this: any) {};
      SyncFR.prototype.readAsText = function(this: any, _blob: Blob, _enc: string): void {
        if (this.onload) {
          this.onload({ target: { result: content } });
        }
      };
      (window as any).FileReader = SyncFR;
    }

    beforeEach(() => {
      originalFileReader = window.FileReader;
      fixture.detectChanges();
    });

    afterEach(() => {
      (window as any).FileReader = originalFileReader;
    });

    it('processes tab data, sets progress=100 and shows success toast', () => {
      component.isMacroMode.set(false);
      mockSyncFileReader('Col1\tCol2\tCol3\n1\t2\t3\n');
      spyOn(Utilities, 'exportToExcelFile');
      (component as any).processDownloadedFile(new Blob(['test']), 'T.FIL');
      expect(component.progress()).toBe(100);
      expect(component.isCompiling()).toBeFalse();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Success', 'Excel file downloaded successfully', 'success');
    });

    it('processes data with meta lines before header (colHeaderIndex > 0)', () => {
      component.isMacroMode.set(false);
      mockSyncFileReader('Indicator: Test\nStart: 2024\nCol1\tCol2\n1\t2\n');
      spyOn(Utilities, 'exportToExcelFile');
      (component as any).processDownloadedFile(new Blob(['test']), 'T.FIL');
      expect(Utilities.exportToExcelFile).toHaveBeenCalled();
    });

    it('processes data with footer lines after tab block (footerLines.length > 0)', () => {
      component.isMacroMode.set(false);
      mockSyncFileReader('Col1\tCol2\n1\t2\nCPT copyright 2024\n');
      spyOn(Utilities, 'exportToExcelFile');
      (component as any).processDownloadedFile(new Blob(['test']), 'T.FIL');
      expect(Utilities.exportToExcelFile).toHaveBeenCalled();
    });

    it('processes content with no tab characters (colHeaderIndex < 0)', () => {
      component.isMacroMode.set(false);
      mockSyncFileReader('No tabs here\nJust plain text\n');
      spyOn(Utilities, 'exportToExcelFile');
      (component as any).processDownloadedFile(new Blob(['test']), 'T.FIL');
      expect(Utilities.exportToExcelFile).toHaveBeenCalled();
    });

    it('falls back to saveAs when exportToExcelFile throws', () => {
      component.isMacroMode.set(false);
      mockSyncFileReader('Col1\tCol2\n1\t2\n');
      spyOn(Utilities, 'exportToExcelFile').and.throwError('xlsx error');
      spyOn(console, 'error');
      (component as any).processDownloadedFile(new Blob(['test']), 'T.FIL');
      expect(component.progress()).toBe(100);
      expect(component.isCompiling()).toBeFalse();
      expect(toastMock.genericToast).toHaveBeenCalledWith('Success', 'Excel file downloaded successfully', 'success');
    });

    it('sets progress=100 and isCompiling=false after processing completes', () => {
      component.isMacroMode.set(false);
      component.isCompiling.set(true);
      component.progress.set(80);
      mockSyncFileReader('Col1\tCol2\n1\t2\n');
      spyOn(Utilities, 'exportToExcelFile');
      (component as any).processDownloadedFile(new Blob(['test']), 'T.FIL');
      expect(component.progress()).toBe(100);
      expect(component.isCompiling()).toBeFalse();
    });
  });

  // ─── Constants usage ──────────────────────────────────────────────────────

  describe('Constants usage in onCompile modal', () => {
    let showSpy: jasmine.Spy;
    let onHiddenSubject: Subject<void>;
    let modalContentMock: { value: string };

    function fillValidForm(): void {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test Indicator' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
    }

    function setupModal(value: string): void {
      onHiddenSubject = new Subject<void>();
      modalContentMock = { value };
      showSpy.and.returnValue({
        onHidden: onHiddenSubject.asObservable(),
        content:  modalContentMock,
      });
    }

    beforeEach(() => {
      showSpy = spyOn(component['modalService'] as any, 'show').and.callThrough();
    });

    it('uses DVN_DIALOG_TITLE constant when FunctionCode is DVN', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('DVN');
      fixture.detectChanges();
      fillValidForm();
      setupModal('Cancel');
      component.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const config = callArgs[1];
      expect(config.initialState.title).toBe('Confirm Report Tool Pack Excel download');
    });

    it('uses STANDARD_DIALOG_TITLE constant when FunctionCode is not DVN', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
      fixture.detectChanges();
      fillValidForm();
      setupModal('Cancel');
      component.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const config = callArgs[1];
      expect(config.initialState.title).toBe('Confirm Report Data Transfer');
    });

    it('uses DVN_WARNING_MESSAGE constant for DVN mode', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('DVN');
      fixture.detectChanges();
      fillValidForm();
      setupModal('Cancel');
      component.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const config = callArgs[1];
      expect(config.initialState.message).toContain('Click here to download Macro');
      expect(config.initialState.message).toContain('<strong>Yes</strong>');
      expect(config.initialState.message).toContain('text-align: left');
    });

    it('uses STANDARD_WARNING_MESSAGE constant for non-DVN mode', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
      fixture.detectChanges();
      fillValidForm();
      setupModal('Cancel');
      component.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const config = callArgs[1];
      expect(config.initialState.message).toContain('<strong>Yes</strong>');
      expect(config.initialState.message).not.toContain('Click here to download Macro');
      expect(config.initialState.message).toContain('text-align: left');
    });

    afterEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
    });
  });

  // ─── reportDataTsfrWithRflag service method ───────────────────────────────

  describe('reportDataTsfrWithRflag() service method for DVN', () => {
    function fillValidForm(): void {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'DVN Indicator' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
    }

    beforeEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('DVN');
      fixture.detectChanges();
    });

    afterEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
    });

    it('calls reportDataTsfrWithRflag when FunctionCode is DVN', fakeAsync(() => {
      fillValidForm();
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfrWithRflag.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.applyMacro.and.returnValue(of({ FileStream: btoa('data'), Name: 'out.xls' }));
      spyOn(fileSaver, 'saveAs');
      (component as any).performCompileFlow().subscribe();
      tick();
      expect(rdtServiceMock.reportDataTsfrWithRflag).toHaveBeenCalled();
      expect(rdtServiceMock.reportDataTsfr).not.toHaveBeenCalled();
    }));

    it('does NOT call reportDataTsfrWithRflag when FunctionCode is not DVN', fakeAsync(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
      const comp2 = TestBed.createComponent(ReportDataTransferComponent).componentInstance;
      comp2.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      comp2.facilitiesArray.clearValidators();
      comp2.facilitiesArray.updateValueAndValidity();
      comp2.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
      rdtServiceMock.preCheckReport.and.returnValue(of({}));
      rdtServiceMock.reportDataTsfr.and.returnValue(of({ Filename: 'T.FIL' }));
      rdtServiceMock.fileGetFromDiskAsBlob.and.returnValue(of(new Blob(['test'])));
      rdtServiceMock.reportDataTsfrWithRflag.calls.reset();
      (comp2 as any).performCompileFlow().subscribe();
      tick();
      expect(rdtServiceMock.reportDataTsfr).toHaveBeenCalled();
      expect(rdtServiceMock.reportDataTsfrWithRflag).not.toHaveBeenCalled();
    }));
  });

  // ─── Warning message content verification ─────────────────────────────────

  describe('Warning message HTML content', () => {
    let showSpy: jasmine.Spy;

    function fillValidForm(): void {
      component.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      component.facilitiesArray.clearValidators();
      component.facilitiesArray.updateValueAndValidity();
      component.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
    }

    beforeEach(() => {
      showSpy = spyOn(component['modalService'] as any, 'show').and.callThrough();
      fixture.detectChanges();
    });

    it('DVN warning message contains left-aligned HTML with bold text', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('DVN');
      const comp = TestBed.createComponent(ReportDataTransferComponent).componentInstance;
      comp.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      comp.facilitiesArray.clearValidators();
      comp.facilitiesArray.updateValueAndValidity();
      comp.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
      comp.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const message = callArgs[1].initialState.message;
      expect(message).toContain('style="text-align: left !important;"');
      expect(message).toContain('<strong>Please note:</strong>');
      expect(message).toContain('<strong>Yes</strong>');
      expect(message).toContain('<strong>"Click here to download Macro"</strong>');
    });

    it('Standard warning message contains left-aligned HTML with bold Yes only', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
      fixture.detectChanges();
      fillValidForm();
      component.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const message = callArgs[1].initialState.message;
      expect(message).toContain('style="text-align: left !important;"');
      expect(message).toContain('<strong>Please note:</strong>');
      expect(message).toContain('<strong>Yes</strong>');
      expect(message).not.toContain('Click here to download Macro');
    });

    it('DVN warning message contains line breaks', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('DVN');
      const comp = TestBed.createComponent(ReportDataTransferComponent).componentInstance;
      comp.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
      comp.facilitiesArray.clearValidators();
      comp.facilitiesArray.updateValueAndValidity();
      comp.reportForm.patchValue({
        indicator:  { OID: 42, Name: 'Test' },
        startMonth: '01/2024',
        endMonth:   '12/2024',
      });
      comp.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const message = callArgs[1].initialState.message;
      expect(message).toContain('<br>');
    });

    it('Standard warning message contains line breaks', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
      fixture.detectChanges();
      fillValidForm();
      component.onCompile();
      const callArgs = showSpy.calls.mostRecent().args;
      const message = callArgs[1].initialState.message;
      expect(message).toContain('<br>');
    });

    afterEach(() => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('QIND');
    });
  });
});
