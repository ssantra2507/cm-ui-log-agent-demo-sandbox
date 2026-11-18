import { Location } from '@angular/common';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { AccessLogAction, AccessLogApplication, Dictionary, MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EncFacilityChangeDataService } from 'src/cm-services/system-management/enc-facility-change.service';
import { EncMergeDataService } from 'src/cm-services/system-management/enc-merge.service';
import { EncMoveDataService } from 'src/cm-services/system-management/enc-move.service';
import { PatMergeDataService } from 'src/cm-services/system-management/pat-merge.service';
import { RecordDeleteDataService } from 'src/cm-services/system-management/record-delete.service';
import { SuspectDuplicateDataService } from 'src/cm-services/system-management/suspect-duplicate.service';

import { PatientDataManagementComponent } from './patient-data-management.component';
import {
  EncFacilityChangeState,
  MergeEncounterState,
  MergePatientState,
  MoveEncounterState,
  PatientDataManagementStorageEntity,
  PatientDataManagementTabId,
  RecordDeleteState,
} from './models/patient-data-management-tab';
import { emptySuspectDuplicateState } from './tabs/suspect-duplicate/suspect-duplicate-tab.component';

/**
 * Logic-level tests for the Patient / Encounter Data shell — mirrors `system-security.component.spec.ts`
 * (same `ModuleComponent` base, same constructor shape). The template is never rendered
 * (`fixture.detectChanges()` is not called, and the component's own template is overridden to an empty
 * one) because the behaviour under test — tab access/permissions, pill lifecycle, the Move Encounter
 * lock release, and the shell-level sidebar wiring — is all in the class; rendering Alloy's
 * `<sympl-tabs>` in ChromeHeadless adds nothing but flake.
 */
