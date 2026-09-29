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
import { BehaviorSubject, of, Subject } from 'rxjs';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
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

import { PatientDataManagementComponent } from './patient-data-management.component';
import {
  EncFacilityChangeState,
  MoveEncounterState,
  PatientDataManagementStorageEntity,
  PatientDataManagementTabId,
} from './models/patient-data-management-tab';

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
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let functionCode = MidasFunctions.MVENC;

  const emptyMoveEncounterState = (): MoveEncounterState => ({
    sourcePatientOID: 0,
    sourcePatientLabel: '',
    sourcePatientDOB: '',
    sourcePatientMRN: '',
    encounters: [],
    selectedEncounterOID: 0,
    encounter: null,
    lockId: 0,
    lockMessage: '',
    destinationPatientOID: 0,
    destinationPatientLabel: '',
    destinationPatientDOB: '',
    destinationPatientMRN: '',
    panelOpen: false,
  });

  const emptyEncFacilityChangeState = (): EncFacilityChangeState => ({
    sourcePatientOID: 0,
    sourcePatientLabel: '',
    sourcePatientDOB: '',
    sourcePatientMRN: '',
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
    /*
     * `parseUrl`/`serializeUrl` are faked as a matched *pair* that actually round-trips, not as two
     * independent canned values.
     *
     * They used to be `returnValue`s: a single-segment tree, and a `serializeUrl` that returned the
     * constant `'/patient-data-management/MVENC'` whatever tree it was handed. That made every URL
     * assertion in this file vacuous — `syncPillToTab` mutates the tree's last segment and then
     * serializes it, so a spy that ignores its argument reports the same URL no matter which function
     * code was written, and the "rewrite the pill URL" test could not fail. It was only noticed once a
     * second function-coded tab (`PTDEL`) existed to switch to.
     *
     * `callFake`, not `returnValue`, for `parseUrl` too: the real one returns a fresh tree per call, and
     * a shared object would carry one test's mutation into the next assertion.
     */
    router.parseUrl.and.callFake(
      () => ({ root: { children: { primary: { segments: [{ path: 'patient-data-management' }, { path: 'MVENC' }] } } } }) as any
    );
    router.serializeUrl.and.callFake(
      (tree: any) => `/${(tree?.root?.children?.primary?.segments ?? []).map((segment: any) => segment.path).join('/')}`
    );

    location = jasmine.createSpyObj('Location', ['replaceState']);

    encMove = jasmine.createSpyObj('EncMoveDataService', ['releaseLock']);
    encMove.releaseLock.and.returnValue(of(true));

    // Task 18.28: the shell injects this for the facility-change lock release in `cleanupPage`.
    // `releaseLock()` takes the lock id, same shape as Move Encounter's.
    encFacilityChange = jasmine.createSpyObj('EncFacilityChangeDataService', ['releaseLock']);
    encFacilityChange.releaseLock.and.returnValue(of(true));

    // 18.26b: the shell injects this for the merge-lock release in `cleanupPage`. `releaseLock()` takes
    // no argument — `PatMergeUnlock` is session-keyed and has no lock id.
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

    // The shell template renders `cm-record-delete-tab`, so that tab's injected data service resolves
    // through this TestBed. Without a stub it reaches the real `RecordDeleteDataService`, which injects
    // the generated `RecordDeleteService` client and fails every spec in this file with NG0201.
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

    // The shell template renders `cm-merge-patient-tab`, so that tab's injected data service resolves
    // through this TestBed. Without a stub it reaches the real `PatMergeDataService`, which injects the
    // generated `PatMergeService` client and fails every spec in this file with NG0201. `releaseLock()`
    // takes no argument — `PatMergeUnlock` is session-keyed and has no lock id, same as `EncMergeDataService`.
    patMerge = jasmine.createSpyObj('PatMergeDataService', ['getPatient', 'acquireLock', 'mergePatient', 'releaseLock']);
    patMerge.getPatient.and.returnValue(of(null as any));
    patMerge.acquireLock.and.returnValue(of({ Locked: true, Message: '' }));
    patMerge.mergePatient.and.returnValue(of({ Succeeded: true, Message: '' }));
    patMerge.releaseLock.and.returnValue(of(true));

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
        { provide: Location, useValue: location },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        // The rest of this base class's own `inject()`-based dependencies (not used directly by this
        // shell, but part of `ModuleComponent`'s DI closure — same set `system-security.component.spec.ts`
        // needs for the identical base).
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

    // Template replaced with an empty one — the class-level behaviour under test does not depend on the
    // real Alloy tab-strip render, and rendering it here would only add ChromeHeadless flake (same
    // reasoning, same technique as system-security.component.spec.ts).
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

    it('saveForm() should call mergePatient(true) on the mounted tab when a merge is pending', () => {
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

      // `true` is load-bearing: it is what tells the tab to emit `mergeSucceeded` (and so the shell to
      // close/navigate away) rather than leave the pill open the way its own in-tab Merge button does.
      expect(mergePatientSpy).toHaveBeenCalledWith(true);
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

    it('onSave(true) should call mergeEncounter(false) on the mounted Merge Encounter tab — footer button never closes', () => {
      create();
      component['activeTabId'].set(PatientDataManagementTabId.MergeEncounter);
      const mergeEncounterSpy = jasmine.createSpy('mergeEncounter');
      component.mergeEncounterTabComponent = { mergeEncounter: mergeEncounterSpy } as any;

      component.onSave(true);

      // false = closeOnSuccess:false — the page stays open so the D-13 reconciliation notice
      // survives. The Unsaved-Changes "Save Changes" path uses saveForm() → mergeEncounter(true).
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

    it('onSave(true) should NOT reach mergeEncounter when Record Delete tab is active', () => {
      create();
      component['activeTabId'].set(PatientDataManagementTabId.RecordDelete);
      component.recordDeleteTabComponent = { requestDelete: jasmine.createSpy() } as any;
      const mergeEncounterSpy = jasmine.createSpy('mergeEncounter');
      component.mergeEncounterTabComponent = { mergeEncounter: mergeEncounterSpy } as any;

      component.onSave(true);

      expect(mergeEncounterSpy).not.toHaveBeenCalled();
    });

    // onCancel() must run the same dirty-check flow as every other module's Cancel — delegate to the
    // base's own cancelForm() with this screen's theForm/theData/accessLog, not a bespoke close.
    it('onCancel() should delegate to cancelForm() with theForm, theData and accessLog', () => {
      create();
      component.ngOnInit();
      const cancelFormSpy = spyOn(component, 'cancelForm');

      component.onCancel();

      expect(cancelFormSpy).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog);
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

    // The base's own `ngDoCheck` only ever sets the pill-level dirty flag to `true` — nothing there
    // ever clears it, so without this explicit reset (see the comment on the call site), a page closed
    // right after the sidebar's own Cancel would still show a stale Unsaved-Changes prompt.
    it('should explicitly clear the pill-level dirty flag once the destination is cleared (base ngDoCheck never does)', () => {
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

    it('should reapply a restored dirty flag onto theForm (mirrors initializePageTracking\'s own restore sequence)', () => {
      create();
      component.ngOnInit();
      const stored = {
        functionCode: MidasFunctions.MVENC,
        theData: { OID: 0, moveEncounter: { ...emptyMoveEncounterState(), destinationPatientOID: 200 } },
        activeTabId: PatientDataManagementTabId.MoveEncounter,
        selectedTab: 'Move Encounter',
        isDirty: true,
      } as PatientDataManagementStorageEntity;

      // `initializePageTracking` sets `this.isDirty` from `stored.isDirty` BEFORE calling
      // `assignDataFromStorage`, then calls `setFormStatus()` and `setItemIsDirty()` — replicated here
      // rather than calling `assignDataFromStorage` in isolation, which does not touch either on its own.
      openItemsService.setItemIsDirty.calls.reset();
      component.isDirty = stored.isDirty;
      component['assignDataFromStorage'](stored);
      component.setFormStatus();
      component['openItemsService'].setItemIsDirty(component.footerItemIndex, component.isDirty);

      expect(component.theForm.dirty).toBeTrue();
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, true);
    });
  });

  // AB#1762452 (issue 1): a slow HomeComponent continuation (`loadClientOnlyURL` awaits getSystemInfo
  // then encryptString) lands after the user has already navigated here, runs Home's own
  // initializePageTracking() → selectItem(homeIndex) → hideSelf() → hidePill() → notifyPillEvent, and
  // leaves this screen's pill un-selected. Because the Patient Look-up round trip is long enough for
  // that continuation to arrive, the symptom looks like "the pill deselects when the look-up closes".
  describe('pill selection re-assert on notifyPillEvent (AB#1762452)', () => {
    /** The spy's `notifyPillEvent` subject, used to simulate another component's pill activity. */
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

  describe('onMoveEncounterSucceeded', () => {
    it('should navigate away (save-and-close), matching every other module’s save-then-leave path', () => {
      create();
      component.ngOnInit();

      component.onMoveEncounterSucceeded();

      expect(router.navigate).toHaveBeenCalled();
    });

    it('should NOT post a second, generic audit entry (the tab already posted its own detailed one)', () => {
      create();
      component.ngOnInit();
      accessLogService.addAuditLog.calls.reset();

      component.onMoveEncounterSucceeded();

      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should NOT show a second, generic success toast (the tab already toasted)', () => {
      create();
      component.ngOnInit();

      component.onMoveEncounterSucceeded();

      expect(toastService.successToast).not.toHaveBeenCalled();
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

    // Task 18.28 gave Change Encounter Facility its own real function code (`CFAC`) — all five tabs in
    // this shell now carry a real, permission-gated function code (`functionCode: null` "reserved
    // scaffolding" no longer exists here). A user with no access to any of the five codes therefore sees
    // no tab at all, not a bypass.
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

    // CFAC is listed first in `PATIENT_DATA_MANAGEMENT_TABS` and is implemented — see the shell's own
    // doc comment on why CFAC, not MVENC, is the fallback: making it the *primary* code for a generic
    // launch (mega-menu/Favorites) is what makes "default active tab, by security, in tab order" actually
    // land on the first tab the user holds, rather than always landing on Move Encounter.
    it('should fall back to the first implemented accessible tab when the launch code matches none', () => {
      create('SOME_OTHER_CODE' as MidasFunctions);
      component.ngOnInit();
      expect(component.activeTabId()).toBe(PatientDataManagementTabId.ChangeEncounterFacility);
    });
  });

  describe('logAccessOnce (private, exercised via ngOnInit on a fresh open)', () => {
    it('should NOT log when the user is not logged in', () => {
      authenticationService.isUserLoggedIn.and.returnValue(false);
      // `jasmine.createSpyObj`'s third-argument properties are defined non-writable — a plain
      // assignment silently no-ops, so `loggedIn` has to be redefined, not just reassigned.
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

  describe('onTabSelect', () => {
    // Two tabs now carry a real function code — Move Encounter (`MVENC`, 18.27) and Record Delete
    // (`PTDEL`, 18.25) — so the switch between two coded siblings is reachable through `onTabSelect`
    // itself and is covered below, not only through `syncPillToTab` directly. (This comment previously
    // said Move Encounter was the only coded tab and that no such pair existed; 18.25 made that false.)
    // The same-tab guard is covered separately ("should NOT call syncPillToTab ... already-active").
    it('should rewrite the pill URL when syncPillToTab runs for a real function code', () => {
      create();
      component.ngOnInit();

      component['syncPillToTab'](MidasFunctions.MVENC);

      expect(component.functionCode).toBe(MidasFunctions.MVENC);
      expect(location.replaceState).toHaveBeenCalledWith('/patient-data-management/MVENC');
    });

    /**
     * The real two-coded-tab round-trip, which only became possible once Record Delete carried `PTDEL`.
     *
     * It is worth its own test rather than being folded into the `syncPillToTab` one above because the
     * pill URL is what a restore reads: a switch that moved the tab but left the URL on the *other*
     * sibling's code would reopen the pill on the wrong tab, and on this shell one of those tabs
     * permanently deletes records.
     */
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

    // The "reserved tab (no function code)" contract this spec once exercised here no longer has a tab
    // to exercise it with: Change Encounter Facility (task 18.28) was the last of the five to move from
    // reserved scaffolding to a real function code (`CFAC`), the same way Record Delete did before it —
    // see the "real function code" spec above, which now covers every tab in this shell. Removed rather
    // than repointed at yet another tab, since none remains reserved.

    it('should not rewrite the URL when the current route has no path segments', () => {
      router.parseUrl.and.returnValue({ root: { children: { primary: undefined } } } as any);
      create();
      component.ngOnInit();

      expect(() =>
        component.onTabSelect({ detail: { name: component.tabLabel(PatientDataManagementTabId.MoveEncounter), index: 1 } })
      ).not.toThrow();
      expect(location.replaceState).not.toHaveBeenCalled();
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

      // The base only calls lockingService.removeLock when its own lockOID argument is > 0; passing 0
      // here (not 77) is what keeps it from also calling the WRONG release routine (UnlockFunction).
      const lockingService = TestBed.inject(LockingService) as jasmine.SpyObj<LockingService>;
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    // Task 18.28 — the Change Encounter Facility tab's own record lock, released by id exactly like
    // Move Encounter's, on the one exit path the tab itself cannot cover: page/pill teardown.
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
  });

  describe('onEncFacilityChangeStateChange', () => {
    it('should mirror panelOpen onto encFacilityChangePanelOpen', () => {
      create();
      component.ngOnInit();

      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), panelOpen: true });

      expect(component.encFacilityChangePanelOpen()).toBeTrue();
    });

    it('should persist the state onto theData.encFacilityChange', () => {
      create();
      component.ngOnInit();
      const state = { ...emptyEncFacilityChangeState(), sourcePatientOID: 100 };

      component.onEncFacilityChangeStateChange(state);

      expect(component.theData?.encFacilityChange).toEqual(state);
    });
  });

  describe('isEncFacilityChangePending (via computeIsDirty / saveForm dispatch)', () => {
    // Regression test for a fix landed this session: `isEncFacilityChangePending()` used to require only
    // `selectedEncounterOID > 0 && newFacilityOID > 0`, so a restored pill state with a stale/expired
    // lock could still raise the Unsaved-Changes prompt — whose "Save Changes" then hit `changeFacility()`'s
    // own `NO_LOCK_HELD_MESSAGE` guard, a confusing second modal instead of the dirty flag never having
    // been raised. `lockId > 0` is now required too, matching `changeFacility()`'s own guard exactly.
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

    it('saveForm() should NOT call changeFacility() when the lock has been lost (pending is false)', () => {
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
    // Read by Record Delete's own `openWindowsRefusal()` gate — see that method's class doc for why
    // Change Encounter Facility, Move Encounter, Merge Patient and Merge Encounter (this shell's other
    // four tabs) need their own signal here at all: they share this shell's one pill, so the open-pill
    // scan structurally cannot see them.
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
      component['mergeEncounterState'] = { duplicateEncounterOID: 10, keeperEncounterOID: 0, patientOID: 0 } as any;

      expect(component.activePatientDataManagementTabNames()).toEqual(['Merge Encounter']);
    });

    it('should name Merge Encounter when it has a keeper encounter picked', () => {
      create();
      component.ngOnInit();
      component['mergeEncounterState'] = { duplicateEncounterOID: 0, keeperEncounterOID: 20, patientOID: 0 } as any;

      expect(component.activePatientDataManagementTabNames()).toEqual(['Merge Encounter']);
    });

    it('should name every active tab, in tab order, when more than one has activity', () => {
      create();
      component.ngOnInit();
      component.onEncFacilityChangeStateChange({ ...emptyEncFacilityChangeState(), sourcePatientOID: 100 });
      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), sourcePatientOID: 200 });

      expect(component.activePatientDataManagementTabNames()).toEqual(['Change Encounter Facility', 'Move Encounter']);
    });

    // Performance regression test: this is bound as a template `@Input()` on Record Delete, evaluated
    // every change-detection cycle — a fresh array on every call would make Angular treat the input as
    // "changed" on every tick even when nothing actually changed.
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

  describe('onMoveEncounterStateChange', () => {
    it('should mirror panelOpen onto moveEncounterPanelOpen', () => {
      create();
      component.ngOnInit();

      component.onMoveEncounterStateChange({ ...emptyMoveEncounterState(), panelOpen: true });

      expect(component.moveEncounterPanelOpen()).toBeTrue();
    });

    it('should persist the state onto theData.moveEncounter', () => {
      create();
      component.ngOnInit();
      const state = { ...emptyMoveEncounterState(), sourcePatientOID: 100 };

      component.onMoveEncounterStateChange(state);

      expect(component.theData.moveEncounter).toEqual(state);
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
      // Deliberately skip ngOnInit so activeTabId() stays at its signal default of null.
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

    // Session storage is client-writable: a tampered activeTabId naming a tab this user cannot see
    // (or that does not exist) must never be trusted.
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
  });

  describe('onHelpRequested', () => {
    it('should load the active tab help document', () => {
      create();
      component.ngOnInit();

      component.onHelpRequested();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith(component.activeTabHelpKey());
    });
  });
});
