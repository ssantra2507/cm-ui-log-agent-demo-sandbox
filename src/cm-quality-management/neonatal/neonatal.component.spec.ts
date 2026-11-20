import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Component, Input, signal, ChangeDetectionStrategy } from '@angular/core';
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
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { NeonatalComponent } from './neonatal.component';
import { NeonatalTabs } from 'src/cm-model/quality-management';
import { CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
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
@Component({ selector: 'ngx-spinner', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubSpinnerComponent {
  @Input() fullScreen: any;
  @Input() type: any;
  @Input() size: any;
}

@Component({ selector: 'cm-app-generate-documents', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubGenerateDocumentsComponent {
  @Input() Inquiry: any;
  @Input() moduleInfo: any;
  loadSingleDocument = jasmine.createSpy('loadSingleDocument');
  loadGroupDocument = jasmine.createSpy('loadGroupDocument');
}

@Component({ selector: 'cm-tab-user-fields', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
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
      // ModuleComponent.ngOnDestroy / canDeactivate call this on every teardown.
      'isUserLoggedIn',
      // Navigation.routeToPage gates the traverse on this.
      'isFunctionSupported',
    ]);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isUserLoggedIn.and.returnValue(true);
    mockAuthService.isFunctionSupported.and.returnValue(true);
    (mockAuthService as any).loggedIn = true;
    (mockAuthService as any).cmFunctions = {
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('NNE'),
    };

    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatDemo', 'setPatient', 'clearPatient']);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatient));
    (mockPatientService as any).expanded = false;
    (mockPatientService as any).patientLookupDetails = new BehaviorSubject<any>(null);

    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount']);
    mockModalService.getModalsCount.and.returnValue(0);
    (mockModalService as any).onHidden = new Subject();
    (mockModalService as any).onHide = new Subject();

    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItem',
      'getItemList',
      'setItemIsDirty',
      'markTraversal',
      // Pill-lifecycle surface OpenComponent / Navigation reach for.
      'getItemByProp',
      'getItemIndexByProp',
      'getItemProp',
      'getTraversalIndex',
      'registerItem',
      'selectItem',
      'removeItem',
      'setItemRoute',
      'setItemName',
      'setItemDescription',
      'cameFromWorklist',
    ]);
    mockOpenItemsService.cameFromWorklist.and.returnValue(false);
    mockOpenItemsService.getItemList.and.returnValue([]);
    mockOpenItemsService.getItemByProp.and.returnValue(null);
    mockOpenItemsService.getItemIndexByProp.and.returnValue(-1);
    mockOpenItemsService.getItemProp.and.returnValue('/home');
    mockOpenItemsService.getTraversalIndex.and.returnValue(-1);
    mockOpenItemsService.registerItem.and.returnValue(0);
    (mockOpenItemsService as any).accessArray = [];
    (mockOpenItemsService as any).lockIdEvent = new Subject();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();

    mockLockingService = jasmine.createSpyObj('LockingService', [
      'lockCheck',
      'removeLock',
      // Navigation uses the OB-specific check when traversing to Obstetrics.
      'obstetricsLockCheck',
      // ...and the Neonatal-specific check when routing back into Neonatal (the MIDNEO lock is keyed
      // on the Neonatal record OID, not the encounterOID the generic lockCheck would be given).
      'neonatalLockCheck',
    ]);
    mockLockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked', LockID: 1 } as any));
    mockLockingService.obstetricsLockCheck.and.returnValue(of({ Result: 'Not Locked', LockID: 1 } as any));
    mockLockingService.neonatalLockCheck.and.returnValue(of({ Result: 'Not Locked', LockID: 1 } as any));

    mockCoreService = jasmine.createSpyObj('CoreService', ['setCommonCodes', 'documentCMDocListSet']);
    mockCoreService.countOfDocument = signal(false);
    // Read AND written by the inherited storageListener (modulecomponent.ts:358) on 'doc-updated'.
    mockCoreService.listOfDocument = signal(false);

    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(0));

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules', 'setShowRules']);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);
    // OpenComponent's constructor subscribes to showRules$ unconditionally when the service exists.
    (mockFieldRulesService as any).showRules$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockRulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'hasMandatoryField',
      'getInterQualValue',
    ]);
    mockRulesService.hasMandatoryField.and.returnValue(false);
    // ModuleComponent's constructor pipes this into appVarOnChange.
    mockRulesService.getInterQualValue.and.returnValue(new BehaviorSubject<any>(null) as any);

    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    mockCommonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    mockUIControlComponentService = {
      GenericUF: new BehaviorSubject(false),
      saveOrTabDeferGeneric: new BehaviorSubject(false),
      formPatchCompleted: signal(false),
      // Called from ModuleComponent.ngOnDestroy.
      clearUIControlList: jasmine.createSpy('clearUIControlList'),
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
        TabsModule,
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

    it('should fix featureLevel to Encounter', () => {
      expect(component.featureLevel).toBe(FeatureLevel.Encounter);
    });

    it('should default the User Fields / mandatory flags to false', () => {
      expect(component.loadedUserFields).toBeFalse();
      expect(component.renderedUF).toBeFalse();
      expect(component.isInvalidUF).toBeFalse();
      expect(component.hasMandatory).toBeFalse();
      expect(component.hasMandatoryUserFields).toBeFalse();
      expect(component.documentGenerateSelected).toBeNull();
      expect(component.momLinked).toBeFalse();
      expect(component.momEncounterOID).toBe(0);
      expect(component.momPatientOID).toBe(0);
      expect(component.babyGender).toBe('');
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
    });

    // The 'storage' listener is registered ONCE, by ModuleComponent's constructor. ngOnInit used to
    // add a second one on the same instance, so every 'doc-updated' broadcast counted twice.
    it('should not register a duplicate storage listener', async () => {
      const addSpy = window.addEventListener as jasmine.Spy;
      addSpy.calls.reset();
      await component.ngOnInit();
      const storageRegistrations = addSpy.calls.allArgs().filter(([evt]) => evt === 'storage');
      expect(storageRegistrations.length).toBe(0);
    });

    // The base storageListener and commonEffect() both call the NO-ARG countOfList(), which reads
    // this.valueData — so ngOnInit must publish the query through setValueData().
    it('should publish the document-count query via setValueData', async () => {
      await component.ngOnInit();
      expect((component as any).valueData).toEqual(
        jasmine.objectContaining({ PatientOID: component.patientOID, EncounterOID: component.encounterOID })
      );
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

    // Covers the `|| 0` fallback: the state key is truthy (so the guard passes) but not numeric,
    // which Number() turns into NaN - the signal must not be poisoned with NaN.
    it('should fall back to 0 when the router state OID is not numeric', async () => {
      mockLocation.getState.and.returnValue({ navParams: { momObstetricsOID: 'abc' } });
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

    it('should reset the countOfDocument trigger after counting', () => {
      mockDocumentService.documentCount.and.returnValue(of(2));
      (component as any).cd = { detectChanges: jasmine.createSpy('detectChanges') };
      mockCoreService.countOfDocument.set(true);
      component.countOfList({ FocusOID: null });
      expect(mockCoreService.countOfDocument()).toBeFalse();
    });
  });

  // ======== storage listener (cross-tab / document-viewer 'doc-updated' broadcast) ========
  describe('storageListener', () => {
    // The document viewer writes localStorage['doc-updated'] after "Add to document list" → OK.
    // The listener is inherited from ModuleComponent; assert this component honours it.
    it('should refresh the count and flag the list for a doc-updated event', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener(new StorageEvent('storage', { key: 'doc-updated' }));
      expect(countSpy).toHaveBeenCalled();
      expect(mockCoreService.listOfDocument()).toBeTrue();
    });

    it('should ignore unrelated storage keys', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener(new StorageEvent('storage', { key: 'something-else' }));
      expect(countSpy).not.toHaveBeenCalled();
    });
  });

  // ======== document-count effect (constructor) ========
  describe('document-count effect', () => {
    // The constructor's effect() delegates to the base commonEffect(), which re-counts whenever
    // coreService.countOfDocument() flips truthy — the signal DocumentListComponent raises after a
    // document is added in the sidebar and the user clicks OK.
    it('should re-count when the trigger signal is set', () => {
      const countSpy = spyOn(component, 'countOfList');
      (component as any).valueData = { PatientOID: 300 };
      mockCoreService.countOfDocument.set(true);
      fixture.detectChanges();
      // commonEffect() calls the no-arg form, which reads this.valueData internally.
      expect(countSpy).toHaveBeenCalled();
    });

    // A falsy trigger must not re-count.
    it('should not re-count while the trigger is false', () => {
      fixture.detectChanges();
      const countSpy = spyOn(component, 'countOfList');
      mockCoreService.countOfDocument.set(false);
      fixture.detectChanges();
      expect(countSpy).not.toHaveBeenCalled();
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

    // Covers every `??` fallback on the restore path: a stored entry written before a field existed
    // (or with a Gender-less record) must restore to the documented defaults, not undefined.
    it('should fall back to defaults when the stored entry omits fields', () => {
      (component as any).assignDataFromStorage({
        theData: { OID: 12 },
        patient: {},
      } as any);
      expect((component as any).babyGender).toBe('');
      expect((component as any).babyDOB).toBe('');
      expect(component.isInquiryMode).toBeFalse();
      expect(component.theForm.disabled).toBeFalse();
      expect(component.momObstetricsOID()).toBe(0);
      expect(component.momLinked).toBeFalse();
      expect((component as any).documentLength).toBe(0);
    });
  });

  // ======== onAssignedField ========
  describe('onAssignedField', () => {
    it('should apply gender rules and update birth date after super', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'onAssignedField');
      const genderSpy = spyOn(component as any, 'applyGenderRules');
      const birthSpy = spyOn(component as any, 'updateBirthDateTime');
      (component as any).theData = { ...mockNeonatal };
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

    it('should return early when value is empty', () => {
      component.theForm.get('Weight').setValue('');
      component.normalizeWeightToGrams();
      expect(component.theForm.get('Weight').value).toBe('');
    });

    it('should return early when value is null', () => {
      component.theForm.get('Weight').setValue(null);
      component.normalizeWeightToGrams();
      expect(component.theForm.get('Weight').value).toBeNull();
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

    // Covers the `?? ''` fallback on the TimeOfBirth read - a never-touched control holds null,
    // which must not end up concatenated into the hidden DateTimeBirth as "02/02/2024 null".
    it('should treat a null TimeOfBirth as empty', () => {
      (component as any).babyDOB = '02/02/2024';
      component.theForm.get('TimeOfBirth').setValue(null);
      (component as any).updateBirthDateTime();
      expect(component.theForm.get('DateTimeBirth').value).toBe('02/02/2024');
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

    // Covers the filter's `d?.Name` arm (OID absent) and the `details?.OID ?? 0` fallback: a
    // name-only lookup emission still resolves, with patient OID 0.
    it('should resolve with patient OID 0 when only a name came back', () => {
      component.isInquiryMode = false;
      mockModalService.show.and.returnValue({} as any);
      const resolveSpy = spyOn(component as any, 'resolveMother');
      component.linkMother();
      (mockPatientService as any).patientLookupDetails.next({ Name: 'Doe, Jane', SelectedEncounter: { OID: 100 } });
      expect(resolveSpy).toHaveBeenCalledWith(0, 100);
    });

    // Covers the filter rejecting an emission entirely (neither OID nor Name) - e.g. the modal
    // closing without a selection, which must not reach resolveMother.
    it('should ignore an emission with neither OID nor name', () => {
      component.isInquiryMode = false;
      mockModalService.show.and.returnValue({} as any);
      const resolveSpy = spyOn(component as any, 'resolveMother');
      component.linkMother();
      (mockPatientService as any).patientLookupDetails.next({ SelectedEncounter: { OID: 100 } });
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

    // Covers all four `?? ''`/`?? 0` fallbacks on the success path: a mother record with no
    // ErrorMessage but sparse fields must land as empty strings / 0, never "undefined" in the form.
    it('should fall back to empty values when the mother record is sparse', () => {
      mockNeonatalService.neonatalLookupMom.and.returnValue(of({} as any));
      (component as any).resolveMother(200, 100);
      expect(component.momObstetricsOID()).toBe(0);
      expect(component.momEncounterIdName()).toBe('');
      expect(component.theForm.get('MomName').value).toBe('');
      expect(component.theForm.get('MomEncounterId').value).toBe('');
      expect(component.momLinked).toBeTrue();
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
      (component as any).messageRef = { content: { value: 'Save' }, hide: jasmine.createSpy('hide') };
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
    it('should mark traversal and navigate on OBE in entry mode', () => {
      component.isInquiryMode = false;
      component.momPatientOID = 200;
      component.momEncounterOID = 100;
      (component as any).traverseToOB();
      expect((component as any).markTraversal).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    // Legacy btnOBFile_Click: OBI when read-only. The inquiry code takes no lock, so the traverse
    // routes straight through instead of running the lock check.
    it('should traverse on OBI in inquiry mode', () => {
      component.isInquiryMode = true;
      component.momPatientOID = 200;
      component.momEncounterOID = 100;
      (component as any).traverseToOB();
      expect((component as any).markTraversal).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    // A function the desktop app owns exclusively must warn rather than route to a blank page.
    it('should warn instead of navigating when OB is unsupported', () => {
      mockAuthService.isFunctionSupported.and.returnValue(false);
      component.isInquiryMode = true;
      (component as any).traverseToOB();
      expect(mockToastService.genericToast).toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  // ======== showRecordIsLockedMessage ========
  describe('showRecordIsLockedMessage', () => {
    // The subscribe callback closes over `lockSubscription`, so the emission MUST be async
    // (as onHide genuinely is) - a synchronous of(...) hits the const's temporal dead zone.
    it('should re-navigate on the inquiry code when opening read-only', () => {
      const onHide = new Subject<void>();
      spyOn(component as any, 'openMessage').and.returnValue(onHide);
      (component as any).messageRef = { content: { value: 'oaro' }, hide: jasmine.createSpy('hide') };
      component.showRecordIsLockedMessage('locked');
      onHide.next();
      expect(mockRouter.navigate).toHaveBeenCalledWith([
        CMFunctionsTree.Neonatal.DefaultRoute,
        CMFunctionsTree.Neonatal.IDView,
        300,
        400,
      ]);
    });

    it('should cancel the form otherwise', () => {
      const onHide = new Subject<void>();
      spyOn(component as any, 'openMessage').and.returnValue(onHide);
      (component as any).messageRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') };
      component.showRecordIsLockedMessage();
      onHide.next();
      expect((component as any).cancelForm).toHaveBeenCalled();
    });

    // Default message when the server sent no LockMessage.
    it('should fall back to the default lock message', () => {
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(new Subject<void>());
      component.showRecordIsLockedMessage();
      expect(msgSpy).toHaveBeenCalledWith(
        'Record is Locked',
        'The record is open in entry mode by another user and cannot be edited.',
        jasmine.anything(),
        jasmine.any(Array)
      );
    });

    // A supplied LockMessage is surfaced verbatim.
    it('should surface the server LockMessage when present', () => {
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(new Subject<void>());
      component.showRecordIsLockedMessage('Locked by JDOE');
      expect(msgSpy).toHaveBeenCalledWith(
        'Record is Locked',
        'Locked by JDOE',
        jasmine.anything(),
        jasmine.any(Array)
      );
    });
  });

  // ======== saveForm ========
  describe('saveForm', () => {
    beforeEach(() => {
      component.theData = { ...mockNeonatal };
      component.momObstetricsOID.set(0);
      component.momLinked = false;
    });

    // Covers the `saveAndClose = false` default parameter - the tools-bar Save button calls
    // saveForm() with no argument, so the record must save without closing.
    it('should default saveAndClose to false when called with no argument', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      await component.saveForm();
      expect(mockNeonatalService.setNeonatal).toHaveBeenCalled();
      expect((component as any).saveAndCloseStatus).toBeFalse();
    });

    it('should gate to the User Fields tab when a mandatory UF is unvisited', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.renderedUF = false;
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      (component as any).child = {
        processOnSaveRules: jasmine.createSpy('p').and.returnValue(Promise.resolve()),
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}),
      };
      await component.saveForm(false);
      expect(component.isInvalidUF).toBeTrue();
      expect(navSpy).toHaveBeenCalled();
      expect(mockNeonatalService.setNeonatal).not.toHaveBeenCalled();
    });

    it('should gate to User Fields when hasMandatoryUserFields is true and tab not rendered', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      component.renderedUF = false;
      component.extScreenData = { RootField: { Fields: [] } } as any;
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      (component as any).child = {
        processOnSaveRules: jasmine.createSpy('p').and.returnValue(Promise.resolve()),
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}),
      };
      await component.saveForm(false);
      expect(component.isInvalidUF).toBeTrue();
      expect(navSpy).toHaveBeenCalled();
    });

    it('should handle gate when child is undefined', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.renderedUF = false;
      component.hasMandatoryUserFields = false;
      (component as any).child = undefined;
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      await component.saveForm(false);
      expect(navSpy).toHaveBeenCalled();
      expect(component.isInvalidUF).toBeTrue();
    });

    // Invalid form => the save is refused and the invalid-tab surfacing runs instead.
    it('should call checkInvalidSave when the form is invalid', async () => {
      // '12' is neither `nnn`-`nnnnn` grams nor `lbs,oz`, so weightValidator() flags it. Set a real
      // invalid value rather than setErrors(), since saveForm() calls updateFormValidity() which
      // re-runs the validators and would wipe a manually-planted error.
      component.theForm.get('Weight').setValue('12');
      const checkSpy = spyOn(component as any, 'checkInvalidSave');
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(checkSpy).toHaveBeenCalled();
      expect(saveSpy).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // isLoading blocks the save even on a valid form.
    it('should refuse the save while isLoading', async () => {
      (component as any).isLoading = true;
      const checkSpy = spyOn(component as any, 'checkInvalidSave');
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(checkSpy).toHaveBeenCalled();
      expect(saveSpy).not.toHaveBeenCalled();
    });

    // The mandatory-UF gate must NOT fire when no mandatory field exists.
    it('should not gate to User Fields when no mandatory field exists', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      component.renderedUF = false;
      component.hasMandatoryUserFields = false;
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(navSpy).not.toHaveBeenCalled();
      expect(component.isInvalidUF).toBeFalse();
      expect(saveSpy).toHaveBeenCalled();
    });

    // The gate is skipped once the UF tab has been visited, even with mandatory fields present.
    it('should skip the gate when the User Fields tab was already rendered', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.renderedUF = true;
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(navSpy).not.toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalled();
    });

    // The stale-mother re-check is skipped when the user linked the mother in this session.
    it('should skip the stale-mother re-check when momLinked is true', async () => {
      component.momObstetricsOID.set(55);
      component.momLinked = true;
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(mockNeonatalService.neonatalIsMom).not.toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalledWith(false);
    });

    // saveAndCloseStatus is what saveData() later reads to decide the pill close.
    it('should record saveAndCloseStatus for Save & close', async () => {
      spyOn(component as any, 'saveData');
      await component.saveForm(true);
      expect((component as any).saveAndCloseStatus).toBeTrue();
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
      component.theForm.get('MomName').setValue('Doe, Jane');
      mockNeonatalService.neonatalIsMom.and.returnValue(of(false));
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(of('OK'));
      const saveSpy = spyOn(component as any, 'saveData');
      await component.saveForm(false);
      expect(msgSpy).toHaveBeenCalledWith(
        'Midas',
        jasmine.stringContaining("Mother's OB entry for Doe, Jane"),
        MessageIcon.warning,
        jasmine.any(Array)
      );
      expect(component.momObstetricsOID()).toBe(0);
      expect(component.momEncounterOID).toBe(0);
      expect(component.momPatientOID).toBe(0);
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

    // Secure-comment $C(4) markers are stripped from the posted ExtScreenData only, not from component state.
    it('should strip secure-comment markers from the posted ExtScreenData but keep them on the component', () => {
      const ext = {
        RootField: { Fields: [] },
        Data: [
          { FieldID: 'SC1', DisplayValue: '\u0004--- hdr ---\nnew text' },
          { FieldID: 'T1', DisplayValue: 'plain' },
        ],
      } as any;
      component.extScreenData = ext;
      (component as any).child = {
        theForm: { markAsPristine: jasmine.createSpy('mp') },
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue(ext),
      };
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      const sentExt = mockNeonatalService.setNeonatal.calls.mostRecent().args[0].ExtScreenData as any;
      expect(sentExt.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(sentExt.Data[1].DisplayValue).toBe('plain');
      expect(component.extScreenData.Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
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

    it('should pass SaveOnly=1 when document generation pending on plain save', () => {
      component.theData = { ...mockNeonatal, OID: 77 };
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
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

    // A save with no pending document generation must not touch the generate-documents component.
    it('should not fire a document flow when nothing is pending', () => {
      component.documentGenerateSelected = null;
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(component.generateDocumentsComponent.loadSingleDocument).not.toHaveBeenCalled();
      expect(component.generateDocumentsComponent.loadGroupDocument).not.toHaveBeenCalled();
      expect((component as any).AccessLogSaved).toBeFalsy();
    });

    // formState flips to Modify on the create path so a second save updates rather than inserts.
    it('should flip formState to Modify on a create', () => {
      component.theData = { ...mockNeonatal, OID: 0 };
      mockNeonatalService.setNeonatal.and.returnValue(of(88));
      (component as any).saveData(false);
      expect((component as any).formState).toBe('Modify');
      expect(component.theData.OID).toBe(88);
    });

    // A save on an existing record must not log a Create.
    it('should not access-log a create when the record already has an OID', () => {
      component.theData = { ...mockNeonatal, OID: 77 };
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect((component as any).accessLogAdd).not.toHaveBeenCalledWith(
        AccessLogAction.Create,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
    });

    // A save on an existing record posts a Modify through accessLogApi, not accessLogAdd.
    it('should post a Modify audit entry for a save on an existing record', () => {
      component.theData = { ...mockNeonatal, OID: 77 };
      component.formState = 'Modify';
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
    });

    // logUpdates is the once-only Create guard: Create first, Modify on every save thereafter.
    it('should log Create once then Modify on subsequent saves', () => {
      component.theData = { ...mockNeonatal, OID: 0 };
      component.formState = undefined;
      component.logUpdates();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
      expect(component.formState).toBe('Modify');

      mockAccessLogService.addAuditLog.calls.reset();
      component.logUpdates();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
    });

    // The id returned by addAuditLog is kept so a follow-up entry can close the same loop.
    it('should retain the audit id returned by addAuditLog', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(4321) as any);
      (component as any).accessLogApi(AccessLogAction.Modify, 77);
      expect(component.neonatalaccesslogID).toBe(4321);
      expect(component.accessLog.OID).toBe(77);
    });

    // No OID passed => the entry carries a null OID, as the avoidable/denied template does.
    it('should default the audit OID to null', () => {
      (component as any).accessLogApi(AccessLogAction.Modify);
      expect(component.accessLog.OID).toBeNull();
    });

    // momLinked is a one-shot session flag: cleared once the link has been persisted.
    it('should clear momLinked and mark the form pristine after a successful save', () => {
      component.momLinked = true;
      component.theForm.markAsDirty();
      (component as any).child = {
        theForm: { markAsPristine: jasmine.createSpy('mp') },
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}),
      };
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(component.momLinked).toBeFalse();
      expect(component.theForm.pristine).toBeTrue();
      expect(component.submittedInvalid).toBeFalse();
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith((component as any).footerItemIndex, false);
    });

    // A document generation on an EXISTING record must post exactly ONE Modify: the pre-save entry
    // from logUpdates() already covers the save, so the document branch must not post a second one.
    it('should post only one Modify for the document flow on an existing record', () => {
      component.theData = { ...mockNeonatal, OID: 77 };
      component.formState = 'Modify';
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
      expect((component as any).AccessLogSaved).toBeTrue();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // On a NEW record the pre-save entry is a Create, so the document branch still owes a Modify —
    // that entry is what stamps the OID the server just assigned.
    it('should post a Modify stamped with the new OID for the document flow on a create', () => {
      component.theData = { ...mockNeonatal, OID: 0 };
      component.formState = undefined;
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(88));
      (component as any).saveData(false);
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
      expect(component.accessLog.OID).toBe(88);
      expect((component as any).AccessLogSaved).toBeTrue();
    });

    // logUpdates reports the action it posted so the document branch can avoid a duplicate.
    it('should return the action it posted', () => {
      component.theData = { ...mockNeonatal, OID: 0 };
      component.formState = undefined;
      expect(component.logUpdates()).toBe(AccessLogAction.Create);
      expect(component.logUpdates()).toBe(AccessLogAction.Modify);
    });

    // An unrecognised document-generate token must fall through both branches harmlessly.
    it('should ignore an unknown document-generate token', () => {
      component.documentGenerateSelected = 'somethingElse';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveData(false);
      expect(component.generateDocumentsComponent.loadSingleDocument).not.toHaveBeenCalled();
      expect(component.generateDocumentsComponent.loadGroupDocument).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // The document flow must survive a missing GenerateDocumentsComponent (optional-chained).
    it('should not throw when the generate-documents component is absent', () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = undefined;
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      expect(() => (component as any).saveData(false)).not.toThrow();
    });

    // afterSuccessfulSave keeps the pill open on Save and closes it on Save & close.
    it('should keep the form open on Save and close it on Save & close', () => {
      mockNeonatalService.setNeonatal.and.returnValue(of(77));
      (component as any).saveAndCloseStatus = false;
      (component as any).saveData(false);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalledWith(true, true, false, null);

      ((component as any).afterSuccessfulSave as jasmine.Spy).calls.reset();
      (component as any).saveAndCloseStatus = true;
      (component as any).saveData(true);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalledWith(true, false, false, null);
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

    // No child => extScreenData is left as-is rather than nulled.
    it('should leave extScreenData untouched when there is no child', () => {
      component.theData = { OID: 0 } as any;
      (component as any).child = undefined;
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).getPayload();
      expect(component.extScreenData).toEqual({ RootField: { Fields: [] } } as any);
    });

    // OID/LockID/ExtScreenID fall back safely when theData is absent (a brand-new record).
    it('should default OID to 0 when theData is absent', () => {
      component.theData = null;
      const payload = (component as any).getPayload();
      expect(payload.OID).toBe(0);
      expect(payload.LockID).toBeUndefined();
      expect(payload.ExtScreenID).toBeUndefined();
    });

    // getRawValue(), not theForm.value: a DISABLED Circumcision must still reach the payload,
    // otherwise the legacy WinForms client reads back a blanked field (silent data loss).
    it('should include disabled controls in the payload', () => {
      component.theData = { ...mockNeonatal, OID: 77 };
      component.theForm.get('Circumcision').setValue(true);
      component.theForm.get('Circumcision').disable();
      component.theForm.get('MomName').setValue('Doe, Jane');
      component.theForm.get('MomName').disable();
      const payload = (component as any).getPayload() as any;
      expect(payload.Circumcision).toBeTrue();
      expect(payload.MomName).toBe('Doe, Jane');
    });

    // The grams normalisation is re-applied here as a guard for programmatic setValue paths.
    it('should normalise a lbs,oz Weight on the way into the payload', () => {
      component.theData = { ...mockNeonatal, OID: 77 };
      component.theForm.get('Weight').setValue('7,4');
      const payload = (component as any).getPayload() as any;
      expect(payload.Weight).toBe('3288');
    });

    // Legacy re-assigns the three mom OIDs AFTER the control mapping, so no stale form value wins.
    it('should apply the mom OIDs after the form mapping', () => {
      component.theData = { ...mockNeonatal, MomObstetricsOID: 999, MomEncounterOID: 999, MomPatientOID: 999 };
      component.momObstetricsOID.set(55);
      component.momEncounterOID = 100;
      component.momPatientOID = 200;
      const payload = (component as any).getPayload();
      expect(payload.MomObstetricsOID).toBe(55);
      expect(payload.MomEncounterOID).toBe(100);
      expect(payload.MomPatientOID).toBe(200);
    });
  });

  // ======== checkInvalidSave ========
  describe('checkInvalidSave', () => {
    it('should flag the UF tab when the child form is invalid', () => {
      (component as any).child = { theForm: { invalid: true } };
      (component as any).checkInvalidSave();
      expect(component.isInvalidUF).toBeTrue();
      // Must NOT pre-seed invalidTabAndFields with the literal string 'UserFields' as a field name -
      // that breaks processInvalidSave's tab-index resolution on every save after the first (regression
      // repro: Save silently stayed on the active tab instead of navigating to User Fields).
      expect((component as any).addInvalidTab).not.toHaveBeenCalledWith(
        NeonatalTabs[NeonatalTabs.UserFields],
        'UserFields'
      );
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    it('should still process invalid save when the child form is valid', () => {
      (component as any).child = { theForm: { invalid: false } };
      (component as any).checkInvalidSave();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    // Two passes, matching Obstetrics: collect the invalid tabs/fields, then surface the message and
    // focus the first invalid control (walking form arrays).
    it('should run processInvalidSave twice - collect, then display', () => {
      (component as any).child = { theForm: { invalid: false } };
      (component as any).checkInvalidSave();
      expect((component as any).processInvalidSave).toHaveBeenCalledTimes(2);
      expect((component as any).processInvalidSave.calls.argsFor(0)).toEqual([NeonatalTabs, false]);
      expect((component as any).processInvalidSave.calls.argsFor(1)).toEqual([
        NeonatalTabs,
        true,
        component.theForm,
        true,
      ]);
      expect(component.submittedInvalid).toBeTrue();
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

    // With no mandatory field left anywhere, a previously-raised UF invalid flag is cleared.
    it('should clear isInvalidUF when nothing is mandatory any more', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({}) };
      component.hasMandatory = false;
      component.isInvalidUF = true;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(false);
      (component as any).updateMandatoryFlags();
      expect(component.hasMandatoryUserFields).toBeFalse();
      expect(component.isInvalidUF).toBeFalse();
    });

    // A still-mandatory field must leave the invalid flag standing.
    it('should keep isInvalidUF when a mandatory User Field remains', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({}) };
      component.hasMandatory = false;
      component.isInvalidUF = true;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      (component as any).updateMandatoryFlags();
      expect(component.hasMandatoryUserFields).toBeTrue();
      expect(component.isInvalidUF).toBeTrue();
    });

    // hasMandatory (from the raw definition) alone is enough to keep the flag raised.
    it('should keep isInvalidUF when the raw definition has a mandatory field', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({}) };
      component.hasMandatory = true;
      component.isInvalidUF = true;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(false);
      (component as any).updateMandatoryFlags();
      expect(component.isInvalidUF).toBeTrue();
    });

    // extScreenData present but no child yet => nothing to read, flags untouched.
    it('should do nothing when there is no child', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = undefined;
      component.hasMandatoryUserFields = true;
      (component as any).updateMandatoryFlags();
      expect(component.hasMandatoryUserFields).toBeTrue();
    });
  });

  // ======== hasVisibleMandatoryUserFields ========
  xdescribe('hasVisibleMandatoryUserFields', () => {
    it('should be false without extScreenData/child', () => {
      component.extScreenData = null;
      expect((component as any).hasVisibleMandatoryUserFields()).toBeFalse();
    });

    it('should delegate to the mandatory-field checker', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({}) };
      const checkSpy = spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(true);
      expect((component as any).hasVisibleMandatoryUserFields()).toBeTrue();
      expect(checkSpy).toHaveBeenCalled();
    });

    it('should return the checker false verdict', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('u').and.returnValue({}) };
      spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(false);
      expect((component as any).hasVisibleMandatoryUserFields()).toBeFalse();
    });

    it('should be false when there is no child', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = undefined;
      expect((component as any).hasVisibleMandatoryUserFields()).toBeFalse();
    });
  });

  // ======== updateCircumcisionDateMandatory ========
  xdescribe('updateCircumcisionDateMandatory', () => {
    it('should return early when no field ID found', () => {
      spyOn(component as any, 'findCircumcisionDateFieldId').and.returnValue(null);
      expect(() => (component as any).updateCircumcisionDateMandatory()).not.toThrow();
    });

    it('should set mandatory when circumcision is checked for male baby', () => {
      spyOn(component as any, 'findCircumcisionDateFieldId').and.returnValue('field123');
      component.theForm.get('Circumcision').setValue(true);
      component.babyGender = 'M';
      (component as any).child = {
        theModel: {
          isRequired: new Map(),
          isMandatory: new Map(),
        },
      };
      (component as any).updateCircumcisionDateMandatory();
      expect((component as any).child.theModel.isRequired.get('field123')).toBeTrue();
      expect((component as any).child.theModel.isMandatory.get('field123')).toBeTrue();
    });

    it('should not set mandatory for female baby', () => {
      spyOn(component as any, 'findCircumcisionDateFieldId').and.returnValue('field123');
      component.theForm.get('Circumcision').setValue(true);
      component.babyGender = 'F';
      (component as any).child = {
        theModel: {
          isRequired: new Map(),
          isMandatory: new Map(),
        },
      };
      (component as any).updateCircumcisionDateMandatory();
      expect((component as any).child.theModel.isRequired.get('field123')).toBeFalse();
    });
  });

  // ======== isCircumcisionDateRequired ========
  xdescribe('isCircumcisionDateRequired', () => {
    it('should return false when circumcision is not checked', () => {
      component.theForm.get('Circumcision').setValue(false);
      expect((component as any).isCircumcisionDateRequired()).toBeFalse();
    });

    it('should return false for female baby', () => {
      component.theForm.get('Circumcision').setValue(true);
      component.babyGender = 'F';
      expect((component as any).isCircumcisionDateRequired()).toBeFalse();
    });

    it('should return false when field not found', () => {
      component.theForm.get('Circumcision').setValue(true);
      component.babyGender = 'M';
      spyOn(component as any, 'findCircumcisionDateFieldId').and.returnValue(null);
      expect((component as any).isCircumcisionDateRequired()).toBeFalse();
    });

    it('should return true when field is empty for male with circumcision', () => {
      component.theForm.get('Circumcision').setValue(true);
      component.babyGender = 'M';
      spyOn(component as any, 'findCircumcisionDateFieldId').and.returnValue('field123');
      component.extScreenData = {
        Data: [{ FieldID: 'field123', DisplayValue: '', LogicalValue: '' }],
      } as any;
      expect((component as any).isCircumcisionDateRequired()).toBeTrue();
    });

    it('should return false when field has value', () => {
      component.theForm.get('Circumcision').setValue(true);
      component.babyGender = 'M';
      spyOn(component as any, 'findCircumcisionDateFieldId').and.returnValue('field123');
      component.extScreenData = {
        Data: [{ FieldID: 'field123', DisplayValue: '01/01/2024' }],
      } as any;
      expect((component as any).isCircumcisionDateRequired()).toBeFalse();
    });
  });

  // ======== findCircumcisionDateFieldId / searchFieldByPrompt ========
  xdescribe('findCircumcisionDateFieldId', () => {
    it('should return null when no extScreenData', () => {
      component.extScreenData = null;
      expect((component as any).findCircumcisionDateFieldId()).toBeNull();
    });

    it('should find field by prompt', () => {
      component.extScreenData = {
        RootField: {
          Prompt: 'Circumcision Date',
          FieldID: 'field123',
        },
      } as any;
      expect((component as any).findCircumcisionDateFieldId()).toBe('field123');
    });

    it('should search nested fields', () => {
      component.extScreenData = {
        RootField: {
          Prompt: 'Other',
          Fields: [
            { Prompt: 'Something', FieldID: 'f1' },
            { Prompt: 'Circumcision date', FieldID: 'field123' },
          ],
        },
      } as any;
      expect((component as any).findCircumcisionDateFieldId()).toBe('field123');
    });

    it('should return null when field not found', () => {
      component.extScreenData = {
        RootField: {
          Prompt: 'Other',
          Fields: [{ Prompt: 'Something', FieldID: 'f1' }],
        },
      } as any;
      expect((component as any).findCircumcisionDateFieldId()).toBeNull();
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

  // ======== onTabSelect ========
  describe('onTabSelect', () => {
    it('should capture the tab heading when user selects a tab', () => {
      (component as any).isRestoringTab = false;
      const event = { heading: 'User Fields' };
      component.onTabSelect(event);
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('should not capture tab heading during restoration phase', () => {
      (component as any).isRestoringTab = true;
      (component as any).selectedTab = 'User Fields';
      const event = { heading: 'General' };
      component.onTabSelect(event);
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('should handle event without heading property', () => {
      (component as any).isRestoringTab = false;
      (component as any).selectedTab = 'General';
      component.onTabSelect({} as any);
      expect((component as any).selectedTab).toBe('General');
    });

    it('should handle null event', () => {
      (component as any).isRestoringTab = false;
      (component as any).selectedTab = 'General';
      component.onTabSelect(null as any);
      expect((component as any).selectedTab).toBe('General');
    });
  });

  // ======== setActiveTab ========
  describe('setActiveTab', () => {
    beforeEach(() => {
      // Mock TabsetComponent with tabs array
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: true },
          { heading: 'User Fields', active: false },
        ],
      };
      (component as any).cd = { detectChanges: jasmine.createSpy('detectChanges') };
    });

    it('should activate the selected tab', () => {
      (component as any).selectedTab = 'User Fields';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeTrue();
      expect((component as any).activeTabHeading).toBe('User Fields');
      expect((component as any).cd.detectChanges).toHaveBeenCalled();
    });

    it('should do nothing when selectedTab is not set', () => {
      (component as any).selectedTab = '';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeTrue();
      expect((component as any).formTabs.tabs[1].active).toBeFalse();
    });

    it('should do nothing when formTabs is not available', () => {
      (component as any).formTabs = undefined;
      (component as any).selectedTab = 'User Fields';
      expect(() => (component as any).setActiveTab()).not.toThrow();
    });

    it('should do nothing when tabs array is not available', () => {
      (component as any).formTabs = { tabs: undefined };
      (component as any).selectedTab = 'User Fields';
      expect(() => (component as any).setActiveTab()).not.toThrow();
    });

    it('should handle when selectedTab does not match any tab', () => {
      (component as any).selectedTab = 'NonExistentTab';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeFalse();
    });

    it('should deactivate all tabs before activating the target tab', () => {
      (component as any).formTabs.tabs[0].active = true;
      (component as any).formTabs.tabs[1].active = true;
      (component as any).selectedTab = 'User Fields';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeTrue();
    });
  });

  // ======== toggleDocumentSidebar ========
  describe('toggleDocumentSidebar', () => {
    it('should reset GenericUF to null and call super', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'toggleDocumentSidebar');
      const nextSpy = spyOn(mockUIControlComponentService.GenericUF, 'next');
      component.toggleDocumentSidebar();
      expect(nextSpy).toHaveBeenCalledWith(null);
      expect(Object.getPrototypeOf(Object.getPrototypeOf(component)).toggleDocumentSidebar).toHaveBeenCalled();
    });
  });

  // ======== ngAfterViewInit / ngOnDestroy ========
  describe('lifecycle', () => {
    it('ngAfterViewInit should call super', () => {
      const superSpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngAfterViewInit');
      component.ngAfterViewInit();
      expect(superSpy).toHaveBeenCalled();
    });

    it('ngAfterViewInit should not call setActiveTab when selectedTab is empty', (done) => {
      const setActiveTabSpy = spyOn(component as any, 'setActiveTab');
      (component as any).selectedTab = '';
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(setActiveTabSpy).not.toHaveBeenCalled();
        expect((component as any).isRestoringTab).toBeFalse();
        done();
      }, 250);
    });

    it('ngAfterViewInit should call setActiveTab when selectedTab is set', (done) => {
      const setActiveTabSpy = spyOn(component as any, 'setActiveTab');
      (component as any).selectedTab = 'User Fields';
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(setActiveTabSpy).toHaveBeenCalled();
        expect((component as any).isRestoringTab).toBeFalse();
        done();
      }, 250);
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

    it('ngOnDestroy should handle undefined countEffect and lockIdSubscription', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).countEffect = undefined;
      (component as any).lockIdSubscription = undefined;
      (component as any).finalCleanUpForDocList = false;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('ngOnDestroy should capture active tab before cleanup', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: false },
          { heading: 'User Fields', active: true },
        ],
      };
      component.ngOnDestroy();
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('ngOnDestroy should handle when no tab is active', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: false },
          { heading: 'User Fields', active: false },
        ],
      };
      const previousSelectedTab = (component as any).selectedTab;
      component.ngOnDestroy();
      expect((component as any).selectedTab).toBe(previousSelectedTab);
    });
  });
});