describe('PatientDataManagementComponent', () => {
  let component: PatientDataManagementComponent;
  let fixture: ComponentFixture<PatientDataManagementComponent>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let accessLogService: jasmine.SpyObj<AccessLogService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let router: jasmine.SpyObj<Router>;
  let location: jasmine.SpyObj<Location>;
  let encMove: jasmine.SpyObj<EncMoveDataService>;
  let encFacilityChange: jasmine.SpyObj<EncFacilityChangeDataService>;
  let encMerge: jasmine.SpyObj<EncMergeDataService>;
  let recordDelete: jasmine.SpyObj<RecordDeleteDataService>;
  let patMerge: jasmine.SpyObj<PatMergeDataService>;
  let suspectDuplicate: jasmine.SpyObj<SuspectDuplicateDataService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let functionCode = MidasFunctions.MVENC;

  const emptyMoveEncounterState = (): MoveEncounterState => ({
    sourcePatientOID: 0,
    sourcePatientLabel: '',
    sourcePatientDOB: '',
    sourcePatientMRN: '',
    sourcePatientMrnLabel: 'MRN / ID',
    encounters: [],
    selectedEncounterOID: 0,
    encounter: null,
    lockId: 0,
    lockMessage: '',
    destinationPatientOID: 0,
    destinationPatientLabel: '',
    destinationPatientDOB: '',
    destinationPatientMRN: '',
    destinationPatientMrnLabel: 'MRN / ID',
    panelOpen: false,
  });

  const emptyEncFacilityChangeState = (): EncFacilityChangeState => ({
    sourcePatientOID: 0,
    sourcePatientLabel: '',
    sourcePatientDOB: '',
    sourcePatientMRN: '',
    sourcePatientMrnLabel: 'MRN / ID',
    encounters: [],
    selectedEncounterOID: 0,
    lockId: 0,
    lockMessage: '',
    currentFacilityOID: 0,
    currentFacilityName: '',
    newFacilityOID: 0,
    newFacilityName: '',
    newFacilityCode: '',
    newFacilityError: '',
    panelOpen: false,
  });

  const emptyMergeEncounterState = (): MergeEncounterState => ({
    duplicateEncounterOID: 0,
    keeperEncounterOID: 0,
    patientOID: 0,
    keeperPickAllowed: false,
    refusalMessage: '',
    mergeLockHeld: false,
    pickedPatientDOB: '',
    pickedPatientMRN: '',
    pickedPatientMrnLabel: 'MRN / ID',
    selectedDuplicateLookup: null,
    selectedKeeperLookup: null,
  });

  const emptyMergePatientState = (): MergePatientState => ({
    sourcePatientOID: 0,
    sourcePatient: null,
    destinationPatientOID: 0,
    destinationPatient: null,
    lockHeld: false,
    lockMessage: '',
  });

  const emptyRecordDeleteState = (): RecordDeleteState => ({
    patientOID: 0,
    patientLabel: '',
    patientDOB: '',
    patientMRN: '',
    patientMrnLabel: 'MRN / ID',
    selectedNodeKey: '',
    expandedNodeKeys: [],
    tree: null,
    selectedRowIndex: -1,
    source: 'tree',
    scope: null,
    refusalMessage: '',
    deletionCount: 0,
  });

  beforeEach(() => {
    patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'getPatDemo']);

    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'getSubLevelSecurityLevelForFunction'],
      { loggedIn: true, loggingOut: false }
    );
    authenticationService.isUserLoggedIn.and.returnValue(true);
    // Full access by default: every function-coded tab is accessible (sub-level 0 = full access).
    authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(0);

    openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getItemList',
        'registerItem',
        'setItemRoute',
        'removeItem',
        'getItemIndexByProp',
        'selectItem',
        'getItem',
        'getItemProp',
        'setItemIsDirty',
        'setItemName',
        'setItemDescription',
        'setItemDescriptionMod',
        'setItemDescriptionType',
        'setItemKey',
        'cameFromWorklist',
        'getTraversalIndex',
        'getPreviousAvailablePill',
        'markTraversal',
      ],
      {
        pillCloseEvent: new Subject(),
        pillTabSwitch: new Subject(),
        // AB#1762452 (issue 1): `initializePageTracking` subscribes to this to re-assert pill selection.
        notifyPillEvent: new Subject(),
        accessArray: [],
        loadAction: null,
      }
    );
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.registerItem.and.returnValue(0);
    // -1 = fromStorage false (fresh open) by default; individual tests override for the restore path.
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.getTraversalIndex.and.returnValue(-1);
    openItemsService.getPreviousAvailablePill.and.returnValue(-1);
    openItemsService.getItem.and.returnValue({ componentKey: 'PatientDataManagement' } as any);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.cameFromWorklist.and.returnValue(false);

    accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.callFake(
      (_action: AccessLogAction, _oid: number, base: any) => ({ ...base, Action: AccessLogAction.Access } as any)
    );
    accessLogService.addAuditLog.and.returnValue(of(1));

    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    router = jasmine.createSpyObj('Router', ['navigate', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/patient-data-management/MVENC',
    });
    router.parseUrl.and.callFake(
      () => ({ root: { children: { primary: { segments: [{ path: 'patient-data-management' }, { path: 'MVENC' }] } } } }) as any
    );
    router.serializeUrl.and.callFake(
      (tree: any) => `/${(tree?.root?.children?.primary?.segments ?? []).map((segment: any) => segment.path).join('/')}`
    );

    location = jasmine.createSpyObj('Location', ['replaceState']);

    encMove = jasmine.createSpyObj('EncMoveDataService', ['releaseLock']);
    encMove.releaseLock.and.returnValue(of(true));

    encFacilityChange = jasmine.createSpyObj('EncFacilityChangeDataService', ['releaseLock']);
    encFacilityChange.releaseLock.and.returnValue(of(true));

    encMerge = jasmine.createSpyObj('EncMergeDataService', [
      'releaseLock',
      'getEncounterMergeInfo',
      'getEncounterPatientInfo',
      'checkEligible',
      'mergeEncounter',
    ]);
    encMerge.releaseLock.and.returnValue(of(true));
    encMerge.getEncounterMergeInfo.and.returnValue(of(null));
    encMerge.getEncounterPatientInfo.and.returnValue(of(null));
    encMerge.checkEligible.and.returnValue(of(false));
    encMerge.mergeEncounter.and.returnValue(of({ Succeeded: true, Message: '' }));

    recordDelete = jasmine.createSpyObj('RecordDeleteDataService', [
      'getRecordTree',
      'getRecordTreeDetails',
      'deletePatient',
      'deleteEncounter',
      'deleteEpisodes',
      'deleteSingleEpisode',
      'releaseLock',
    ]);
    recordDelete.getRecordTree.and.returnValue(of({} as any));
    recordDelete.getRecordTreeDetails.and.returnValue(of({} as any));
    recordDelete.releaseLock.and.returnValue(of(true));

    patMerge = jasmine.createSpyObj('PatMergeDataService', ['getPatient', 'acquireLock', 'mergePatient', 'releaseLock']);
    patMerge.getPatient.and.returnValue(of(null as any));
    patMerge.acquireLock.and.returnValue(of({ Locked: true, Message: '' }));
    patMerge.mergePatient.and.returnValue(of({ Succeeded: true, Message: '' }));
    patMerge.releaseLock.and.returnValue(of(true));

    // Only the shell's own eager `inject(SuspectDuplicateDataService)` field needs this to resolve —
    // the tab's template is never rendered here (see the class doc above), so no return value is wired.
    suspectDuplicate = jasmine.createSpyObj('SuspectDuplicateDataService', [
      'getQueue',
      'navigate',
      'resolveOIDs',
      'processRequests',
      'releaseLock',
    ]);
    suspectDuplicate.releaseLock.and.returnValue(of(true));

    toastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast', 'successToast']);

    const modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount', 'hide'], {
      onHide: new Subject(),
      onHidden: new Subject(),
    });
    modalService.getModalsCount.and.returnValue(0);
    modalService.show.and.returnValue({ content: {}, hide: () => undefined } as unknown as BsModalRef);

    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    const rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'setclickedcancelformStatus',
      'getInterQualValue',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    TestBed.configureTestingModule({
      imports: [PatientDataManagementComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: UntypedFormBuilder, useValue: new UntypedFormBuilder() },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: (key: string) => (key === 'FunctionCode' ? functionCode : null) } },
          },
        },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['removeLock']) },
        {
          provide: CoreService,
          useValue: jasmine.createSpyObj('CoreService', ['getSecureComment'], {
            countOfDocument: signal(false),
            listOfDocument: signal(null),
          }),
        },
        { provide: AccessLogService, useValue: accessLogService },
        {
          provide: FieldRulesService,
          useValue: jasmine.createSpyObj('FieldRulesService', ['getFieldRules'], {
            showRules$: new BehaviorSubject(false),
            userFieldLoaded$: new BehaviorSubject(false),
          }),
        },
        { provide: LoaderService, useValue: { isLoading: new BehaviorSubject(false) } },
        { provide: RulesService, useValue: rulesService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: helpService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: EncMoveDataService, useValue: encMove },
        { provide: EncFacilityChangeDataService, useValue: encFacilityChange },
        { provide: EncMergeDataService, useValue: encMerge },
        { provide: RecordDeleteDataService, useValue: recordDelete },
        { provide: PatMergeDataService, useValue: patMerge },
        { provide: SuspectDuplicateDataService, useValue: suspectDuplicate },
        { provide: Location, useValue: location },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: DictionaryService, useValue: jasmine.createSpyObj('DictionaryService', ['getDictionary']) },
        { provide: EncounterService, useValue: jasmine.createSpyObj('EncounterService', ['getEncounter']) },
        {
          provide: DocumentViewerService,
          useValue: jasmine.createSpyObj('DocumentViewerService', ['addDocumentToDocList']),
        },
        {
          provide: ApiCoreService,
          useValue: (() => {
            const apiCoreService = jasmine.createSpyObj('ApiCoreService', ['addAccessLog', 'getSiteParameter']);
            apiCoreService.getSiteParameter.and.returnValue(of(''));
            return apiCoreService;
          })(),
        },
        {
          provide: DocumentService,
          useValue: (() => {
            const documentService = jasmine.createSpyObj('DocumentService', ['documentCount', 'documentGenerateList']);
            documentService.documentCount.and.returnValue(of(0));
            documentService.documentGenerateList.and.returnValue(of({ Items: [] } as any));
            return documentService;
          })(),
        },
        {
          provide: SidebarCommentsService,
          useValue: (() => {
            const sidebar = jasmine.createSpyObj('SidebarCommentsService', [
              'getDocumentSidebarStatus',
              'getCommentSidebarStatus',
              'getCommentDetails',
              'setCommentSidebarStatus',
              'setDocumentSidebarStatus',
              'setCommentDetails',
              'setDocumentDetails',
            ]);
            sidebar.getDocumentSidebarStatus.and.returnValue(of(false));
            sidebar.getCommentSidebarStatus.and.returnValue(of(false));
            sidebar.getCommentDetails.and.returnValue(of(null));
            return sidebar;
          })(),
        },
        {
          provide: UIControlComponentService,
          useValue: jasmine.createSpyObj('UIControlComponentService', [
            'clearUIControlList',
            'addUIControl',
            'getUIControlList',
          ]),
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });

    TestBed.overrideComponent(PatientDataManagementComponent, { set: { template: '', imports: [], styles: [] } });
  });

  const create = (launchCode = MidasFunctions.MVENC) => {
    functionCode = launchCode;
    fixture = TestBed.createComponent(PatientDataManagementComponent);
    component = fixture.componentInstance;
    return component;
  };

  describe('construction', () => {
    it('survives the base constructor', () => {
      expect(() => create()).not.toThrow();
      expect(component.title).toBe('Patient Data Management');
    });
  });

  describe('ngOnInit', () => {
    it('should clear any patient context left over from the previous screen (CF-030)', () => {
      create();
      component.ngOnInit();
      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    it('should read functionCode from the route paramMap', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      expect(component.functionCode).toBe(MidasFunctions.MVENC);
    });

    it('should disable route reuse so a Favorite/mega-menu re-launch always re-runs ngOnInit', () => {
      create();
      component.ngOnInit();
      expect((router.routeReuseStrategy.shouldReuseRoute as any)()).toBeFalse();
    });

    it('should default theData to { OID: 0 } when nothing was set', () => {
      create();
      component.ngOnInit();
      expect(component.theData).toEqual(jasmine.objectContaining({ OID: 0 }));
    });

    it('should build an empty, always-pristine reactive form', () => {
      create();
      component.ngOnInit();
      expect(component.theForm.dirty).toBeFalse();
      expect(Object.keys(component.theForm.controls).length).toBe(0);
    });

    it('should compute accessibleTabs via setTabAccess', () => {
      create();
      component.ngOnInit();
      expect(component.accessibleTabs.length).toBeGreaterThan(0);
    });

    it('should log a shell Access entry on a fresh (non-restored) open', () => {
      create();
      component.ngOnInit();
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
    });
  });

  describe('getReactiveForm / getTabReferences / cleanUpForm / saveForm', () => {
    it('getReactiveForm() should return an empty FormGroup', () => {
      create();
      const group = component['getReactiveForm']();
      expect(Object.keys(group.controls).length).toBe(0);
    });

    it('getTabReferences() should return an empty ByField map, not null', () => {
      create();
      expect(component['getTabReferences']()).toEqual({ ByField: {} });
    });

    it('cleanUpForm() should not throw (nothing to normalise)', () => {
      create();
      expect(() => component['cleanUpForm']()).not.toThrow();
    });

    it('saveForm() should be a no-op when the Move Encounter tab is not mounted', () => {
      create();
      expect(() => component.saveForm()).not.toThrow();
    });

    it('saveForm() should call moveEncounter() on the mounted tab', () => {
      create();
      const moveEncounterSpy = jasmine.createSpy('moveEncounter');
      component.moveEncounterTabComponent = { moveEncounter: moveEncounterSpy } as any;

      component.saveForm();

      expect(moveEncounterSpy).toHaveBeenCalled();
    });

    // AB#1767619: Save Changes must keep the pill open, same as the footer's Merge patient button.
    it('saveForm() should call mergePatient(false) on the mounted tab when a merge is pending', () => {
      create();
      component['mergePatientState'] = {
        sourcePatientOID: 100,
        sourcePatient: null,
        destinationPatientOID: 200,
        destinationPatient: null,
        lockHeld: false,
        lockMessage: '',
      };
      const mergePatientSpy = jasmine.createSpy('mergePatient');
      component.mergePatientTabComponent = { mergePatient: mergePatientSpy } as any;

      component.saveForm();

      expect(mergePatientSpy).toHaveBeenCalledWith(false);
    });

    // Save Changes must keep the pill open, same as the footer's Merge encounter button (mirrors AB#1767619 for Merge Patient).
    it('saveForm() should call mergeEncounter(false) when Merge Encounter has duplicate picked', () => {
      create();
      component['mergeEncounterState'] = { ...emptyMergeEncounterState(), duplicateEncounterOID: 10 };
      const mergeEncounterSpy = jasmine.createSpy('mergeEncounter');
      component.mergeEncounterTabComponent = { mergeEncounter: mergeEncounterSpy } as any;

      component.saveForm();

      expect(mergeEncounterSpy).toHaveBeenCalledWith(false);
    });

    it('saveForm() should call mergeEncounter(false) when Merge Encounter has keeper picked', () => {
      create();
      component['mergeEncounterState'] = { ...emptyMergeEncounterState(), keeperEncounterOID: 20 };
      const mergeEncounterSpy = jasmine.createSpy('mergeEncounter');
      component.mergeEncounterTabComponent = { mergeEncounter: mergeEncounterSpy } as any;

      component.saveForm();

      expect(mergeEncounterSpy).toHaveBeenCalledWith(false);
    });

    it('saveForm() should call changeFacility() when facility change is pending with lock', () => {
      create();
      component['encFacilityChangeState'] = {
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 2,
        lockId: 5,
      };
      const changeFacilitySpy = jasmine.createSpy('changeFacility');
      component.changeEncounterFacilityTabComponent = { changeFacility: changeFacilitySpy } as any;

      component.saveForm();

      expect(changeFacilitySpy).toHaveBeenCalled();
    });

    // The Unsaved-Changes modal's Save Changes must commit the queue and keep the pill open on the
    // reloaded queue, exactly like the footer's own Process Requests button — never close it. Checked
    // first in saveForm(), ahead of Merge Patient/Merge Encounter/Change Facility.
    it('saveForm() should call processRequests(false) on the mounted tab when requests are pending', () => {
      create();
      component['suspectDuplicateState'] = {
        ...emptySuspectDuplicateState(),
        pendingMerge: [{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }],
      };
      const processRequestsSpy = jasmine.createSpy('processRequests');
      component.suspectDuplicateTabComponent = { processRequests: processRequestsSpy } as any;

      component.saveForm();

      expect(processRequestsSpy).toHaveBeenCalledWith(false);
    });

    it('saveForm() should call processRequests(false) when only a removal is pending', () => {
      create();
      component['suspectDuplicateState'] = {
        ...emptySuspectDuplicateState(),
        pendingRemove: [{ SelectedPatTPOOID: 2, SuspectedDupNumOID: 1 }],
      };
      const processRequestsSpy = jasmine.createSpy('processRequests');
      component.suspectDuplicateTabComponent = { processRequests: processRequestsSpy } as any;

      component.saveForm();

      expect(processRequestsSpy).toHaveBeenCalledWith(false);
    });

    // Suspected Duplicate is dispatched to FIRST — a pending queue must not fall through to a sibling
    // tab's own action even when that tab also happens to have state set.
    it('saveForm() should prefer processRequests(false) over mergePatient() when both are pending', () => {
      create();
      component['suspectDuplicateState'] = {
        ...emptySuspectDuplicateState(),
        pendingMerge: [{ SelectedPatTPOOID: 1, SuspectedDupNumOID: 1, MergeOption: 'left' }],
      };
      component['mergePatientState'] = {
        sourcePatientOID: 100,
        sourcePatient: null,
        destinationPatientOID: 200,
        destinationPatient: null,
        lockHeld: false,
        lockMessage: '',
      };
      const processRequestsSpy = jasmine.createSpy('processRequests');
      component.suspectDuplicateTabComponent = { processRequests: processRequestsSpy } as any;
      const mergePatientSpy = jasmine.createSpy('mergePatient');
      component.mergePatientTabComponent = { mergePatient: mergePatientSpy } as any;

      component.saveForm();

      expect(processRequestsSpy).toHaveBeenCalledWith(false);
      expect(mergePatientSpy).not.toHaveBeenCalled();
    });
  });

  describe('page-level footer: onSave / onCancel', () => {
    it('onSave(true) should call saveForm() when no specific tab is active', () => {
      create();
      const moveEncounterSpy = jasmine.createSpy('moveEncounter');
      component.moveEncounterTabComponent = { moveEncounter: moveEncounterSpy } as any;

      component.onSave(true);

      expect(moveEncounterSpy).toHaveBeenCalled();
    });

    it('onSave(null) should be a no-op regardless of active tab', () => {
      create();
      const moveEncounterSpy = jasmine.createSpy('moveEncounter');
      component.moveEncounterTabComponent = { moveEncounter: moveEncounterSpy } as any;

      component.onSave(null);

      expect(moveEncounterSpy).not.toHaveBeenCalled();
    });

    it('onSave(true) should call mergeEncounter(false) on the mounted Merge Encounter tab', () => {
      create();
      component['activeTabId'].set(PatientDataManagementTabId.MergeEncounter);
      const mergeEncounterSpy = jasmine.createSpy('mergeEncounter');
      component.mergeEncounterTabComponent = { mergeEncounter: mergeEncounterSpy } as any;

      component.onSave(true);

      expect(mergeEncounterSpy).toHaveBeenCalledWith(false);
    });

    it('onSave(true) should NOT reach saveForm() when Merge Encounter tab is active', () => {
      create();
      component['activeTabId'].set(PatientDataManagementTabId.MergeEncounter);
      component.mergeEncounterTabComponent = { mergeEncounter: jasmine.createSpy() } as any;
      const moveEncounterSpy = jasmine.createSpy('moveEncounter');
      component.moveEncounterTabComponent = { moveEncounter: moveEncounterSpy } as any;

      component.onSave(true);

      expect(moveEncounterSpy).not.toHaveBeenCalled();
    });

    it('onSave(true) should call requestDelete() when Record Delete tab is active', () => {
      create();
      component['activeTabId'].set(PatientDataManagementTabId.RecordDelete);
      const requestDeleteSpy = jasmine.createSpy('requestDelete');
      component.recordDeleteTabComponent = { requestDelete: requestDeleteSpy } as any;

      component.onSave(true);

      expect(requestDeleteSpy).toHaveBeenCalled();
    });

    it('onSave(true) should call mergePatient(false) when Merge Patient tab is active', () => {
      create();
      component['activeTabId'].set(PatientDataManagementTabId.MergePatient);
      const mergePatientSpy = jasmine.createSpy('mergePatient');
      component.mergePatientTabComponent = { mergePatient: mergePatientSpy } as any;

      component.onSave(true);

      expect(mergePatientSpy).toHaveBeenCalledWith(false);
    });

    it('onSave(true) should NOT reach mergeEncounter when Record Delete tab is active', () => {
      create();
      component['activeTabId'].set(PatientDataManagementTabId.RecordDelete);
      component.recordDeleteTabComponent = { requestDelete: jasmine.createSpy() } as any;
      const mergeEncounterSpy = jasmine.createSpy('mergeEncounter');
      component.mergeEncounterTabComponent = { mergeEncounter: mergeEncounterSpy } as any;

      component.onSave(true);

      expect(mergeEncounterSpy).not.toHaveBeenCalled();
    });

    it('onCancel() should delegate to cancelForm() with theForm, theData and accessLog when zero or one tab is active', () => {
      create();
      component.ngOnInit();
      const cancelFormSpy = spyOn(component, 'cancelForm');

      component.onCancel();

      expect(cancelFormSpy).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, false);
    });
  });

  describe('closeShell — cross-tab Unsaved-Changes gate (Cancel and pill "X" share this)', () => {
    let modalService: jasmine.SpyObj<BsModalService>;

    // AB#1770549: the dialog's tab list is now built from the same narrow "pending save" predicates
    // `computeIsDirty()` uses, not merely "a patient is loaded" — so these fixtures must give each tab a
    // genuinely pending, unsaved edit (CFAC: a locked encounter *and* a new facility chosen; Move
    // Encounter: a destination patient picked), not just a `sourcePatientOID`.
    const twoTabsActive = (): void => {
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        sourcePatientOID: 100,
        selectedEncounterOID: 10,
        newFacilityOID: 20,
        lockId: 1,
      });
      component.onMoveEncounterStateChange({
        ...emptyMoveEncounterState(),
        sourcePatientOID: 200,
        destinationPatientOID: 201,
      });
    };

    beforeEach(() => {
      create();
      component.ngOnInit();
      modalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
    });

    it('onCancel() should raise the multi-tab warning (not cancelForm directly) when two tabs are active', () => {
      twoTabsActive();
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.calls.reset();

      component.onCancel();

      expect(modalService.show).toHaveBeenCalled();
      expect(cancelFormSpy).not.toHaveBeenCalled();
    });

    it('should name both active tabs in the multi-tab warning message', () => {
      twoTabsActive();
      modalService.show.calls.reset();

      component.onCancel();

      const messageText = (modalService.show.calls.mostRecent().args[1] as any).initialState.message;
      expect(messageText).toContain('Change Encounter Facility');
      expect(messageText).toContain('Move Encounter');
    });

    it('should bypass the base Unsaved-Changes modal and leave when the multi-tab warning is confirmed with Discard Changes', () => {
      twoTabsActive();
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.and.returnValue({ content: { value: 'Discard' }, hide: () => undefined } as unknown as BsModalRef);

      component.onCancel();
      modalService.onHide.next(undefined as any);

      expect(cancelFormSpy).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, true);
    });

    it('should stay on the page and not call cancelForm when the multi-tab warning is answered Cancel', () => {
      twoTabsActive();
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.and.returnValue({ content: { value: 'Cancel' }, hide: () => undefined } as unknown as BsModalRef);

      component.onCancel();
      modalService.onHide.next(undefined as any);

      expect(cancelFormSpy).not.toHaveBeenCalled();
    });

    it('should offer Cancel and Discard Changes buttons, not a bare Yes/No', () => {
      twoTabsActive();
      modalService.show.calls.reset();

      component.onCancel();

      const buttons = (modalService.show.calls.mostRecent().args[1] as any).initialState.responseButtons;
      expect(buttons.map((b: any) => b.text)).toEqual(['Cancel', 'Discard Changes']);
    });

    it('should list each active tab on its own line, not comma-joined on one line', () => {
      twoTabsActive();
      modalService.show.calls.reset();

      component.onCancel();

      const messageText = (modalService.show.calls.mostRecent().args[1] as any).initialState.message;
      expect(messageText).not.toContain('Change Encounter Facility, Move Encounter');
      expect(messageText).toContain('Change Encounter Facility<br>Move Encounter');
    });

    it('should not stack a second multi-tab warning when one is already open', () => {
      twoTabsActive();
      modalService.show.calls.reset();
      modalService.getModalsCount.and.returnValue(1);

      component.onCancel();

      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should unsubscribe the multi-tab warning listener on component destroy', () => {
      twoTabsActive();
      modalService.show.calls.reset();

      component.onCancel();
      const trackedSub = component['subSink']['_subs'].at(-1) as any;
      expect(trackedSub.closed).toBeFalse();

      component.ngOnDestroy();

      expect(trackedSub.closed).toBeTrue();
    });

    it('should still show the base single-tab Unsaved-Changes flow (no multi-tab warning) when only one tab is active, naming that tab', () => {
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        sourcePatientOID: 100,
        selectedEncounterOID: 10,
        newFacilityOID: 20,
        lockId: 1,
      });
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.calls.reset();

      component.onCancel();

      expect(modalService.show).not.toHaveBeenCalled();
      expect(cancelFormSpy).toHaveBeenCalledWith(
        component.theForm,
        component.theData,
        component.accessLog,
        false,
        'You have unsaved changes in the following tab:<br>Change Encounter Facility<br>Would you like to save your changes before closing this page?'
      );
    });

    it('should put the single dirty tab\'s name on its own line, not inline in the sentence', () => {
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        sourcePatientOID: 100,
        selectedEncounterOID: 10,
        newFacilityOID: 20,
        lockId: 1,
      });
      const cancelFormSpy = spyOn(component, 'cancelForm');

      component.onCancel();

      const message = cancelFormSpy.calls.mostRecent().args[4] as string;
      expect(message).toContain('following tab:<br>Change Encounter Facility<br>Would you like');
    });

    it('pill "X" (pillCloseEvent) should route through the same multi-tab gate as Cancel', () => {
      twoTabsActive();
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.calls.reset();

      openItemsService.pillCloseEvent.next({ id: component['footerItemIndex'], closeDirtyForm: false } as any);

      expect(modalService.show).toHaveBeenCalled();
      expect(cancelFormSpy).not.toHaveBeenCalled();
    });

    it('pill "X" with closeDirtyForm=true should bypass the multi-tab gate entirely, matching a forced close', () => {
      twoTabsActive();
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.calls.reset();

      openItemsService.pillCloseEvent.next({ id: component['footerItemIndex'], closeDirtyForm: true } as any);

      expect(modalService.show).not.toHaveBeenCalled();
      expect(cancelFormSpy).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, true);
    });

    // The footer "X" on an *inactive* pill (navigated away from, not mounted) doesn't go through
    // `pillCloseEvent` — there is no mounted component to receive it. Instead the footer remounts this
    // screen (restoring from pill storage) and leaves `pendingCancelPillIndex` set; the base's
    // `ngAfterViewInit` -> `checkPendingCancel()` is the third path into this same gate.
    it('checkPendingCancel (inactive-pill remount) should route through the same multi-tab gate as Cancel', () => {
      twoTabsActive();
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.calls.reset();
      openItemsService.pendingCancelPillIndex = component['footerItemIndex'];

      component.ngAfterViewInit();

      expect(modalService.show).toHaveBeenCalled();
      expect(cancelFormSpy).not.toHaveBeenCalled();
      expect(openItemsService.pendingCancelPillIndex).toBeNull();
    });

    it('checkPendingCancel (inactive-pill remount) should name the single dirty tab, same as Cancel', () => {
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        sourcePatientOID: 100,
        selectedEncounterOID: 10,
        newFacilityOID: 20,
        lockId: 1,
      });
      const cancelFormSpy = spyOn(component, 'cancelForm');
      openItemsService.pendingCancelPillIndex = component['footerItemIndex'];

      component.ngAfterViewInit();

      expect(cancelFormSpy).toHaveBeenCalledWith(
        component.theForm,
        component.theData,
        component.accessLog,
        false,
        'You have unsaved changes in the following tab:<br>Change Encounter Facility<br>Would you like to save your changes before closing this page?'
      );
    });

    it('checkPendingCancel should do nothing when pendingCancelPillIndex does not match this pill', () => {
      twoTabsActive();
      const cancelFormSpy = spyOn(component, 'cancelForm');
      modalService.show.calls.reset();
      openItemsService.pendingCancelPillIndex = component['footerItemIndex'] + 1;

      component.ngAfterViewInit();

      expect(modalService.show).not.toHaveBeenCalled();
      expect(cancelFormSpy).not.toHaveBeenCalled();
      expect(openItemsService.pendingCancelPillIndex).toBe(component['footerItemIndex'] + 1);
    });

    it('should include Record Delete alongside another active tab in the multi-tab warning', () => {
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        sourcePatientOID: 100,
        selectedEncounterOID: 10,
        newFacilityOID: 20,
        lockId: 1,
      });
      component.onRecordDeleteStateChange({ ...emptyRecordDeleteState(), patientOID: 300 } as any);
      modalService.show.calls.reset();

      component.onCancel();

      const messageText = (modalService.show.calls.mostRecent().args[1] as any).initialState.message;
      expect(messageText).toContain('Change Encounter Facility');
      expect(messageText).toContain('Record Delete');
    });
  });

  describe('dirty tracking (destination-patient-picked -> Unsaved-Changes prompt)', () => {
    it('onMoveEncounterStateChange should mark theForm dirty once a destination patient is picked', () => {
      create();
      component.ngOnInit();
      openItemsService.setItemIsDirty.calls.reset();

      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), destinationPatientOID: 200 });

      expect(component.theForm.dirty).toBeTrue();
      expect(component.isDirty).toBeTrue();
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, true);
    });

    it('onMoveEncounterStateChange should mark theForm pristine again once the destination is cleared', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), destinationPatientOID: 200 });
      openItemsService.setItemIsDirty.calls.reset();

      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), destinationPatientOID: 0 });

      expect(component.theForm.dirty).toBeFalse();
      expect(component.isDirty).toBeFalse();
    });

    it('should explicitly clear the pill-level dirty flag once the destination is cleared', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), destinationPatientOID: 200 });
      openItemsService.setItemIsDirty.calls.reset();

      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), destinationPatientOID: 0 });

      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, false);
    });

    it('should NOT mark theForm dirty merely from opening the panel or picking a source patient', () => {
      create();
      component.ngOnInit();

      component.onMoveEncounterStateChange({
        ...emptyMoveEncounterState(),
        sourcePatientOID: 100,
        selectedEncounterOID: 10,
        panelOpen: true,
        destinationPatientOID: 0,
      });

      expect(component.theForm.dirty).toBeFalse();
    });

    it('should reapply a restored dirty flag onto theForm', () => {
      create();
      component.ngOnInit();
      const stored = {
        functionCode: MidasFunctions.MVENC,
        theData: { OID: 0, moveEncounter: { ...emptyMoveEncounterState(), destinationPatientOID: 200 } },
        activeTabId: PatientDataManagementTabId.MoveEncounter,
        selectedTab: 'Move Encounter',
        isDirty: true,
      } as PatientDataManagementStorageEntity;

      openItemsService.setItemIsDirty.calls.reset();
      component.isDirty = stored.isDirty;
      component['assignDataFromStorage'](stored);
      component.setFormStatus();
      component['openItemsService'].setItemIsDirty(component.footerItemIndex, component.isDirty);

      expect(component.theForm.dirty).toBeTrue();
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, true);
    });

    it('should mark dirty when merge encounter has duplicate encounter picked', () => {
      create();
      component.ngOnInit();

      component.onMergeEncounterStateChange({ ...emptyMergeEncounterState(), duplicateEncounterOID: 10 });

      expect(component.isDirty).toBeTrue();
    });

    it('should mark dirty when merge encounter has keeper encounter picked', () => {
      create();
      component.ngOnInit();

      component.onMergeEncounterStateChange({ ...emptyMergeEncounterState(), keeperEncounterOID: 20 });

      expect(component.isDirty).toBeTrue();
    });

    it('should mark dirty when merge patient has complete distinct pair', () => {
      create();
      component.ngOnInit();

      component.onMergePatientStateChange({
        ...emptyMergePatientState(),
        sourcePatientOID: 100,
        destinationPatientOID: 200,
      });

      expect(component.isDirty).toBeTrue();
    });

    it('should NOT mark dirty when merge patient has same patient for both', () => {
      create();
      component.ngOnInit();

      component.onMergePatientStateChange({
        ...emptyMergePatientState(),
        sourcePatientOID: 100,
        destinationPatientOID: 100,
      });

      expect(component.isDirty).toBeFalse();
    });

    it('should mark dirty when facility change has encounter, new facility AND lock', () => {
      create();
      component.ngOnInit();

      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 2,
        lockId: 5,
      });

      expect(component.isDirty).toBeTrue();
    });

    it('should NOT mark dirty when facility change has no lock', () => {
      create();
      component.ngOnInit();

      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 2,
        lockId: 0,
      });

      expect(component.isDirty).toBeFalse();
    });
  });

  describe('pill selection re-assert on notifyPillEvent (AB#1762452)', () => {
    const notifyPillEvent = (): Subject<void> => (openItemsService as any).notifyPillEvent as Subject<void>;

    it('should re-select this pill when a notifyPillEvent left it un-selected', () => {
      create();
      component.ngOnInit();
      openItemsService.getItem.and.returnValue({ isHidden: false, selected: false } as any);
      openItemsService.selectItem.calls.reset();

      notifyPillEvent().next();

      expect(openItemsService.selectItem).toHaveBeenCalledWith(component.footerItemIndex);
    });

    it('should not re-select when this pill is already selected', () => {
      create();
      component.ngOnInit();
      openItemsService.getItem.and.returnValue({ isHidden: false, selected: true } as any);
      openItemsService.selectItem.calls.reset();

      notifyPillEvent().next();

      expect(openItemsService.selectItem).not.toHaveBeenCalled();
    });

    it('should not re-select a hidden pill (it is no longer a visible tab)', () => {
      create();
      component.ngOnInit();
      openItemsService.getItem.and.returnValue({ isHidden: true, selected: false } as any);
      openItemsService.selectItem.calls.reset();

      notifyPillEvent().next();

      expect(openItemsService.selectItem).not.toHaveBeenCalled();
    });

    it('should not throw when this pill no longer exists', () => {
      create();
      component.ngOnInit();
      openItemsService.getItem.and.returnValue(null);
      openItemsService.selectItem.calls.reset();

      expect(() => notifyPillEvent().next()).not.toThrow();
      expect(openItemsService.selectItem).not.toHaveBeenCalled();
    });
  });

  describe('success handlers', () => {
    /** AB#1778958: closing the page exits each tab's Access row (EntryLog false); what must never appear is a
     * second ENTRY row (EntryLog true) from the success handler. */
    const entryPosts = () =>
      accessLogService.addAuditLog.calls.allArgs().filter(([log]: any[]) => log?.EntryLog === true);

    it('onMoveEncounterSucceeded should navigate away (save-and-close)', () => {
      create();
      component.ngOnInit();

      component.onMoveEncounterSucceeded();

      expect(router.navigate).toHaveBeenCalled();
    });

    it('onMoveEncounterSucceeded should NOT post a second audit entry', () => {
      create();
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onMoveEncounterSucceeded();

      expect(entryPosts()).toEqual([]);
    });

    it('onMoveEncounterSucceeded should NOT show a second success toast', () => {
      create();
      component.ngOnInit();

      component.onMoveEncounterSucceeded();

      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('onEncFacilityChangeSucceeded should navigate away without logging or toasting', () => {
      create();
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onEncFacilityChangeSucceeded();

      expect(router.navigate).toHaveBeenCalled();
      expect(entryPosts()).toEqual([]);
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('onMergeEncounterSucceeded should navigate away without logging or toasting', () => {
      create();
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onMergeEncounterSucceeded();

      expect(router.navigate).toHaveBeenCalled();
      expect(entryPosts()).toEqual([]);
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('onMergePatientSucceeded should navigate away without logging or toasting', () => {
      create();
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onMergePatientSucceeded();

      expect(router.navigate).toHaveBeenCalled();
      expect(entryPosts()).toEqual([]);
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('onRecordDeleteSucceeded should clear dirty and save to session storage', () => {
      create();
      component.ngOnInit();
      component.isDirty = true;
      spyOn<any>(component, 'saveDataToSessionStorage');

      component.onRecordDeleteSucceeded();

      expect(component.isDirty).toBeFalse();
      expect(component['saveDataToSessionStorage']).toHaveBeenCalled();
    });
  });

  describe('tab access (setTabAccess, via ngOnInit)', () => {
    it('should render every tab when the user has full access', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(0);
      create();
      component.ngOnInit();

      expect(component.accessibleTabs.map((tab) => tab.id)).toContain(PatientDataManagementTabId.MoveEncounter);
      expect(component.hasNoAccessibleTab).toBeFalse();
    });

    it('should render no tabs when the user has no access to any of the five function codes', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      create();
      component.ngOnInit();

      expect(component.accessibleTabs.length).toBe(0);
    });

    it('hasNoAccessibleTab should be true when the user has no access to any of the five function codes', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      create();
      component.ngOnInit();
      expect(component.hasNoAccessibleTab).toBeTrue();
    });

    it('should land on the tab matching the launching function code when accessible', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      expect(component.activeTabId()).toBe(PatientDataManagementTabId.MoveEncounter);
    });

    it('should fall back to the first implemented accessible tab when the launch code matches none', () => {
      create('SOME_OTHER_CODE' as MidasFunctions);
      component.ngOnInit();
      expect(component.activeTabId()).toBe(PatientDataManagementTabId.ChangeEncounterFacility);
    });
  });

  describe('logTabAccessOnce / logTabAccessLog (private, exercised via ngOnInit on a fresh open)', () => {
    it('should NOT log when the user is not logged in', () => {
      authenticationService.isUserLoggedIn.and.returnValue(false);
      Object.defineProperty(authenticationService, 'loggedIn', { value: false, configurable: true });
      create();
      component.ngOnInit();
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should log against the landed-on tab function code, with both patient/encounter OIDs at 0', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();

      const logged = accessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.FunctionCode).toBe(MidasFunctions.MVENC);
      expect(logged.EncounterOID).toBe(0);
      expect(logged.PatientOID).toBe(0);
      expect(logged.EntryLog).toBeTrue();
    });

    it('should log the initial Access entry with AccessLogAction.Access', () => {
      create();
      component.ngOnInit();
      expect(accessLogService.setAccessLogAction).toHaveBeenCalledWith(AccessLogAction.Access, undefined, jasmine.anything());
    });

    it('should capture AccessLogID from the response when not already set', () => {
      accessLogService.addAuditLog.and.returnValue(of(999));
      create();
      component.ngOnInit();
      expect(component.AccessLogID).toBe(999);
    });

    it('should NOT log when accessLog.Action is null', () => {
      accessLogService.setAccessLogAction.and.returnValue({ Action: null } as any);
      create();
      component.ngOnInit();
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should handle addAuditLog error gracefully', () => {
      accessLogService.addAuditLog.and.returnValue(throwError(() => new Error('Audit failed')));
      spyOn(console, 'error');
      create();

      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should NOT log Access again for the same tab if it is re-selected after initial open', () => {
      create(MidasFunctions.CFAC); // opens directly on Change Encounter Facility
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 },
      });
      accessLogService.addAuditLog.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.ChangeEncounterFacility), index: 0 },
      });

      // Back on the tab the page originally opened on and already logged Access for — no second entry.
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    describe('Suspected Duplicate — pinned legacy-matching shape (AB#1771383)', () => {
      // The exact 18 keys confirmed live to produce exactly one legacy-matching Access row — see
      // `logTabAccessLog`'s own `satisfies Pick<AccessLog, ...>` literal. Asserted as a whole object
      // (not key-by-key) so a future accidental field addition/removal shows up as a single failing
      // assertion instead of silently passing because nobody added a matching new `expect`.
      const expectedShape = {
        Action: AccessLogAction.Access,
        DataSaved: false,
        DictionaryNumber: Dictionary.None,
        DictionaryOID: 0,
        EmployeeOID: 0,
        EmerAccessActivateorEnd: false,
        EncounterOID: 0,
        EntryLog: true,
        FunctionCode: MidasFunctions.SDUP,
        NonPatientName: '',
        OID: 0,
        PatientOID: 0,
        UserDefinitionOID: 0,
        IncorrectFacilityOID: 0,
        IncorrectPatientOID: 0,
        IncorrectEncounterOID: 0,
        DataDeletedUsingFunction: false,
        Application: AccessLogApplication.Web,
      };

      it('should log exactly the pinned shape when the page opens directly on Suspected Duplicate', () => {
        create(MidasFunctions.SDUP);
        component.ngOnInit();

        const logged = accessLogService.addAuditLog.calls.mostRecent().args[0];
        expect(logged).toEqual(expectedShape);
      });

      it('should log exactly the pinned shape when switching to Suspected Duplicate from another tab', () => {
        create(MidasFunctions.CFAC); // opens on Change Encounter Facility, then switches
        component.ngOnInit();
        accessLogService.addAuditLog.calls.reset();

        component.onTabSelect({
          detail: { name: component.tabLabel(PatientDataManagementTabId.SuspectDuplicate), index: 5 },
        });

        const logged = accessLogService.addAuditLog.calls.mostRecent().args[0];
        expect(logged).toEqual(expectedShape);
      });

      it('should NOT carry GenericID or FocusName — the two fields legacy sends neither of', () => {
        create(MidasFunctions.SDUP);
        component.ngOnInit();

        const logged = accessLogService.addAuditLog.calls.mostRecent().args[0];
        expect(logged.GenericID).toBeUndefined();
        expect(logged.FocusName).toBeUndefined();
      });

      it('should NOT go through setAccessLogAction/GetDefaultAccessLog — the shared builder every other tab uses', () => {
        create(MidasFunctions.SDUP);
        component.ngOnInit();

        expect(accessLogService.setAccessLogAction).not.toHaveBeenCalled();
      });

      it('should still log GenericID for a non-Suspected-Duplicate tab (regression anchor)', () => {
        create(MidasFunctions.MVENC);
        component.ngOnInit();

        const logged = accessLogService.addAuditLog.calls.mostRecent().args[0];
        expect(logged.GenericID).toBe(MidasFunctions.MVENC);
      });
    });
  });

  describe('getTabAccessLogId — tab-specific access log ID retrieval (AB#1767077)', () => {
    it('should return 0 when no Access log has been written for the tab yet', () => {
      create();
      // Don't call ngOnInit, so no access log is created
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MoveEncounter)).toBe(0);
    });

    it('should return the access log ID for the tab that was opened', () => {
      accessLogService.addAuditLog.and.returnValue(of(123));
      create(MidasFunctions.MVENC);
      component.ngOnInit();

      expect(component.getTabAccessLogId(PatientDataManagementTabId.MoveEncounter)).toBe(123);
    });

    it('should return 0 for tabs that have not been accessed yet in this session', () => {
      accessLogService.addAuditLog.and.returnValue(of(123));
      create(MidasFunctions.MVENC);
      component.ngOnInit();

      expect(component.getTabAccessLogId(PatientDataManagementTabId.MergePatient)).toBe(0);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.RecordDelete)).toBe(0);
    });

    it('should track different access log IDs for each tab independently', () => {
      create(MidasFunctions.CFAC);
      accessLogService.addAuditLog.and.returnValue(of(100));
      component.ngOnInit();

      accessLogService.addAuditLog.and.returnValue(of(200));
      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 },
      });

      accessLogService.addAuditLog.and.returnValue(of(300));
      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergePatient), index: 2 },
      });

      expect(component.getTabAccessLogId(PatientDataManagementTabId.ChangeEncounterFacility)).toBe(100);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MoveEncounter)).toBe(200);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MergePatient)).toBe(300);
    });

    it('should return the same ID when queried multiple times for the same tab', () => {
      accessLogService.addAuditLog.and.returnValue(of(456));
      create(MidasFunctions.MG);
      component.ngOnInit();

      expect(component.getTabAccessLogId(PatientDataManagementTabId.MergePatient)).toBe(456);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MergePatient)).toBe(456);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MergePatient)).toBe(456);
    });

    it('should be used to pass tab-specific access log ID to Record Delete tab component', () => {
      accessLogService.addAuditLog.and.returnValue(of(999));
      create(MidasFunctions.PTDEL);
      component.ngOnInit();

      // The template uses [entryAccessLogID]="getTabAccessLogId(TabId.RecordDelete)"
      // so we verify the method returns the correct ID that will be passed down
      expect(component.getTabAccessLogId(PatientDataManagementTabId.RecordDelete)).toBe(999);
    });

    it('should ensure each tab gets its own access log ID even when switching quickly', () => {
      create(MidasFunctions.MVENC);
      accessLogService.addAuditLog.and.returnValue(of(111));
      component.ngOnInit();

      // Quickly switch through multiple tabs
      accessLogService.addAuditLog.and.returnValue(of(222));
      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergePatient), index: 2 },
      });

      accessLogService.addAuditLog.and.returnValue(of(333));
      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.RecordDelete), index: 4 },
      });

      // Each tab should retain its own unique access log ID
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MoveEncounter)).toBe(111);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MergePatient)).toBe(222);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.RecordDelete)).toBe(333);
    });

    it('should prevent server-side Modify entries from updating the wrong tab access log', () => {
      // This is the bug we fixed: without tab-specific IDs, the server would update
      // the wrong tab's access log (e.g., CFAC instead of MG)
      accessLogService.addAuditLog.and.returnValue(of(100));
      create(MidasFunctions.CFAC);
      component.ngOnInit();

      accessLogService.addAuditLog.and.returnValue(of(200));
      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergePatient), index: 2 },
      });

      // Each tab's own Access row id is tracked separately: 200 (MG's log), not 100 (CFAC's log)
      expect(component.getTabAccessLogId(PatientDataManagementTabId.MergePatient)).toBe(200);
      expect(component.getTabAccessLogId(PatientDataManagementTabId.ChangeEncounterFacility)).toBe(100);
    });
  });

  describe('focusSiblingTab (private — the listenForSiblingTabSwitch callback)', () => {
    it('should switch to the requested tab and sync the pill', () => {
      create();
      component.ngOnInit();

      component['focusSiblingTab'](PatientDataManagementTabId.MergePatient);

      expect(component.activeTabId()).toBe(PatientDataManagementTabId.MergePatient);
      expect(component.selectedTab).toBe(component.tabLabel(PatientDataManagementTabId.MergePatient));
    });

    it('should do nothing when the tab is already active', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      const before = component.activeTabId();

      component['focusSiblingTab'](PatientDataManagementTabId.MoveEncounter);

      expect(component.activeTabId()).toBe(before);
    });

    it('should do nothing when the tab id is not accessible', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      create();
      component.ngOnInit();
      const before = component.activeTabId();

      component['focusSiblingTab'](PatientDataManagementTabId.MoveEncounter);

      expect(component.activeTabId()).toBe(before);
    });
  });

  describe('initializePageTracking — footer/sibling-switch ordering and clean Route', () => {
    // Regression coverage for the reported bug: updateMyFooter({ componentKey }) used to run AFTER
    // listenForSiblingTabSwitch, so a not-mounted-case sibling replay (a Favorites click landing here
    // while this pill sat open on a different tab elsewhere) would sync componentKey to the requested
    // tab and then have that immediately reverted back to the launch code — corrupting the pill's key
    // and, on the NEXT Favorites click, causing Navigation.renavigate() to miss it and open a duplicate
    // pill. Fixed order mirrors system-security.component.ts: assignDataFromStorage -> updateMyFooter ->
    // listenForSiblingTabSwitch -> access audit.

    it("should register the pill with the router's clean URL (no query params or fragment) as Route", () => {
      Object.defineProperty(router, 'url', {
        value: '/patient-data-management/MVENC?ref=fav#anchor',
        configurable: true,
      });

      create(MidasFunctions.MVENC);
      component.ngOnInit();

      expect(openItemsService.registerItem).toHaveBeenCalledWith(
        jasmine.any(String),
        jasmine.any(String),
        '/patient-data-management/MVENC',
        MidasFunctions.MVENC
      );
    });

    it("should not let the launch-code footer update revert a not-mounted-case sibling replay's componentKey correction", () => {
      // Simulate Navigation.renavigate() having re-navigated here (shell wasn't mounted) to switch to
      // Record Delete while the pill was launched on Change Encounter Facility.
      (router as any).currentNavigation = jasmine
        .createSpy('currentNavigation')
        .and.returnValue({ extras: { state: { navParams: { pillTabSwitchFunctionCode: MidasFunctions.PTDEL } } } });

      create(MidasFunctions.CFAC);
      component.ngOnInit();

      const mostRecentKeyCall = openItemsService.setItemKey.calls.mostRecent();
      expect(mostRecentKeyCall.args).toEqual([component.footerItemIndex, MidasFunctions.PTDEL]);
      expect(component.functionCode).toBe(MidasFunctions.PTDEL);
      expect(component.activeTabId()).toBe(PatientDataManagementTabId.RecordDelete);
    });

    it('should apply a live pillTabSwitch emission (mounted-shell case) and land on the requested sibling tab', () => {
      create(MidasFunctions.CFAC);
      component.ngOnInit();
      openItemsService.setItemKey.calls.reset();

      openItemsService.pillTabSwitch.next(MidasFunctions.PTDEL);

      expect(openItemsService.setItemKey).toHaveBeenCalledWith(component.footerItemIndex, MidasFunctions.PTDEL);
      expect(component.activeTabId()).toBe(PatientDataManagementTabId.RecordDelete);
    });
  });

  describe('onTabSelect', () => {
    it('should rewrite the pill URL when syncPillToTab runs for a real function code', () => {
      create();
      component.ngOnInit();

      component['syncPillToTab'](MidasFunctions.MVENC);

      expect(component.functionCode).toBe(MidasFunctions.MVENC);
      expect(location.replaceState).toHaveBeenCalledWith('/patient-data-management/MVENC');
    });

    it('should rewrite the pill URL to each coded sibling in turn when switching tabs', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      location.replaceState.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.RecordDelete), index: 4 },
      });

      expect(component.activeTabId()).toBe(PatientDataManagementTabId.RecordDelete);
      expect(component.functionCode).toBe(MidasFunctions.PTDEL);
      expect(location.replaceState).toHaveBeenCalledWith('/patient-data-management/PTDEL');

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 },
      });

      expect(component.activeTabId()).toBe(PatientDataManagementTabId.MoveEncounter);
      expect(component.functionCode).toBe(MidasFunctions.MVENC);
      expect(location.replaceState).toHaveBeenCalledWith('/patient-data-management/MVENC');
    });

    it('should do nothing when the label does not match any accessible tab', () => {
      create();
      component.ngOnInit();
      const before = component.activeTabId();

      component.onTabSelect({ detail: { name: 'No Such Tab', index: 0 } });

      expect(component.activeTabId()).toBe(before);
    });

    it('should NOT call syncPillToTab (no URL rewrite) when re-selecting the already-active tab', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      location.replaceState.calls.reset();

      component.onTabSelect({ detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 } });

      expect(location.replaceState).not.toHaveBeenCalled();
    });

    it('should not rewrite the URL when the current route has no path segments', () => {
      router.parseUrl.and.returnValue({ root: { children: { primary: undefined } } } as any);
      create();
      component.ngOnInit();

      expect(() =>
        component.onTabSelect({ detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 } })
      ).not.toThrow();
      expect(location.replaceState).not.toHaveBeenCalled();
    });

    it('should release record delete lock when switching away from Record Delete tab', () => {
      create();
      component.ngOnInit();
      component['activeTabId'].set(PatientDataManagementTabId.RecordDelete);
      component['recordDeleteState'] = { ...emptyRecordDeleteState(), patientOID: 100 };

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 },
      });

      expect(recordDelete.releaseLock).toHaveBeenCalled();
    });

    it('should NOT release record delete lock when switching from non-RecordDelete tab', () => {
      create();
      component.ngOnInit();
      component['activeTabId'].set(PatientDataManagementTabId.MoveEncounter);
      recordDelete.releaseLock.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergePatient), index: 2 },
      });

      expect(recordDelete.releaseLock).not.toHaveBeenCalled();
    });

    it('should NOT release the Change Encounter Facility record lock when switching away from that tab', () => {
      // Must survive a tab switch — it's the same record lock legacy's own independent MDI form holds
      // until closed, and same-session cross-tab contention (EncounterCrossScreenLockRegistry) can only
      // ever be detected by a sibling tab if this one's lock is still standing when it checks.
      create();
      component.ngOnInit();
      component['activeTabId'].set(PatientDataManagementTabId.ChangeEncounterFacility);
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), lockId: 55 });
      encFacilityChange.releaseLock.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 },
      });

      expect(encFacilityChange.releaseLock).not.toHaveBeenCalled();
    });

    it('should NOT release the Move Encounter record lock when switching away from that tab', () => {
      // Same reasoning as Change Encounter Facility above — releases only on Cancel, a different
      // encounter picked on the same tab, or page/pill teardown (cleanupPage), matching legacy.
      create();
      component.ngOnInit();
      component['activeTabId'].set(PatientDataManagementTabId.MoveEncounter);
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });
      encMove.releaseLock.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergePatient), index: 2 },
      });

      expect(encMove.releaseLock).not.toHaveBeenCalled();
    });

    it('should release the Merge Encounter session lock when switching away from that tab', () => {
      create();
      component.ngOnInit();
      component['activeTabId'].set(PatientDataManagementTabId.MergeEncounter);
      component.onMergeEncounterStateChange({ ...emptyMergeEncounterState(), mergeLockHeld: true });
      encMerge.releaseLock.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.RecordDelete), index: 4 },
      });

      expect(encMerge.releaseLock).toHaveBeenCalled();
    });

    it('should release the Merge Patient lock when switching away from that tab', () => {
      create();
      component.ngOnInit();
      component['activeTabId'].set(PatientDataManagementTabId.MergePatient);
      component.onMergePatientStateChange({ ...emptyMergePatientState(), lockHeld: true } as any);
      patMerge.releaseLock.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.ChangeEncounterFacility), index: 0 },
      });

      expect(patMerge.releaseLock).toHaveBeenCalled();
    });

    it('should not call any release endpoint when switching tabs while nothing is locked', () => {
      create();
      component.ngOnInit();
      encFacilityChange.releaseLock.calls.reset();
      encMove.releaseLock.calls.reset();
      encMerge.releaseLock.calls.reset();
      recordDelete.releaseLock.calls.reset();
      patMerge.releaseLock.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 },
      });

      expect(encFacilityChange.releaseLock).not.toHaveBeenCalled();
      expect(encMove.releaseLock).not.toHaveBeenCalled();
      expect(encMerge.releaseLock).not.toHaveBeenCalled();
      expect(recordDelete.releaseLock).not.toHaveBeenCalled();
      expect(patMerge.releaseLock).not.toHaveBeenCalled();
    });

    it('should log an Access entry for each new tab reached by switching, not just the one the page opened on', () => {
      create(MidasFunctions.CFAC); // opens directly on Change Encounter Facility
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 },
      });
      expect(accessLogService.addAuditLog.calls.mostRecent().args[0].FunctionCode).toBe(MidasFunctions.MVENC);
      accessLogService.addAuditLog.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergePatient), index: 2 },
      });
      expect(accessLogService.addAuditLog.calls.mostRecent().args[0].FunctionCode).toBe(MidasFunctions.MG);
      accessLogService.addAuditLog.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.RecordDelete), index: 4 },
      });
      expect(accessLogService.addAuditLog.calls.mostRecent().args[0].FunctionCode).toBe(MidasFunctions.PTDEL);
    });

    it('should log Access only once for a tab even if the user switches to it, away, and back to it again later', () => {
      create(MidasFunctions.MVENC); // opens directly on Move Encounter
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergeEncounter), index: 3 },
      });
      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      accessLogService.addAuditLog.calls.reset();

      // Back to Merge Encounter a second time — already logged once, must not log again.
      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.RecordDelete), index: 4 },
      });
      accessLogService.addAuditLog.calls.reset();

      component.onTabSelect({
        detail: { name: component.tabLabel(PatientDataManagementTabId.MergeEncounter), index: 3 },
      });

      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should not throw when selectedTab is empty', () => {
      create();
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });

    it('should call setActiveTab (via the base) when selectedTab is set', () => {
      create();
      component.ngOnInit();
      spyOn<any>(component, 'setActiveTab');

      component.ngAfterViewInit();

      expect(component['setActiveTab']).toHaveBeenCalled();
    });

    it('should handle noAccessBar gracefully when user has no accessible tabs', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      create();
      component.ngOnInit();

      // The noAccessBar ViewChild won't exist in the empty template override,
      // so we verify that ngAfterViewInit handles it gracefully with optional chaining
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });
  });

  describe('cleanupPage', () => {
    it('should release the lock held by the Move Encounter tab state', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });

      component.cleanupPage();

      expect(encMove.releaseLock).toHaveBeenCalledWith(77);
    });

    it('should also release an explicitly-passed lock id, deduplicated against the state lock', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });

      component.cleanupPage(77);

      expect(encMove.releaseLock).toHaveBeenCalledTimes(1);
    });

    it('should release a distinct extra lock id in addition to the state lock', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });

      component.cleanupPage(88);

      expect(encMove.releaseLock).toHaveBeenCalledWith(77);
      expect(encMove.releaseLock).toHaveBeenCalledWith(88);
    });

    it('should NOT call releaseLock when no lock is held anywhere', () => {
      create();
      component.ngOnInit();

      component.cleanupPage();

      expect(encMove.releaseLock).not.toHaveBeenCalled();
    });

    it('should zero the mirrored moveEncounterState lock id after releasing it', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });

      component.cleanupPage();

      expect(component['moveEncounterState']?.lockId).toBe(0);
    });

    it('should call the base cleanupPage with an explicit 0, not the released lock id', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });

      component.cleanupPage(77);

      const lockingService = TestBed.inject(LockingService) as jasmine.SpyObj<LockingService>;
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should release the lock held by the Change Encounter Facility tab state', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), lockId: 55 });

      component.cleanupPage();

      expect(encFacilityChange.releaseLock).toHaveBeenCalledWith(55);
    });

    it('should NOT release the Change Encounter Facility lock when none is held', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), lockId: 0 });

      component.cleanupPage();

      expect(encFacilityChange.releaseLock).not.toHaveBeenCalled();
    });

    it('should zero the mirrored encFacilityChangeState lock id after releasing it', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), lockId: 55 });

      component.cleanupPage();

      expect(component['encFacilityChangeState']?.lockId).toBe(0);
    });

    it('should release both the Move Encounter and Change Encounter Facility locks independently', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), lockId: 55 });

      component.cleanupPage();

      expect(encMove.releaseLock).toHaveBeenCalledWith(77);
      expect(encFacilityChange.releaseLock).toHaveBeenCalledWith(55);
    });

    it('should release merge encounter lock when held', () => {
      create();
      component.ngOnInit();
      component.onMergeEncounterStateChange({ ...emptyMergeEncounterState(), mergeLockHeld: true });

      component.cleanupPage();

      expect(encMerge.releaseLock).toHaveBeenCalled();
    });

    it('should NOT release merge encounter lock when not held', () => {
      create();
      component.ngOnInit();
      component.onMergeEncounterStateChange({ ...emptyMergeEncounterState(), mergeLockHeld: false });

      component.cleanupPage();

      expect(encMerge.releaseLock).not.toHaveBeenCalled();
    });

    it('should release record delete lock when state exists', () => {
      create();
      component.ngOnInit();
      component.onRecordDeleteStateChange({ ...emptyRecordDeleteState(), patientOID: 100 });

      component.cleanupPage();

      expect(recordDelete.releaseLock).toHaveBeenCalled();
    });

    it('should NOT release record delete lock when state is null', () => {
      create();
      component.ngOnInit();
      component['recordDeleteState'] = null;

      component.cleanupPage();

      expect(recordDelete.releaseLock).not.toHaveBeenCalled();
    });

    it('should release merge patient lock when held', () => {
      create();
      component.ngOnInit();
      component.onMergePatientStateChange({ ...emptyMergePatientState(), lockHeld: true });

      component.cleanupPage();

      expect(patMerge.releaseLock).toHaveBeenCalled();
    });

    it('should NOT release merge patient lock when not held', () => {
      create();
      component.ngOnInit();
      component.onMergePatientStateChange({ ...emptyMergePatientState(), lockHeld: false });

      component.cleanupPage();

      expect(patMerge.releaseLock).not.toHaveBeenCalled();
    });

    it('should handle encMove.releaseLock error gracefully', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), lockId: 77 });
      encMove.releaseLock.and.returnValue(throwError(() => new Error('Release failed')));
      spyOn(console, 'error');

      expect(() => component.cleanupPage()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });

    it('should handle encFacilityChange.releaseLock error gracefully', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), lockId: 55 });
      encFacilityChange.releaseLock.and.returnValue(throwError(() => new Error('Release failed')));
      spyOn(console, 'error');

      expect(() => component.cleanupPage()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });

    it('should handle encMerge.releaseLock error gracefully', () => {
      create();
      component.ngOnInit();
      component.onMergeEncounterStateChange({ ...emptyMergeEncounterState(), mergeLockHeld: true });
      encMerge.releaseLock.and.returnValue(throwError(() => new Error('Release failed')));
      spyOn(console, 'error');

      expect(() => component.cleanupPage()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });

    it('should handle recordDelete.releaseLock error gracefully', () => {
      create();
      component.ngOnInit();
      component.onRecordDeleteStateChange({ ...emptyRecordDeleteState(), patientOID: 100 });
      recordDelete.releaseLock.and.returnValue(throwError(() => new Error('Release failed')));
      spyOn(console, 'error');

      expect(() => component.cleanupPage()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });

    it('should handle patMerge.releaseLock error gracefully', () => {
      create();
      component.ngOnInit();
      component.onMergePatientStateChange({ ...emptyMergePatientState(), lockHeld: true });
      patMerge.releaseLock.and.returnValue(throwError(() => new Error('Release failed')));
      spyOn(console, 'error');

      expect(() => component.cleanupPage()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('state change handlers', () => {
    it('onEncFacilityChangeStateChange should mirror panelOpen onto encFacilityChangePanelOpen', () => {
      create();
      component.ngOnInit();

      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), panelOpen: true });

      expect(component.encFacilityChangePanelOpen()).toBeTrue();
    });

    it('onEncFacilityChangeStateChange should persist the state onto theData.encFacilityChange', () => {
      create();
      component.ngOnInit();
      const state = { ...emptyEncFacilityChangeState(), sourcePatientOID: 100 };

      component.onEncFacilityChangeStateChange(state);

      expect(component.theData?.encFacilityChange).toEqual(state);
    });

    it('onMoveEncounterStateChange should mirror panelOpen onto moveEncounterPanelOpen', () => {
      create();
      component.ngOnInit();

      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), panelOpen: true });

      expect(component.moveEncounterPanelOpen()).toBeTrue();
    });

    it('onMoveEncounterStateChange should persist the state onto theData.moveEncounter', () => {
      create();
      component.ngOnInit();
      const state = { ...emptyMoveEncounterState(), sourcePatientOID: 100 };

      component.onMoveEncounterStateChange(state);

      expect(component.theData.moveEncounter).toEqual(state);
    });

    it('onMergeEncounterStateChange should persist state onto theData.mergeEncounter', () => {
      create();
      component.ngOnInit();
      const state = { ...emptyMergeEncounterState(), duplicateEncounterOID: 10 };

      component.onMergeEncounterStateChange(state);

      expect(component.theData.mergeEncounter).toEqual(state);
    });

    it('onRecordDeleteStateChange should persist state without touching dirty flag', () => {
      create();
      component.ngOnInit();
      component.isDirty = false;
      const state = { ...emptyRecordDeleteState(), patientOID: 100 };

      component.onRecordDeleteStateChange(state);

      expect(component.theData.recordDelete).toEqual(state);
      expect(component.isDirty).toBeFalse();
    });

    it('onMergePatientStateChange should persist state onto theData.mergePatient', () => {
      create();
      component.ngOnInit();
      const state = { ...emptyMergePatientState(), sourcePatientOID: 100 };

      component.onMergePatientStateChange(state);

      expect(component.theData.mergePatient).toEqual(state);
    });
  });

  describe('isEncFacilityChangePending (via computeIsDirty / saveForm dispatch)', () => {
    it('should require lockId > 0, not just selectedEncounterOID and newFacilityOID', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 2,
        lockId: 0,
      });

      expect(component['isEncFacilityChangePending']()).toBeFalse();
    });

    it('should be true when the encounter, new facility, and lock are all present', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 2,
        lockId: 5,
      });

      expect(component['isEncFacilityChangePending']()).toBeTrue();
    });

    it('should be false when no encounter is selected, even with a facility and lock', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 0,
        newFacilityOID: 2,
        lockId: 5,
      });

      expect(component['isEncFacilityChangePending']()).toBeFalse();
    });

    it('should be false when no new facility is picked, even with an encounter and lock', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 0,
        lockId: 5,
      });

      expect(component['isEncFacilityChangePending']()).toBeFalse();
    });

    it('saveForm() should call changeFacility() on the mounted tab when a facility change is pending', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 2,
        lockId: 5,
      });
      const changeFacilitySpy = jasmine.createSpy('changeFacility');
      component.changeEncounterFacilityTabComponent = { changeFacility: changeFacilitySpy } as any;

      component.saveForm();

      expect(changeFacilitySpy).toHaveBeenCalled();
    });

    it('saveForm() should NOT call changeFacility() when the lock has been lost', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({
        ...emptyEncFacilityChangeState(),
        selectedEncounterOID: 10,
        newFacilityOID: 2,
        lockId: 0,
      });
      const changeFacilitySpy = jasmine.createSpy('changeFacility');
      component.changeEncounterFacilityTabComponent = { changeFacility: changeFacilitySpy } as any;
      const moveEncounterSpy = jasmine.createSpy('moveEncounter');
      component.moveEncounterTabComponent = { moveEncounter: moveEncounterSpy } as any;

      component.saveForm();

      expect(changeFacilitySpy).not.toHaveBeenCalled();
    });
  });

  describe('activePatientDataManagementTabNames', () => {
    it('should be empty when no sibling tab has any activity', () => {
      create();
      component.ngOnInit();

      expect(component.activePatientDataManagementTabNames()).toEqual([]);
    });

    it('should name Change Encounter Facility when it has a source patient selected', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), sourcePatientOID: 100 });

      expect(component.activePatientDataManagementTabNames()).toEqual(['Change Encounter Facility']);
    });

    it('should name Move Encounter when it has a source patient selected', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), sourcePatientOID: 100 });

      expect(component.activePatientDataManagementTabNames()).toEqual(['Move Encounter']);
    });

    it('should name Merge Patient when it has a source patient selected', () => {
      create();
      component.ngOnInit();
      component['mergePatientState'] = {
        sourcePatientOID: 100,
        sourcePatient: null,
        destinationPatientOID: 0,
        destinationPatient: null,
        lockHeld: false,
        lockMessage: '',
      };

      expect(component.activePatientDataManagementTabNames()).toEqual(['Merge Patient']);
    });

    it('should name Merge Encounter when it has a duplicate encounter picked', () => {
      create();
      component.ngOnInit();
      component['mergeEncounterState'] = { ...emptyMergeEncounterState(), duplicateEncounterOID: 10 };

      expect(component.activePatientDataManagementTabNames()).toEqual(['Merge Encounter']);
    });

    it('should name Merge Encounter when it has a keeper encounter picked', () => {
      create();
      component.ngOnInit();
      component['mergeEncounterState'] = { ...emptyMergeEncounterState(), keeperEncounterOID: 20 };

      expect(component.activePatientDataManagementTabNames()).toEqual(['Merge Encounter']);
    });

    it('should name every active tab, in tab order, when more than one has activity', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), sourcePatientOID: 100 });
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), sourcePatientOID: 200 });

      expect(component.activePatientDataManagementTabNames()).toEqual(['Change Encounter Facility', 'Move Encounter']);
    });

    describe('reference stability (template @Input binding)', () => {
      it('should return the SAME array reference across calls when nothing changed', () => {
        create();
        component.ngOnInit();

        const first = component.activePatientDataManagementTabNames();
        const second = component.activePatientDataManagementTabNames();

        expect(second).toBe(first);
      });

      it('should return a NEW array reference once the active tabs actually change', () => {
        create();
        component.ngOnInit();
        const before = component.activePatientDataManagementTabNames();

        component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), sourcePatientOID: 100 });
        const after = component.activePatientDataManagementTabNames();

        expect(after).not.toBe(before);
        expect(after).toEqual(['Change Encounter Facility']);
      });

      it('should return the SAME reference again once the new state settles', () => {
        create();
        component.ngOnInit();
        component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), sourcePatientOID: 100 });
        const first = component.activePatientDataManagementTabNames();

        const second = component.activePatientDataManagementTabNames();

        expect(second).toBe(first);
      });
    });
  });

  describe('siblingTabsUsingPatients', () => {
    it('should return empty array when no patient OIDs provided', () => {
      create();
      component.ngOnInit();

      expect(component.siblingTabsUsingPatients([])).toEqual([]);
    });

    it('should return empty array when only zero OIDs provided', () => {
      create();
      component.ngOnInit();

      expect(component.siblingTabsUsingPatients([0, 0])).toEqual([]);
    });

    it('should find Change Encounter Facility using a patient', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), sourcePatientOID: 100 });

      expect(component.siblingTabsUsingPatients([100])).toEqual(['Change Encounter Facility']);
    });

    it('should find Move Encounter using source patient', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), sourcePatientOID: 100 });

      expect(component.siblingTabsUsingPatients([100])).toEqual(['Move Encounter']);
    });

    it('should find Move Encounter using destination patient', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), destinationPatientOID: 200 });

      expect(component.siblingTabsUsingPatients([200])).toEqual(['Move Encounter']);
    });

    it('should find Merge Encounter using patient OID', () => {
      create();
      component.ngOnInit();
      component['mergeEncounterState'] = { ...emptyMergeEncounterState(), patientOID: 300 };

      expect(component.siblingTabsUsingPatients([300])).toEqual(['Merge Encounter']);
    });

    it('should find Record Delete using patient OID', () => {
      create();
      component.ngOnInit();
      component.onRecordDeleteStateChange({ ...emptyRecordDeleteState(), patientOID: 400 });

      expect(component.siblingTabsUsingPatients([400])).toEqual(['Record Delete']);
    });

    it('should find multiple tabs using different patients from the array', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), sourcePatientOID: 100 });
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), sourcePatientOID: 200 });

      expect(component.siblingTabsUsingPatients([100, 200])).toEqual(['Change Encounter Facility', 'Move Encounter']);
    });

    it('should not duplicate tab names when matching multiple OIDs', () => {
      create();
      component.ngOnInit();
      component.onMoveEncounterStateChange({
        ...emptyMoveEncounterState(),
        sourcePatientOID: 100,
        destinationPatientOID: 200,
      });

      expect(component.siblingTabsUsingPatients([100, 200])).toEqual(['Move Encounter']);
    });
  });

  describe('showMoveEncounterSidebar', () => {
    it('should be false when the panel is open but the active tab is NOT Move Encounter', () => {
      create();
      component.ngOnInit();
      component['focusSiblingTab'](PatientDataManagementTabId.MergePatient);
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), panelOpen: true });

      expect(component.showMoveEncounterSidebar()).toBeFalse();
    });

    it('should be false when Move Encounter is active but the panel is closed', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), panelOpen: false });

      expect(component.showMoveEncounterSidebar()).toBeFalse();
    });

    it('should be true only when Move Encounter is active AND the panel is open', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), panelOpen: true });

      expect(component.showMoveEncounterSidebar()).toBeTrue();
    });
  });

  describe('showEncFacilityChangeSidebar', () => {
    it('should be false when panel is open but active tab is NOT Change Encounter Facility', () => {
      create();
      component.ngOnInit();
      component['focusSiblingTab'](PatientDataManagementTabId.MoveEncounter);
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), panelOpen: true });

      expect(component.showEncFacilityChangeSidebar()).toBeFalse();
    });

    it('should be false when Change Encounter Facility is active but panel is closed', () => {
      create(MidasFunctions.CFAC);
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), panelOpen: false });

      expect(component.showEncFacilityChangeSidebar()).toBeFalse();
    });

    it('should be true only when Change Encounter Facility is active AND panel is open', () => {
      create(MidasFunctions.CFAC);
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), panelOpen: true });

      expect(component.showEncFacilityChangeSidebar()).toBeTrue();
    });
  });

  describe('showAnySidebar', () => {
    it('should be false when no sidebars are open', () => {
      create();
      component.ngOnInit();

      expect(component.showAnySidebar()).toBeFalse();
    });

    it('should be true when Move Encounter sidebar is showing', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), panelOpen: true });

      expect(component.showAnySidebar()).toBeTrue();
    });

    it('should be true when Change Encounter Facility sidebar is showing', () => {
      create(MidasFunctions.CFAC);
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), panelOpen: true });

      expect(component.showAnySidebar()).toBeTrue();
    });
  });

  describe('getDataToStore', () => {
    it('should return the persisted shell shape', () => {
      create(MidasFunctions.MVENC);
      component.ngOnInit();

      const stored = component['getDataToStore']() as PatientDataManagementStorageEntity;

      expect(stored.functionCode).toBe(MidasFunctions.MVENC);
      expect(stored.activeTabId).toBe(PatientDataManagementTabId.MoveEncounter);
      expect(stored.theData).toEqual(component.theData);
    });

    it('should fall back to the first tab id when activeTabId is null', () => {
      create();
      const stored = component['getDataToStore']() as PatientDataManagementStorageEntity;
      expect(stored.activeTabId).toBe(component.allTabs[0].id);
    });
  });

  describe('assignDataFromStorage', () => {
    it('should do nothing when stored is falsy', () => {
      create();
      component.ngOnInit();
      const before = component.theData;

      component['assignDataFromStorage'](null);

      expect(component.theData).toBe(before);
    });

    it('should restore theData, the mirrored move-encounter state, and the panel-open flag', () => {
      create();
      component.ngOnInit();
      const moveState: MoveEncounterState = { ...emptyMoveEncounterState(), sourcePatientOID: 100, panelOpen: true };
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.MVENC,
        theData: { OID: 0, moveEncounter: moveState },
        activeTabId: PatientDataManagementTabId.MoveEncounter,
        selectedTab: 'Move Encounter',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.restoredMoveEncounterState).toEqual(moveState);
      expect(component.moveEncounterPanelOpen()).toBeTrue();
    });

    it('should default restoredMoveEncounterState to null when theData carries no moveEncounter', () => {
      create();
      component.ngOnInit();
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.MVENC,
        theData: { OID: 0 },
        activeTabId: PatientDataManagementTabId.MoveEncounter,
        selectedTab: 'Move Encounter',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.restoredMoveEncounterState).toBeNull();
      expect(component.moveEncounterPanelOpen()).toBeFalse();
    });

    it('should restore Change Encounter Facility state', () => {
      create();
      component.ngOnInit();
      const facilityState: EncFacilityChangeState = {
        ...emptyEncFacilityChangeState(),
        sourcePatientOID: 100,
        panelOpen: true,
      };
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.CFAC,
        theData: { OID: 0, encFacilityChange: facilityState },
        activeTabId: PatientDataManagementTabId.ChangeEncounterFacility,
        selectedTab: 'Change Encounter Facility',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.restoredEncFacilityChangeState).toEqual(facilityState);
      expect(component.encFacilityChangePanelOpen()).toBeTrue();
    });

    it('should restore Merge Encounter state', () => {
      create();
      component.ngOnInit();
      const mergeEncState: MergeEncounterState = { ...emptyMergeEncounterState(), duplicateEncounterOID: 10 };
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.MGENC,
        theData: { OID: 0, mergeEncounter: mergeEncState },
        activeTabId: PatientDataManagementTabId.MergeEncounter,
        selectedTab: 'Merge Encounter',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.restoredMergeEncounterState).toEqual(mergeEncState);
    });

    it('should restore Record Delete state', () => {
      create();
      component.ngOnInit();
      const deleteState: RecordDeleteState = { ...emptyRecordDeleteState(), patientOID: 100 };
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.PTDEL,
        theData: { OID: 0, recordDelete: deleteState },
        activeTabId: PatientDataManagementTabId.RecordDelete,
        selectedTab: 'Record Delete',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.restoredRecordDeleteState).toEqual(deleteState);
    });

    it('should restore Merge Patient state', () => {
      create();
      component.ngOnInit();
      const mergePatState: MergePatientState = { ...emptyMergePatientState(), sourcePatientOID: 100 };
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.MG,
        theData: { OID: 0, mergePatient: mergePatState },
        activeTabId: PatientDataManagementTabId.MergePatient,
        selectedTab: 'Merge Patient',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.restoredMergePatientState).toEqual(mergePatState);
    });

    it('should accept a stored activeTabId that is still accessible', () => {
      create();
      component.ngOnInit();
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.MVENC,
        theData: { OID: 0 },
        activeTabId: PatientDataManagementTabId.MergePatient,
        selectedTab: 'Merge Patient',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.activeTabId()).toBe(PatientDataManagementTabId.MergePatient);
    });

    it('should IGNORE a stored activeTabId that is not accessible, keeping the current tab', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      create();
      component.ngOnInit();
      const before = component.activeTabId();
      const stored: PatientDataManagementStorageEntity = {
        functionCode: MidasFunctions.MVENC,
        theData: { OID: 0 },
        activeTabId: PatientDataManagementTabId.MoveEncounter,
        selectedTab: 'Move Encounter',
      } as PatientDataManagementStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.activeTabId()).toBe(before);
    });
  });

  describe('template helpers', () => {
    beforeEach(() => {
      create();
      component.ngOnInit();
    });

    it('isTabRendered should be true for an accessible tab', () => {
      expect(component.isTabRendered(PatientDataManagementTabId.MoveEncounter)).toBeTrue();
    });

    it('isTabRendered should be false for an inaccessible tab', () => {
      authenticationService.getSubLevelSecurityLevelForFunction.and.returnValue(-1);
      component.ngOnInit();
      expect(component.isTabRendered(PatientDataManagementTabId.MoveEncounter)).toBeFalse();
    });

    it('isTabActive should be true only for the current active tab', () => {
      expect(component.isTabActive(PatientDataManagementTabId.MoveEncounter)).toBeTrue();
      expect(component.isTabActive(PatientDataManagementTabId.RecordDelete)).toBeFalse();
    });

    it('tabDescriptor should return the matching descriptor', () => {
      expect(component.tabDescriptor(PatientDataManagementTabId.MoveEncounter)?.label).toBe('Move Encounter');
    });

    it('tabDescriptor should return undefined for an unknown id', () => {
      expect(component.tabDescriptor('Unknown' as PatientDataManagementTabId)).toBeUndefined();
    });

    it('tabLabel should return the label, or empty string when the tab is unknown', () => {
      expect(component.tabLabel(PatientDataManagementTabId.MoveEncounter)).toBe('Move Encounter');
      expect(component.tabLabel('Unknown' as PatientDataManagementTabId)).toBe('');
    });

    it('activeTabDescriptor should return the descriptor for the current activeTabId', () => {
      expect(component.activeTabDescriptor?.id).toBe(PatientDataManagementTabId.MoveEncounter);
    });

    it('activeTabHelpKey should read the active tab descriptor help key', () => {
      expect(component.activeTabHelpKey()).toBe(component.tabDescriptor(PatientDataManagementTabId.MoveEncounter)?.helpDocumentKey ?? '');
    });

    it('activeTabHelpKey should return empty string when activeTabId is null', () => {
      component['activeTabId'].set(null);
      expect(component.activeTabHelpKey()).toBe('');
    });
  });

  describe('onHelpRequested', () => {
    it('should load the active tab help document', () => {
      create();
      component.ngOnInit();

      component.onHelpRequested();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith(component.activeTabHelpKey());
    });

    it('should handle empty help key', () => {
      create();
      component.ngOnInit();
      component['activeTabId'].set(null);

      component.onHelpRequested();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('syncPillToTab', () => {
    it('should be a no-op for a null function code', () => {
      create();
      component.ngOnInit();
      location.replaceState.calls.reset();

      component['syncPillToTab'](null);

      expect(location.replaceState).not.toHaveBeenCalled();
    });

    it('should update functionCode, componentKey, and URL for a real code', () => {
      create();
      component.ngOnInit();
      spyOn<any>(component, 'updateMyFooter');
      location.replaceState.calls.reset();

      component['syncPillToTab'](MidasFunctions.PTDEL);

      expect(component.functionCode).toBe(MidasFunctions.PTDEL);
      expect(component['updateMyFooter']).toHaveBeenCalledWith({ componentKey: MidasFunctions.PTDEL });
      expect(location.replaceState).toHaveBeenCalledWith('/patient-data-management/PTDEL');
    });
  });

  describe('pillCloseEvent subscription', () => {
    it('should call cancelForm when the close event matches this component footerItemIndex', () => {
      create();
      component.ngOnInit();
      spyOn(component, 'cancelForm');

      (openItemsService as any).pillCloseEvent.next({ id: component.footerItemIndex, closeDirtyForm: false });

      expect(component.cancelForm).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, false);
    });

    it('should pass closeDirtyForm flag through to cancelForm', () => {
      create();
      component.ngOnInit();
      spyOn(component, 'cancelForm');

      (openItemsService as any).pillCloseEvent.next({ id: component.footerItemIndex, closeDirtyForm: true });

      expect(component.cancelForm).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, true);
    });

    it('should not call cancelForm when close event is for a different component', () => {
      create();
      component.ngOnInit();
      spyOn(component, 'cancelForm');

      (openItemsService as any).pillCloseEvent.next({ id: 999, closeDirtyForm: false });

      expect(component.cancelForm).not.toHaveBeenCalled();
    });
  });
});
