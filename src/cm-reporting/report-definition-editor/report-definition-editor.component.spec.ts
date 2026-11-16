import { ChangeDetectorRef, ElementRef, signal, WritableSignal, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, fakeAsync, flush, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';
import { MessageAction, MessageComponent } from 'src/cm-core/modal/message/message.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { AccessLogService, AuthenticationService, CoreService, LockingService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { Component } from '@angular/core';
import { ScheduleReportComponent } from '../indicator-landing/schedule-report/schedule-report.component';

/** Stub for ScheduleReportComponent to avoid its deep ScheduleReportingService/ScheduledReportService/CoreService chain. */
@Component({ selector: 'cm-app-schedule-report', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class ScheduleReportStubComponent {}
import { ParameterType } from './services/record-selection-data';
import { ReportDefinitionEditorService } from './services/report-definition-editor.service';
import { ReportDefinitionEditorComponent } from './report-definition-editor.component';
import { IndicatorCriterionModalComponent } from './components/record-selection-panel/components/indicator-criterion-modal/indicator-criterion-modal.component';
import { CriterionModalComponent } from './components/record-selection-panel/components/criterion-modal/criterion-modal.component';
import { FormulaBuilderModalComponent } from './components/formula-library-panel/components/formula-builder-modal/formula-builder-modal.component';
import { CollectionModalComponent } from './components/formula-library-panel/components/collection-modal/collection-modal.component';
import { ExportFileModalComponent } from './components/export-file-modal/export-file-modal.component';
import { PreviewCountModalComponent } from './components/preview-count-modal/preview-count-modal.component';
import { SaveAsModalComponent } from './components/save-as-modal/save-as-modal.component';
import { MoreReportDataModalComponent } from './components/more-report-data-modal/more-report-data-modal.component';
import { DataSourceLinksModalComponent } from './components/data-source-links-modal/data-source-links-modal.component';
import { DataSourceLookupModalComponent } from './components/data-source-lookup-modal/data-source-lookup-modal.component';
import { OrderByModalComponent } from './components/report-canvas/components/order-by-modal/order-by-modal.component';
import { LayoutSettingsModalComponent } from './components/layout-settings-modal/layout-settings-modal.component';
import { ReportItemType, SectionName } from './services/report-canvas-data';
import { RuntimeCriteriaModalComponent } from './components/runtime-criteria-modal/runtime-criteria-modal.component';

/**
 * Scope note: this component is 2000+ lines extending `ModuleComponent` (pill/lock/access-log machinery). This
 * suite covers the testable surface reachable from the "Create new definition" path without rendering the
 * post-confirm template (so the heavy canvas/formula-library/record-selection children never instantiate):
 * the name gate, the right-rail exclusivity, data-source add/remove/join, and record-selection delegation.
 * Save / Save As / Compile / Export / Formula builder / lock-contention paths are NOT covered here — each needs
 * its own dedicated pass with its own service surface (file-saver, compile endpoints, lock reacquire).
 */
describe('ReportDefinitionEditorComponent (17.16/17.17, legacy ReporTrack.vb)', () => {
  let component: ReportDefinitionEditorComponent;
  let fixture: ComponentFixture<ReportDefinitionEditorComponent>;
  let editorService: jasmine.SpyObj<ReportDefinitionEditorService>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let accessLogService: jasmine.SpyObj<AccessLogService>;

  let toast: { ErrorToast: jasmine.Spy; genericToast: jasmine.Spy; successToast: jasmine.Spy };

  let mockParamMap: { get: (key: string) => string | null };

  // Root singletons outlive a test's TestBed teardown, so spy once and reset on every later test.
  const spyOrReset = (obj: object, method: string): jasmine.Spy => {
    const existing = (obj as Record<string, jasmine.Func>)[method];
    const spy = jasmine.isSpy(existing) ? (existing as jasmine.Spy) : spyOn(obj as never, method as never);
    spy.calls.reset();
    return spy;
  };

  /** A modal ref; `content.value` is read on `onHidden`, as `showEditorMessage` does. */
  const modalRef = (content: Record<string, unknown> = {}) => ({
    content,
    onHidden: new Subject<void>(),
    onHide: new Subject<void>(),
  });

  beforeEach(async () => {
    // no FunctionCode -> RPTRK; "name" is a draft marker (as if already redirected) -> "Create new definition"
    mockParamMap = { get: (key: string) => (key === 'name' ? 'draft-test-fixture' : null) };

    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity'],
      { cmFunctions: { getEditFromView: jasmine.createSpy().and.returnValue('RPTRK') }, loggedIn: true, loggingOut: false }
    );
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({ AuthFunctionsObj: {}, WorklistFunctionsObj: {} } as never);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    const patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'clearNonPatient']);

    reportingService = jasmine.createSpyObj('ReportingService', [
      'markReportDocumentListStale',
      'getAvailableFormulas',
      'getColumnCollections',
      'getDataSourceTree',
      'getFormula',
      'deleteColumnCollection',
      'getReportSqlType',
      'getFormulaForEdit',
      'deleteFormula',
      'getColumnCollectionForEdit',
      'getDefinitionOutput',
      'buildAutoView',
      'getReportDefinition',
    ]);
    (reportingService as unknown as { reportDocumentListDirty: WritableSignal<boolean> }).reportDocumentListDirty = signal(false);
    reportingService.getAvailableFormulas.and.returnValue(of([]));
    reportingService.getColumnCollections.and.returnValue(of([]));
    reportingService.getDataSourceTree.and.returnValue(of(null));
    reportingService.getFormula.and.returnValue(of(null));
    reportingService.deleteColumnCollection.and.returnValue(of(true));
    reportingService.getReportSqlType.and.returnValue(of(''));
    reportingService.getFormulaForEdit.and.returnValue(of({ OID: 1, LockID: 5 } as never));
    reportingService.deleteFormula.and.returnValue(of(true));
    reportingService.getColumnCollectionForEdit.and.returnValue(of({ OID: 1 } as never));
    reportingService.getDefinitionOutput.and.returnValue(of({ Content: 'QQ==', FileName: 'X.txt' } as never));
    reportingService.buildAutoView.and.returnValue(of({ ViewResult: [] } as never));
    reportingService.getReportDefinition.and.returnValue(of(null));

    editorService = jasmine.createSpyObj('ReportDefinitionEditorService', ['isNameUnique', 'load', 'save', 'rename']);
    editorService.isNameUnique.and.returnValue(of(true));
    editorService.load.and.returnValue(of(null));
    editorService.save.and.returnValue(of({ Saved: true, OID: 77 } as never));
    editorService.rename.and.returnValue(of({ Validated: true, Renamed: true } as never));

    const router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/reporting/report-definition-editor/RPTRK',
    });

    const toastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);

    coreService = jasmine.createSpyObj(
      'CoreService',
      ['cleanupSecureCommentsFrom', 'getSiteParameter', 'getSecureComment', 'extendedScreenAppVarsGet', 'getFunctionDefn'],
      { countOfDocument: new BehaviorSubject(false), listOfDocument: new BehaviorSubject(null) }
    );
    coreService.getSiteParameter.and.returnValue(of(['N'] as never));
    coreService.getSecureComment.and.returnValue(of({ Secured: false }));
    coreService.extendedScreenAppVarsGet.and.returnValue(of(null));
    coreService.getFunctionDefn.and.returnValue(of(null));

    const rulesService = jasmine.createSpyObj('RulesService', ['setValidationDisplayStatus', 'setclikedsaveformStatus', 'getInterQualValue']);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getOpenItems', 'setItemIsDirty', 'handleDirtyStatus', 'getStoredData', 'saveDataToSessionStorage',
        'setItemDescription', 'removeItem', 'getItem', 'getItemIndexByProp', 'getItemList',
        'getItemProp', 'getPreviousAvailablePill', 'getTraversalIndex', 'registerItem', 'selectItem',
        'setItemKey', 'setItemName', 'setItemRoute', 'markTraversal', 'cameFromWorklist',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, loadAction: null, pendingCancelPillIndex: null }
    );
    openItemsService.getItem.and.returnValue({ componentKey: 'RPTRK|NEW', name: '', route: '' } as never);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);
    openItemsService.getTraversalIndex.and.returnValue(-1);

    const lockingService = jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']);

    accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    // The template renders <ngx-spinner> unconditionally; its own NgxSpinnerComponent.ngOnInit calls getSpinner().
    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);
    const helpService = jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']);
    const loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });
    const toastService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError', 'successToast', 'ErrorToast', 'genericToast']);
    const sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      ['setCommentSidebarStatus', 'setDocumentSidebarStatus', 'getCommentSidebarStatus', 'getDocumentSidebarStatus', 'setDocumentDetails', 'setScheduleSidebarStatus'],
      { showCommentSidebar: new BehaviorSubject(false), scheduleCloseRequest$: new Subject() }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

    modalService = jasmine.createSpyObj('BsModalService', ['show'], { onHide: new Subject(), onHidden: new Subject() });

    const menuService = jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']);

    // ModuleComponent itself `inject()`s DocumentService directly — without a mock, Angular tries to construct
    // the real one, which needs the midas-api CoreService (a different token than cm-services' CoreService above).
    const documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    await TestBed.configureTestingModule({
      imports: [ReportDefinitionEditorComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: mockParamMap }, url: new Subject() } },
        { provide: ToastrService, useValue: toastr },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: lockingService },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: helpService },
        { provide: FieldRulesService, useValue: null },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: ReportDefinitionEditorService, useValue: editorService },
        { provide: ReportingService, useValue: reportingService },
        { provide: MenuService, useValue: menuService },
        { provide: DocumentService, useValue: documentService },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
    })
      // ScheduleReportComponent has deep dependencies (ScheduledReportService → CommonPropertiesService → CoreService
      // from midas-api), which we don't need to construct for the pill-restore tests. Replacing the host's
      // ScheduleReportComponent import with an empty stub prevents those services from being instantiated when
      // activePanel = 'schedule' is restored.
      .overrideComponent(ReportDefinitionEditorComponent, {
        remove: { imports: [ScheduleReportComponent] },
        add: { imports: [ScheduleReportStubComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ReportDefinitionEditorComponent);
    component = fixture.componentInstance;

    // CmCoreModule brings in ModalModule.forRoot() / an AccessLog module, whose module-level providers win over
    // the TestBed-level ones above for these two tokens (same gotcha noted in definition-detail.component.spec.ts).
    // Spy on the REAL instances the component actually resolves, reusing the same `modalService` /
    // `accessLogService` variables so every existing `.and.returnValue(...)` call below keeps working unchanged.
    modalService = component['modalService'] as jasmine.SpyObj<BsModalService>;
    spyOrReset(modalService, 'show').and.callFake(() => modalRef() as never);

    accessLogService = component['accesslogService'] as jasmine.SpyObj<AccessLogService>;
    // accessLogAdd only posts when Action is non-null (modulecomponent.ts:1307), so echo the action back.
    spyOrReset(accessLogService, 'setAccessLogAction').and.callFake(
      (action: unknown, _id: unknown, log: object) => ({ ...(log ?? {}), Action: action }) as never
    );
    spyOrReset(accessLogService, 'addAuditLog').and.returnValue(of(null));

    const realToast = component['toastService'];
    toast = {
      ErrorToast: spyOrReset(realToast, 'ErrorToast').and.stub(),
      genericToast: spyOrReset(realToast, 'genericToast').and.stub(),
      successToast: spyOrReset(realToast, 'successToast').and.stub(),
    };

    // ngOnInit only renders the (lightweight) name-gate branch — confirmed() stays false, so the heavy
    // post-confirm body (canvas / formula library / record selection) never mounts.
    fixture.detectChanges();
  });

  it('starts a brand-new, unconfirmed definition with the name gate showing', () => {
    expect(component).toBeTruthy();
    expect(component.confirmed()).toBeFalse();
    expect(component.hasSources()).toBeFalse();
    expect(component.recordSelectionDisabled()).toBeTrue();
    expect(component.formulasDisabled()).toBeTrue();
  });

  describe('name gate (confirmName)', () => {
    it('rejects a blank name without a server round trip', () => {
      component.confirmName();
      expect(component.nameFieldError()).toBe('Enter a valid report name.');
      expect(editorService.isNameUnique).not.toHaveBeenCalled();
    });

    it('reports a collision and stays unconfirmed', () => {
      editorService.isNameUnique.and.returnValue(of(false));
      component['theForm'].controls.Name.setValue('Taken');
      component.confirmName();
      expect(component.confirmed()).toBeFalse();
      expect(component.nameFieldError()).toContain('already exists');
    });

    it('confirms on a unique name and writes the entry access log once', () => {
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callThrough();
      component['theForm'].controls.Name.setValue('My Report');
      component.confirmName();
      expect(editorService.isNameUnique).toHaveBeenCalledWith('MY_REPORT', 0, 'New Report');
      expect(component.confirmed()).toBeTrue();
      expect(component['theData'].Name).toBe('MY_REPORT');
      expect(component.activePanel()).toBe('dataSources');
      expect(accessLogAddSpy).toHaveBeenCalledTimes(1);
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
    });

    it('does not open the Data sources panel when the name is blank or taken', () => {
      component.confirmName();
      expect(component.activePanel()).toBeNull();
      editorService.isNameUnique.and.returnValue(of(false));
      component['theForm'].controls.Name.setValue('Taken');
      component.confirmName();
      expect(component.activePanel()).toBeNull();
    });

    it('is a no-op while a check is already in flight or once already confirmed', () => {
      component.checkingName.set(true);
      component.confirmName();
      expect(editorService.isNameUnique).not.toHaveBeenCalled();
      component.checkingName.set(false);
      component.confirmed.set(true);
      component.confirmName();
      expect(editorService.isNameUnique).not.toHaveBeenCalled();
    });
  });

  describe('right rail (common-layout-pattern §3b)', () => {
    it('togglePanel claims the rail, and a repeat click closes it', () => {
      component.togglePanel('dataSources');
      expect(component.activePanel()).toBe('dataSources');
      component.togglePanel('dataSources');
      expect(component.activePanel()).toBeNull();
    });

    it('opening one panel replaces whichever was open', () => {
      component.togglePanel('dataSources');
      component.togglePanel('recordSelection');
      expect(component.activePanel()).toBe('recordSelection');
    });

    it('closePanel clears the schedule snapshot and releases the rail', () => {
      component.togglePanel('dataSources');
      component.closePanel();
      expect(component.activePanel()).toBeNull();
      expect(component.scheduleDefinition()).toBeNull();
    });

    it('getDataToStore captures whichever rail panel is open, so a pill reopen can restore it', () => {
      expect(component['getDataToStore']().activePanel).toBeNull();
      component.togglePanel('recordSelection');
      expect(component['getDataToStore']().activePanel).toBe('recordSelection');
    });
  });

  describe('data sources (Phase 3)', () => {
    const patient: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };

    beforeEach(() => {
      // Confirm first — a confirmed, named report is the realistic state for data-source edits.
      component['theForm'].controls.Name.setValue('My Report');
      component.confirmName();
    });

    it('onDataSourceChosen adds a source once and drops a repeat silently', () => {
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      expect(component.sources().length).toBe(1);
      expect(component.hasSources()).toBeTrue();
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      expect(component.sources().length).toBe(1);
    });

    it('a newly added source keeps the data sources panel open and opens Add field', () => {
      expect(component.activePanel()).toBe('dataSources');
      expect(component.addFieldOpen()).toBeFalse();
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      expect(component.activePanel()).toBe('dataSources');
      expect(component.addFieldOpen()).toBeTrue();
    });

    it('a repeat add leaves the rail panel and Add field state unchanged', () => {
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      component.togglePanel('recordSelection');
      component.addFieldOpen.set(false);
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      expect(component.activePanel()).toBe('recordSelection');
      expect(component.addFieldOpen()).toBeFalse();
    });

    it('onJoinToggled flips the join on the chosen source', () => {
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      component.onJoinToggled(0);
      expect(component.sources()[0].JoinType).not.toBe('equi');
    });

    it('onRemoveDataSource removes a source with nothing blocking it', () => {
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      component.onRemoveDataSource(0);
      expect(component.sources().length).toBe(0);
    });

    it('removing the last source after criteria were edited this session confirms the close-without-saving warning', () => {
      component['onDataSourceChosen']({ dataSource: patient, includeModules: true, includeDictionaries: false });
      component['criteriaEdited'] = true;
      const hidden = new Subject<void>();
      modalService.show.and.returnValue({ content: {}, onHidden: hidden } as never);
      component.onRemoveDataSource(0);
      expect(modalService.show).toHaveBeenCalled();
      expect(component.sources().length).toBe(1); // not removed yet — waiting on the confirm
    });

    it('openDataSourceLookup / openLinks are no-ops while inquiry mode (read-only)', () => {
      component['isInquiryMode'] = true;
      component.openDataSourceLookup();
      component.openLinks();
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  describe('record selection delegation (Phase 5)', () => {
    beforeEach(() => {
      component['theForm'].controls.Name.setValue('My Report');
      component.confirmName();
    });

    const criterion = (oid: number): ReporTrackReportParameter => ({
      OID: oid,
      ParameterType: ParameterType.Data,
      DisplayName: `Field ${oid}`,
      LogicalJoin: 'AND',
      ContainerParameterOID: 0,
    });

    it('onAddGroup adds a new group and dirties the form', () => {
      component.onAddGroup(0);
      expect(component.parameters().some((p) => p.ParameterType === ParameterType.ParameterGroup)).toBeTrue();
      expect(component['theForm'].dirty).toBeTrue();
      expect(component['criteriaEdited']).toBeTrue();
    });

    it('onLevelJoinChanged sets every sibling at that level', () => {
      component['setParameters']([criterion(1), criterion(2)]);
      component.onLevelJoinChanged({ containerOid: 0, join: 'OR' });
      expect(component.parameters().every((p) => p.LogicalJoin === 'OR')).toBeTrue();
    });

    it('onRemoveCriterion removes the parameter', () => {
      component['setParameters']([criterion(1), criterion(2)]);
      component.onRemoveCriterion(component.parameters()[0]);
      expect(component.parameters().map((p) => p.OID)).toEqual([2]);
    });

    it('onRenameGroup updates only the matching group', () => {
      const group: ReporTrackReportParameter = { OID: 9, ParameterType: ParameterType.ParameterGroup, DisplayName: 'Old', ContainerParameterOID: 0 };
      component['setParameters']([group]);
      component.onRenameGroup({ group: component.parameters()[0], name: 'New' });
      expect(component.parameters()[0].DisplayName).toBe('New');
    });

    it('onMoveCriterion re-homes a criterion into a group', () => {
      const group: ReporTrackReportParameter = { OID: 9, ParameterType: ParameterType.ParameterGroup, DisplayName: 'G', ContainerParameterOID: 0 };
      component['setParameters']([criterion(1), group]);
      const moved = component.parameters().find((p) => p.OID === 1);
      component.onMoveCriterion({ parameter: moved, containerOid: 9, before: null });
      expect(component.parameters().find((p) => p.OID === 1)?.ContainerParameterOID).toBe(9);
    });

    it('onUngroup lifts a group\'s members back to its own container', () => {
      const group: ReporTrackReportParameter = { OID: 9, ParameterType: ParameterType.ParameterGroup, DisplayName: 'G', ContainerParameterOID: 0 };
      const member: ReporTrackReportParameter = { ...criterion(1), ContainerParameterOID: 9 };
      component['setParameters']([group, member]);
      component.onUngroup(component.parameters()[0]);
      expect(component.parameters().some((p) => p.ParameterType === ParameterType.ParameterGroup)).toBeFalse();
      expect(component.parameters().find((p) => p.OID === 1)?.ContainerParameterOID).toBe(0);
    });

    it('onAddCondition opens the criterion dialog with no fixed kind, and a save upserts the new parameter', () => {
      const saved = new Subject<{ parameter: ReporTrackReportParameter; sourcePath: ReporTrackDataSource[] }>();
      modalService.show.and.returnValue({ content: { saved } } as never);
      component.onAddCondition({ kind: null, containerOid: 0 });
      expect(modalService.show).toHaveBeenCalled();
      saved.next({ parameter: criterion(1), sourcePath: [] });
      expect(component.parameters().length).toBe(1);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('onEditCriterion routes an indicator to the indicator dialog and a plain criterion to the criterion dialog', () => {
      const indicator: ReporTrackReportParameter = { OID: 3, ParameterType: ParameterType.Indicator, DisplayName: 'Ind', ContainerParameterOID: 0 };
      modalService.show.and.returnValue({ content: { saved: new Subject() } } as never);
      component.onEditCriterion(indicator);
      expect(modalService.show.calls.mostRecent().args[0]).toBe(IndicatorCriterionModalComponent);

      modalService.show.calls.reset();
      component.onEditCriterion(criterion(1));
      expect(modalService.show.calls.mostRecent().args[0]).toBe(CriterionModalComponent);
    });
  });

  // ---------------------------------------------------------------------------------------------------------------
  // Shared helpers for the blocks below
  // ---------------------------------------------------------------------------------------------------------------

  const patientDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };
  const encounterDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Encounter', DisplayName: 'Encounter' };

  const confirmReport = (name = 'My Report'): void => {
    component['theForm'].controls.Name.setValue(name);
    component.confirmName();
  };

  const addSource = (ds: ReporTrackDataSource): void =>
    component['onDataSourceChosen']({ dataSource: ds, includeModules: true, includeDictionaries: false });

  /** The next modal answers `value` when it closes (`undefined` = a dismiss). */
  const answer = (value?: string) => {
    const ref = modalRef(value === undefined ? {} : { value });
    modalService.show.and.returnValue(ref as never);
    return ref;
  };

  /** The next modal exposes `emitter` under `key` on its content (`saved`, `applied`, `confirmed`, …). */
  const emitting = <T>(key: string) => {
    const emitter = new Subject<T>();
    modalService.show.and.returnValue(modalRef({ [key]: emitter }) as never);
    return emitter;
  };

  const lastModal = (): unknown => modalService.show.calls.mostRecent().args[0];

  const dataCriterion = (oid: number, field = 'CSQL.Patient.DOB'): ReporTrackReportParameter => ({
    OID: oid,
    ParameterType: ParameterType.Data,
    DisplayName: `Field ${oid}`,
    LogicalJoin: 'AND',
    ContainerParameterOID: 0,
    DataSourceFields: [field],
  });

  describe('loadDefinition (opening an existing definition)', () => {
    it('fails cleanly when the definition is not found', () => {
      editorService.load.and.returnValue(of(null));
      component['loadDefinition']('OLDRPT', false);
      expect(component.loadFailed()).toBeTrue();
      expect(component.loadFailedMessage()).toBe('OLDRPT could not be found.');
      expect(component.confirmed()).toBeFalse();
      expect(toast.ErrorToast).toHaveBeenCalled();
    });

    it('refuses a Document definition and releases the lock it took', () => {
      const removeLock = spyOrReset(component['lockingService'], 'removeLock').and.stub();
      editorService.load.and.returnValue(of({ Name: 'DOC', ReportStyle: 2, LockID: 9 } as never));
      component['loadDefinition']('DOC', false);
      expect(removeLock).toHaveBeenCalledWith(9);
      expect(component.loadFailedMessage()).toContain('document definition');
    });

    it('shows the server\'s plain-string error body', () => {
      editorService.load.and.returnValue(throwError(() => ({ error: 'Record is locked.' })));
      component['loadDefinition']('OLDRPT', false);
      expect(component.loadFailedMessage()).toBe('Record is locked.');
    });

    it('falls back to a generic message when the error has no string body', () => {
      editorService.load.and.returnValue(throwError(() => new Error('boom')));
      component['loadDefinition']('OLDRPT', false);
      expect(component.loadFailedMessage()).toBe('Unable to open OLDRPT.');
    });

    describe('SQL type chip', () => {
      const chipText = (): string | undefined =>
        (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${component.testIds.sqlTypeChip}"]`)?.textContent?.trim();

      const load = (type: string | null): void => {
        spyOrReset(component['lockingService'], 'removeLock').and.stub();
        reportingService.getDataSourceTree.and.returnValue(of({ ...patientDs, Fields: [] }));
        reportingService.getReportSqlType.and.returnValue(of(type as never));
        editorService.load.and.returnValue(of({ Name: 'OLDRPT', ReportStyle: 0, LockID: 5, DataSources: [patientDs], ReportItems: [] } as never));
        component['loadDefinition']('OLDRPT', false);
        fixture.detectChanges();
      };

      it('is empty until the type is fetched', () => {
        expect(component.sqlType()).toBeNull();
        expect(component.sqlTypeChip()).toBe('');
      });

      it('shows CSQL for an empty type', () => {
        load('');
        expect(reportingService.getReportSqlType).toHaveBeenCalledWith('OLDRPT');
        expect(component.sqlTypeChip()).toBe('CSQL');
        expect(chipText()).toBe('Type: CSQL');
      });

      it('shows KBSQL for a KB type', () => {
        load('KB');
        expect(component.sqlTypeChip()).toBe('KBSQL');
        expect(chipText()).toBe('Type: KBSQL');
      });

      it('treats a null answer as CSQL', () => {
        load(null);
        expect(component.sqlTypeChip()).toBe('CSQL');
      });
    });

    it('applies a loaded Report definition, shows its server message and loads its source trees', () => {
      spyOrReset(component['lockingService'], 'removeLock').and.stub();
      reportingService.getDataSourceTree.and.returnValue(of({ ...patientDs, Fields: [] }));
      editorService.load.and.returnValue(
        of({
          Name: 'OLDRPT',
          ReportStyle: 0,
          LockID: 5,
          FriendlyName: 'Title',
          Tracer: 'Tracer',
          DataSources: [patientDs],
          ReportItems: [],
          Message: 'A data source no longer exists.',
        } as never)
      );
      component['loadDefinition']('OLDRPT', false);
      expect(component.confirmed()).toBeTrue();
      expect(component['theForm'].controls.Name.value).toBe('OLDRPT');
      expect(component.reportName()).toBe('OLDRPT');
      expect(component.titleChip()).toBe('Title');
      expect(component.sourceTreeList().length).toBe(1);
      expect(toast.genericToast).toHaveBeenCalledWith('A data source no longer exists.', '', 'warning');
    });
  });

  describe('Report details / File Structure Explorer', () => {
    beforeEach(() => confirmReport());

    it('applies Report details in memory and dirties the form', () => {
      const applied = emitting('applied');
      component.openReportDetails();
      expect(lastModal()).toBe(MoreReportDataModalComponent);
      applied.next({ Name: 'MY_REPORT', FriendlyName: 'Title', Tracer: 'Tr', Comments: 'c' });
      expect(component.titleChip()).toBe('Title');
      expect(component.tracerChip()).toBe('Tr');
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('stages a rename for a saved report, and un-stages it when renamed back', () => {
      component['theData'] = { ...component['theData'], OID: 5 };
      let applied = emitting('applied');
      component.openReportDetails();
      applied.next({ Name: 'NEW_NAME', FriendlyName: '', Tracer: '', Comments: '' });
      expect(component['renameFrom']).toBe('MY_REPORT');
      expect(component['theData'].Name).toBe('NEW_NAME');

      applied = emitting('applied');
      component.openReportDetails();
      applied.next({ Name: 'MY_REPORT', FriendlyName: '', Tracer: '', Comments: '' });
      expect(component['renameFrom']).toBe('');
    });

    it('opens File Structure Explorer through the shared menu dispatcher', () => {
      const open = spyOrReset(component['menuService'], 'openDefaultRouteFunction').and.stub();
      component.openFileStructureExplorer();
      expect(open).toHaveBeenCalledWith(jasmine.objectContaining({ DisplayName: 'File Structure Explorer' }));
    });
  });

  describe('schedule and formula panel', () => {
    const withDetailField = (): void => {
      component['theData'] = {
        ...component['theData'],
        ReportItems: [
          { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
          { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
        ],
      };
    };
    /** Legacy's Schedule button only enables after a successful Save (`theData.OID > 0`). */
    const markSaved = (): void => {
      component['theData'] = { ...component['theData'], OID: 1 };
    };

    beforeEach(() => confirmReport());

    it('does not open the schedule drawer without a data source', () => {
      component.openSchedule();
      expect(component.activePanel()).not.toBe('schedule');
    });

    it('does not open the schedule drawer before the report has been saved', () => {
      addSource(patientDs);
      withDetailField();
      component.openSchedule();
      expect(component.activePanel()).not.toBe('schedule');
      expect(component.scheduleDefinition()).toBeNull();
    });

    // Without this guard, a report with no detail field scheduled fine and ran on every cycle, silently
    // producing an empty rendered report (same field guard as `requestCompile`/`requestPreview`).
    it('refuses to open the schedule drawer for a report with no detail field', () => {
      addSource(patientDs);
      markSaved();
      component.openSchedule();
      expect(component.activePanel()).not.toBe('schedule');
      expect(component.scheduleDefinition()).toBeNull();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to schedule', 'The report must contain at least one field. Operation aborted.');
    });

    it('opens the schedule drawer with a snapshot, and a second click closes it', () => {
      addSource(patientDs);
      withDetailField();
      markSaved();
      component.openSchedule();
      expect(component.activePanel()).toBe('schedule');
      expect(component.scheduleDefinition()).not.toBeNull();
      component.openSchedule();
      expect(component.activePanel()).toBeNull();
      expect(component.scheduleDefinition()).toBeNull();
    });

    it('opening the formulas panel loads the library', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      component.togglePanel('formulas');
      expect(load).toHaveBeenCalled();
    });
  });

  describe('formula library (Phase 10)', () => {
    beforeEach(() => {
      confirmReport();
      addSource(patientDs);
    });

    it('clears the library without a call when the report has no sources', () => {
      component['theData'] = { ...component['theData'], DataSources: [] };
      component.libraryFormulas.set([{ OID: 1 }]);
      reportingService.getAvailableFormulas.calls.reset();
      component.loadFormulaLibrary();
      expect(component.libraryFormulas()).toEqual([]);
      expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
    });

    it('loads detail formulas and collections for the report sources', () => {
      reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1, DisplayName: 'Age' }]));
      reportingService.getColumnCollections.and.returnValue(of([{ CollectionOID: 2 }]));
      component.loadFormulaLibrary();
      expect(reportingService.getAvailableFormulas).toHaveBeenCalledWith(['CSQL.Patient'], true);
      expect(component.libraryFormulas().length).toBe(1);
      expect(component.libraryCollections().length).toBe(1);
      expect(component.libraryLoading()).toBeFalse();
    });

    it('keeps the formulas when only the collections call fails', () => {
      reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1 }]));
      reportingService.getColumnCollections.and.returnValue(throwError(() => new Error('boom')));
      component.loadFormulaLibrary();
      expect(component.libraryFormulas().length).toBe(1);
      expect(component.libraryCollections()).toEqual([]);
    });

    it('reports a formulas failure and empties both halves', () => {
      reportingService.getAvailableFormulas.and.returnValue(throwError(() => new Error('boom')));
      component.loadFormulaLibrary();
      expect(component.libraryFormulas()).toEqual([]);
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to load formulas', '');
    });

    /** Save (staying open) reloads the definition with `reacquire: true` to retake the lock Save released —
     *  but nothing about the formulas or collections changed just by saving. A prior fix force-refetched the
     *  library on reacquire so an open panel would not go blank; this is tighter — reacquiring the SAME
     *  report's lock must not touch the library at all, loaded or not, same as the Document editor's save
     *  (which never calls back into its formula library). */
    it('leaves an already-loaded library untouched across a reacquire reload (Save staying open)', () => {
      reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1, DisplayName: 'Age' }]));
      reportingService.getColumnCollections.and.returnValue(of([]));
      component.togglePanel('formulas');
      expect(component.libraryFormulas().length).toBe(1);

      reportingService.getAvailableFormulas.calls.reset();
      editorService.load.and.returnValue(
        of({ Name: 'My Report', ReportStyle: 0, LockID: 5, DataSources: [patientDs] } as never)
      );
      component['loadDefinition']('My Report', true);

      expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
      expect(component.libraryFormulas().length).toBe(1);
    });

    it('still clears a stale library when a genuinely different report loads (not a reacquire)', () => {
      reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1, DisplayName: 'Age' }]));
      reportingService.getColumnCollections.and.returnValue(of([]));
      component.loadFormulaLibrary();
      expect(component.libraryFormulas().length).toBe(1);

      editorService.load.and.returnValue(
        of({ Name: 'Other Report', ReportStyle: 0, LockID: 5, DataSources: [patientDs] } as never)
      );
      component['loadDefinition']('Other Report', false);

      expect(component.libraryFormulas()).toEqual([]);
    });

    it('follows the active band: Details = detail, any other band = group, refetching only while visible', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      component.onActiveSectionChanged('Details');
      expect(component.formulaKind()).toBe('Detail');
      expect(load).not.toHaveBeenCalled();

      component.activePanel.set('formulas');
      component.onActiveSectionChanged('Page Header');
      expect(component.formulaKind()).toBe('Group');
      expect(load).toHaveBeenCalledTimes(1);

      component.onActiveSectionChanged('Page Footer');
      expect(load).toHaveBeenCalledTimes(1);
    });

    /** The canvas's "+ Add field" drawer reads its Formulas node straight from `libraryFormulas` (the
     *  `formulas` input it's handed) — same signal the sidebar panel feeds. These two keep that signal
     *  loaded for the drawer too, so a formula added/edited/deleted via the sidebar shows up there without
     *  needing to close and reopen anything. */
    it('loads the formula library when the "+ Add field" drawer opens, not just the sidebar panel', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      component.onAddFieldOpenChanged(true);
      expect(load).toHaveBeenCalledTimes(1);
      component.onAddFieldOpenChanged(false);
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('also refetches for the drawer (not just the sidebar panel) when the active band changes', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      component.addFieldOpen.set(true);
      component.onActiveSectionChanged('Page Header');
      expect(component.formulaKind()).toBe('Group');
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('openFormulaBuilder is a no-op in inquiry mode', () => {
      component['isInquiryMode'] = true;
      component.openFormulaBuilder(null);
      expect(reportingService.getReportSqlType).not.toHaveBeenCalled();
    });

    it('opens the builder for a new formula and reloads the library on save', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      const saved = emitting<number>('saved');
      component.openFormulaBuilder(null);
      expect(lastModal()).toBe(FormulaBuilderModalComponent);
      saved.next(3);
      expect(load).toHaveBeenCalled();
      expect(toast.successToast).toHaveBeenCalledWith('Save Success!', 'Formula Saved Successfully');
    });

    it('opens the builder for an edit once the lock is granted', () => {
      reportingService.getFormulaForEdit.and.returnValue(of({ OID: 4, LockID: 5 } as never));
      component.openFormulaBuilder({ OID: 4 });
      expect(reportingService.getFormulaForEdit).toHaveBeenCalledWith(4);
      expect(lastModal()).toBe(FormulaBuilderModalComponent);
    });

    it('refuses an edit when the lock is not granted', () => {
      reportingService.getFormulaForEdit.and.returnValue(of({ OID: 4, LockID: 0, LockMessage: 'Held by Jane' } as never));
      component.openFormulaBuilder({ OID: 4 });
      expect(lastModal()).toBe(MessageComponent);
    });

    it('reports a failed edit load', () => {
      reportingService.getFormulaForEdit.and.returnValue(throwError(() => new Error('boom')));
      component.openFormulaBuilder({ OID: 4 });
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to open the formula', '');
    });

    // A fake canvas carrying just what `placeOnActiveBand` reads/writes directly on the instance (not through
    // `onFieldChosen`, which the sidebar `+` no longer calls — see `placeOnActiveBand`'s own comment for why).
    // `setAddFieldOpen` is a no-op here: unrelated to this method, but the pill-restore retry loop
    // (`applyAddFieldStateToCanvas`) can still call it on whatever `reportCanvas()` returns well after
    // this test's own assertions run, so the fake must answer to it without throwing.
    const fakeCanvas = () => ({
      activeSectionOid: () => null as number | null,
      selectedOid: { set: jasmine.createSpy('set') },
      setAddFieldOpen: () => undefined,
    });
    const collectionField = {
      SQLSchema: 'CSQL',
      SQLTable: 'Patient',
      SQLField: 'AK_END_DATE_COL',
      DisplayName: 'AK_END_DATE_COL',
    };
    const sourceWithCollectionField = { ...patientDs, Fields: [collectionField] };

    describe('onAddFormulaToCanvas', () => {
      it('is a no-op in inquiry mode', () => {
        const canvas = fakeCanvas();
        (component as unknown as Record<string, unknown>)['reportCanvas'] = () => canvas;
        component['isInquiryMode'] = true;
        const before = component['theData'];
        component.onAddFormulaToCanvas({ OID: 4, DisplayName: 'Age' });
        expect(component['theData']).toBe(before);
        expect(canvas.selectedOid.set).not.toHaveBeenCalled();
      });

      it('places the formula on the canvas\'s Details band, same as "+ Add field"\'s own formula picker', () => {
        const canvas = fakeCanvas();
        (component as unknown as Record<string, unknown>)['reportCanvas'] = () => canvas;
        const age = { OID: 4, DisplayName: 'Age', ResultDataType: 'Numeric' } as never;
        component.onAddFormulaToCanvas(age);
        const data = (component['theData'].ReportItems ?? []).find((i) => i.FormulaOID === 4);
        expect(data).toBeTruthy();
        expect(data?.DisplayName).toBe('Age');
        expect(canvas.selectedOid.set).toHaveBeenCalledWith(data?.OID);
      });

      it('does nothing without a mounted canvas', () => {
        (component as unknown as Record<string, unknown>)['reportCanvas'] = () => undefined;
        const before = component['theData'];
        expect(() => component.onAddFormulaToCanvas({ OID: 4 })).not.toThrow();
        expect(component['theData']).toBe(before);
      });

      // Bug repro: Formula -> Collection -> Formula through the sidebar's `+`, threaded the way the real app
      // does (each call mutates `theData` directly, as `placeOnActiveBand` now does). Every earlier column
      // must keep pointing at its OWN data item -- none may end up sharing the latest item's data.
      it('keeps every earlier column pointing at its own data after formula / collection / formula adds in sequence', () => {
        const canvas = fakeCanvas();
        (component as unknown as Record<string, unknown>)['reportCanvas'] = () => canvas;
        component.sourceTrees.set(new Map([['CSQL.Patient', sourceWithCollectionField]]));

        component.onAddFormulaToCanvas({ OID: 4, DisplayName: 'Age', ResultDataType: 'Numeric' } as never);
        component.onAddCollectionToCanvas({ CollectionName: 'ak_end_date_col' });
        component.onAddFormulaToCanvas({ OID: 5, DisplayName: 'BMI', ResultDataType: 'Numeric' } as never);

        const items = component['theData'].ReportItems ?? [];
        const labelsByText = new Map(
          items.filter((i) => i.Type === ReportItemType.Label).map((label) => [label.DisplayName, label.AssociatedReportItemOID])
        );
        const dataByOid = new Map(items.map((i) => [i.OID, i]));
        expect(dataByOid.get(labelsByText.get('Age'))?.DisplayName).toBe('Age');
        expect(dataByOid.get(labelsByText.get('AK_END_DATE_COL'))?.DisplayName).toBe('AK_END_DATE_COL');
        expect(dataByOid.get(labelsByText.get('BMI'))?.DisplayName).toBe('BMI');
        // No two labels may point at the same data item.
        const associations = [...labelsByText.values()].filter((oid) => !!oid);
        expect(new Set(associations).size).toBe(associations.length);
      });
    });

    describe('onAddCollectionToCanvas', () => {
      it('is a no-op in inquiry mode', () => {
        const canvas = fakeCanvas();
        (component as unknown as Record<string, unknown>)['reportCanvas'] = () => canvas;
        component['isInquiryMode'] = true;
        const before = component['theData'];
        component.onAddCollectionToCanvas({ CollectionName: 'AK_END_DATE_COL' });
        expect(component['theData']).toBe(before);
        expect(canvas.selectedOid.set).not.toHaveBeenCalled();
      });

      it('resolves the matching field in the loaded source tree and places it as a visible column', () => {
        const canvas = fakeCanvas();
        (component as unknown as Record<string, unknown>)['reportCanvas'] = () => canvas;
        component.sourceTrees.set(new Map([['CSQL.Patient', sourceWithCollectionField]]));
        component.onAddCollectionToCanvas({ CollectionName: 'ak_end_date_col' });
        // Tabular labels carry the field's own display name too, so match the DATA half of the pair by Type.
        const data = (component['theData'].ReportItems ?? []).find(
          (i) => i.DisplayName === 'AK_END_DATE_COL' && i.Type === ReportItemType.SqlDataField
        );
        expect(data).toBeTruthy();
        expect(data?.SourceData).toEqual(['CSQL.Patient.AK_END_DATE_COL']);
        expect(data?.HasCollection).toBeTrue();
        const label = (component['theData'].ReportItems ?? []).find((i) => i.AssociatedReportItemOID === data?.OID);
        expect(label).toBeTruthy(); // the column actually has a label heading it on the layout
        expect(canvas.selectedOid.set).toHaveBeenCalledWith(data?.OID);
      });

      it('toasts when the collection has no matching field in the current source tree', () => {
        const canvas = fakeCanvas();
        (component as unknown as Record<string, unknown>)['reportCanvas'] = () => canvas;
        component.sourceTrees.set(new Map());
        const before = component['theData'];
        component.onAddCollectionToCanvas({ CollectionName: 'MISSING_COL' });
        expect(component['theData']).toBe(before);
        expect(canvas.selectedOid.set).not.toHaveBeenCalled();
        expect(toast.ErrorToast).toHaveBeenCalledWith(
          'Unable to add collection',
          "MISSING_COL was not found in this report's data sources."
        );
      });
    });

    describe('onDeleteFormula', () => {
      it('is a no-op without an OID', () => {
        component.onDeleteFormula({});
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('does nothing on Cancel', () => {
        const ref = answer('Cancel');
        component.onDeleteFormula({ OID: 4, DisplayName: 'Age' });
        ref.onHidden.next();
        expect(reportingService.deleteFormula).not.toHaveBeenCalled();
      });

      it('deletes on OK and removes the row without reloading', () => {
        const load = spyOn(component, 'loadFormulaLibrary');
        component.libraryFormulas.set([{ OID: 4, DisplayName: 'Age' }, { OID: 5, DisplayName: 'Sex' }]);
        const ref = answer('OK');
        component.onDeleteFormula({ OID: 4, DisplayName: 'Age' });
        ref.onHidden.next();
        expect(reportingService.deleteFormula).toHaveBeenCalledWith(4);
        expect(component.libraryFormulas().map((f) => f.OID)).toEqual([5]);
        expect(load).not.toHaveBeenCalled();
      });

      it('reports a refused delete', () => {
        reportingService.deleteFormula.and.returnValue(of(false));
        const ok = modalRef({ value: 'OK' });
        modalService.show.and.returnValues(ok as never, modalRef() as never);
        component.onDeleteFormula({ OID: 4, DisplayName: 'Age' });
        ok.onHidden.next();
        expect(modalService.show).toHaveBeenCalledTimes(2);
      });

      it('reports a failed delete', () => {
        reportingService.deleteFormula.and.returnValue(throwError(() => new Error('boom')));
        const ok = modalRef({ value: 'OK' });
        modalService.show.and.returnValues(ok as never, modalRef() as never);
        component.onDeleteFormula({ OID: 4, DisplayName: 'Age' });
        ok.onHidden.next();
        expect(modalService.show).toHaveBeenCalledTimes(2);
      });
    });

    describe('column collections', () => {
      it('onDeleteCollection is a no-op without an OID', () => {
        component.onDeleteCollection({});
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('onDeleteCollection deletes on OK and removes the row without reloading', () => {
        const load = spyOn(component, 'loadFormulaLibrary');
        component.libraryCollections.set([{ CollectionOID: 2, CollectionName: 'C_COL' }, { CollectionOID: 3, CollectionName: 'D_COL' }]);
        const ref = answer('OK');
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ref.onHidden.next();
        expect(reportingService.deleteColumnCollection).toHaveBeenCalledWith(2);
        expect(component.libraryCollections().map((c) => c.CollectionOID)).toEqual([3]);
        expect(load).not.toHaveBeenCalled();
      });

      it('onDeleteCollection does nothing on Cancel', () => {
        const ref = answer('Cancel');
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ref.onHidden.next();
        expect(reportingService.deleteColumnCollection).not.toHaveBeenCalled();
      });

      it('onDeleteCollection reports a refused delete', () => {
        reportingService.deleteColumnCollection.and.returnValue(of(false));
        const ok = modalRef({ value: 'OK' });
        modalService.show.and.returnValues(ok as never, modalRef() as never);
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ok.onHidden.next();
        expect(modalService.show).toHaveBeenCalledTimes(2);
      });

      it('onDeleteCollection reports a failed delete', () => {
        reportingService.deleteColumnCollection.and.returnValue(throwError(() => new Error('boom')));
        const ref = answer('OK');
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ref.onHidden.next();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to delete the collection', '');
      });

      it('onCreateCollection opens the collection dialog and reloads on save', () => {
        const load = spyOn(component, 'loadFormulaLibrary');
        const saved = emitting<number>('saved');
        component.onCreateCollection();
        expect(lastModal()).toBe(CollectionModalComponent);
        saved.next(1);
        expect(load).toHaveBeenCalled();
        expect(toast.successToast).toHaveBeenCalledWith('Save Success!', 'Collection Saved Successfully');
      });

      it('onCreateCollection is a no-op in inquiry mode', () => {
        component['isInquiryMode'] = true;
        component.onCreateCollection();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('onEditCollection loads with the lock and opens the dialog', () => {
        component.onEditCollection({ CollectionOID: 2 });
        expect(reportingService.getColumnCollectionForEdit).toHaveBeenCalledWith(2);
        expect(lastModal()).toBe(CollectionModalComponent);
      });

      it('onEditCollection is a no-op without an OID', () => {
        component.onEditCollection({});
        expect(reportingService.getColumnCollectionForEdit).not.toHaveBeenCalled();
      });

      it('onEditCollection reports a failed load', () => {
        reportingService.getColumnCollectionForEdit.and.returnValue(throwError(() => new Error('boom')));
        component.onEditCollection({ CollectionOID: 2 });
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to open the collection', '');
      });
    });
  });

  describe('links, lookup, canvas, order by, layout', () => {
    beforeEach(() => confirmReport());

    it('openLinks is a no-op with fewer than two sources', () => {
      addSource(patientDs);
      component.openLinks();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('applies the links dialog result', () => {
      addSource(patientDs);
      addSource(encounterDs);
      const applied = emitting('applied');
      component.openLinks();
      expect(lastModal()).toBe(DataSourceLinksModalComponent);
      applied.next({ links: [{ SQLTableFrom: 'Patient', SQLTableTo: 'Encounter' }], preserveManualLinking: true });
      expect(component.linkCount()).toBe(1);
      expect(component['theData'].PreserveManualLinking).toBeTrue();
    });

    it('adds the source chosen in the lookup dialog', () => {
      const added = emitting('added');
      component.openDataSourceLookup();
      expect(lastModal()).toBe(DataSourceLookupModalComponent);
      added.next({ dataSource: patientDs, includeModules: true, includeDictionaries: true });
      expect(component.sources().length).toBe(1);
    });

    it('onCanvasChanged is ignored in inquiry mode', () => {
      component['isInquiryMode'] = true;
      component.onCanvasChanged({ report: { ...component['theData'], Name: 'CHANGED' } });
      expect(component['theData'].Name).toBe('MY_REPORT');
    });

    it('onCanvasChanged takes the new definition and lists the field\'s source path', () => {
      component.onCanvasChanged({ report: { ...component['theData'] }, sourcePath: [patientDs] });
      expect(component.sources().map((s) => s.SQLTableName)).toEqual(['Patient']);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('applies the order-by dialog result', () => {
      const applied = emitting('applied');
      component.openOrderBy();
      expect(lastModal()).toBe(OrderByModalComponent);
      applied.next({ ...component['theData'], ReportItems: [] });
      expect(component['theData'].ReportItems).toEqual([]);
    });

    it('applies layout settings, pushing fonts onto existing items only where asked', () => {
      component['theData'] = {
        ...component['theData'],
        ReportItems: [
          { OID: 1, Type: ReportItemType.Section, SectionName: 'Details' },
          { OID: 2, Type: ReportItemType.Label, Font: 'Courier New' },
          { OID: 3, Type: ReportItemType.SqlDataField, Font: 'Courier New' },
        ],
      };
      const applied = emitting('applied');
      component.openLayoutSettings();
      expect(lastModal()).toBe(LayoutSettingsModalComponent);
      applied.next({
        report: { MarginLeft: 1 },
        data: { applyToExisting: false, family: 'Verdana', size: 9, style: 0, color: 0 },
        label: { applyToExisting: true, family: 'Arial', size: 12, style: 1, color: -1 },
      });
      const items = component['theData'].ReportItems;
      expect(items.find((i) => i.OID === 2).Font).toBe('Arial');
      expect(items.find((i) => i.OID === 3).Font).toBe('Courier New');
      expect(component['theData'].MarginLeft).toBe(1);
    });

    it('recalculates tabular item X positions via adjustTabularDetails when horizontal padding changes', () => {
      component['theData'] = {
        ...component['theData'],
        MarginLeft: 0.25,
        HorizontalFieldPadding: 1,
        ReportStyle: 0,
        ReportItems: [
          { OID: 10, Type: ReportItemType.Section, SectionName: 'Details', ContainerReportItemOID: 0 },
          { OID: 11, Type: ReportItemType.Label, ContainerReportItemOID: 10, AssociatedReportItemOID: 12, X: 999, Y: 0, Width: 1, FontSize: 10 },
          { OID: 12, Type: ReportItemType.SqlDataField, ContainerReportItemOID: 10, X: 999, Y: 0.3, Width: 1, FontSize: 10 },
        ],
      };
      const applied = emitting('applied');
      component.openLayoutSettings();
      applied.next({
        report: { HorizontalFieldPadding: 8 },
        data: { applyToExisting: false, family: 'Arial', size: 9, style: 0, color: 0 },
        label: { applyToExisting: false, family: 'Arial', size: 12, style: 1, color: -1 },
      });
      // adjustTabularDetails resets the first label's X to MarginLeft (0.25)
      const label = component['theData'].ReportItems.find((i) => i.OID === 11);
      expect(label.X).not.toBe(999);
      expect(label.X).toBeCloseTo(0.25, 5);
      // HorizontalFieldPadding was persisted
      expect(component['theData'].HorizontalFieldPadding).toBe(8);
    });
  });

  describe('record selection (dialog paths)', () => {
    beforeEach(() => confirmReport());

    it('adds a criterion from the indicator dialog', () => {
      const saved = emitting('saved');
      component.openIndicator();
      expect(lastModal()).toBe(IndicatorCriterionModalComponent);
      saved.next({ OID: -1, ParameterType: ParameterType.Indicator, DisplayName: 'Ind. - Falls', ContainerParameterOID: 0 });
      expect(component.parameters().length).toBe(1);
    });

    it('replaces an edited criterion and lists its new source', () => {
      component['setParameters']([dataCriterion(1)]);
      const saved = emitting('saved');
      component.openCriterion(component.parameters()[0]);
      saved.next({ parameter: { ...dataCriterion(1), DisplayName: 'Changed' }, sourcePath: [encounterDs] });
      expect(component.parameters().length).toBe(1);
      expect(component.parameters()[0].DisplayName).toBe('Changed');
      expect(component.sources().map((s) => s.SQLTableName)).toContain('Encounter');
    });

    it('blocks removing a source a criterion still uses', () => {
      addSource(patientDs);
      addSource(encounterDs);
      component['setParameters']([dataCriterion(1, 'CSQL.Patient.DOB')]);
      component.onRemoveDataSource(0);
      expect(lastModal()).toBe(MessageComponent);
      expect(component.sources().length).toBe(2);
    });

    it('removing the last source after criteria edits closes the report on OK', () => {
      const cancel = spyOn(component, 'cancelForm');
      addSource(patientDs);
      component['criteriaEdited'] = true;
      const ref = answer('OK');
      component.onRemoveDataSource(0);
      ref.onHidden.next();
      expect(cancel).toHaveBeenCalled();
    });

    it('nextTempOid hands out unique, decreasing negative ids', () => {
      const first = component.nextTempOid();
      const second = component.nextTempOid();
      expect(first).toBeLessThan(0);
      expect(second).toBe(first - 1);
    });
  });

  describe('compile / export (Phase 12)', () => {
    let windowOpen: jasmine.Spy;
    let setItem: jasmine.Spy;

    const withCriteria = (): void => component['setParameters']([dataCriterion(1)]);
    const withDetailField = (): void => {
      component['theData'] = {
        ...component['theData'],
        ReportItems: [
          { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
          { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
        ],
      };
    };
    const openedUrl = (): string => windowOpen.calls.mostRecent().args[0] as string;
    const storedRequest = (): { OutputDevice: string; Delimiter?: string } =>
      JSON.parse(setItem.calls.mostRecent().args[1] as string);

    beforeEach(() => {
      confirmReport();
      addSource(patientDs);
      withDetailField();
      windowOpen = spyOn(window, 'open');
      setItem = spyOn(localStorage, 'setItem');
    });

    it('requestCompile is a no-op before the name is confirmed', () => {
      component.confirmed.set(false);
      component.requestCompile('gen');
      expect(windowOpen).not.toHaveBeenCalled();
    });

    it('requestCompile("gen") shows a modal and blocks compile when the canvas has no data fields', () => {
      component['theData'] = { ...component['theData'], ReportItems: [] };
      withCriteria();
      component.requestCompile('gen');
      expect(lastModal()).toBe(MessageComponent);
      expect(windowOpen).not.toHaveBeenCalled();
    });

    it('requestCompile("excel") is not blocked by the no-fields guard (only Report path is in scope)', () => {
      component['theData'] = { ...component['theData'], ReportItems: [] };
      withCriteria();
      component.requestCompile('excel');
      expect(windowOpen).toHaveBeenCalled();
    });

    it('requestPreview shows a modal and blocks compile when the canvas has no data fields', () => {
      component['theData'] = { ...component['theData'], ReportItems: [] };
      withCriteria();
      component.requestPreview();
      expect(lastModal()).toBe(MessageComponent);
      expect(windowOpen).not.toHaveBeenCalled();
    });

    it('opens the compile viewer for a report with criteria', () => {
      withCriteria();
      component.requestCompile('gen');
      expect(openedUrl()).toContain('kind=definition');
      expect(openedUrl()).toContain('output=gen');
      expect(storedRequest().OutputDevice).toBe('Standard Window');
    });

    it('warns when there are no criteria and compiles on "Compile anyway"', () => {
      const ref = answer('Compile');
      component.requestCompile('excel');
      expect(lastModal()).toBe(MessageComponent);
      ref.onHidden.next();
      expect(openedUrl()).toContain('output=excel');
    });

    it('opens Record selection instead when the user picks it from the warning', () => {
      const ref = answer('Criteria');
      component.requestCompile('gen');
      ref.onHidden.next();
      expect(component.activePanel()).toBe('recordSelection');
      expect(windowOpen).not.toHaveBeenCalled();
    });

    it('configures the "Record selection" button with MessageAction.save so its value is delivered to the callback (AB#1744250 regression)', () => {
      answer();
      component.requestCompile('gen');
      const opts = modalService.show.calls.mostRecent().args[1] as { initialState: { responseButtons: { text: string; action: string }[] } };
      const btn = opts.initialState.responseButtons.find((b) => b.text === 'Record selection');
      expect(btn?.action).toBe(MessageAction.save);
    });

    it('does nothing when the warning is cancelled', () => {
      const ref = answer('Cancel');
      component.requestCompile('gen');
      ref.onHidden.next();
      expect(windowOpen).not.toHaveBeenCalled();
    });

    it('asks for a delimiter before a file export', () => {
      withCriteria();
      const confirmed = emitting<string>('confirmed');
      component.requestCompile('text');
      expect(lastModal()).toBe(ExportFileModalComponent);
      confirmed.next(';');
      expect(openedUrl()).toContain('output=text');
      expect(storedRequest().Delimiter).toBe(';');
    });

    it('requestPreview stores the entry count on the definition and compiles with it', () => {
      withCriteria();
      const confirmed = emitting<number>('confirmed');
      component.requestPreview();
      expect(lastModal()).toBe(PreviewCountModalComponent);
      confirmed.next(25);
      expect(component['theData'].PreviewSampleSize).toBe(25);
      expect(windowOpen).toHaveBeenCalled();
    });

    it('requestPreview is a no-op before the name is confirmed', () => {
      component.confirmed.set(false);
      component.requestPreview();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('routes the Export ▾ keys', () => {
      const autoView = spyOn(component, 'runAutoView');
      const compile = spyOn(component, 'requestCompile');
      component.onExportSelected(new CustomEvent('x', { detail: 'autoView' }));
      component.onExportSelected(new CustomEvent('x', { detail: 'file' }));
      component.onExportSelected(new CustomEvent('x', { detail: 'excel' }));
      expect(autoView).toHaveBeenCalled();
      expect(compile.calls.allArgs()).toEqual([['text'], ['excel']]);
    });

    it('routes the Compile ▾ keys', () => {
      const preview = spyOn(component, 'requestPreview');
      const definition = spyOn(component, 'showDefinitionOutput');
      const compile = spyOn(component, 'requestCompile');
      component.onCompileSelected(new CustomEvent('x', { detail: 'preview' }));
      component.onCompileSelected(new CustomEvent('x', { detail: 'basic' }));
      component.onCompileSelected(new CustomEvent('x', { detail: 'extended' }));
      component.onCompileSelected(new CustomEvent('x', { detail: 'report' }));
      expect(preview).toHaveBeenCalled();
      expect(definition.calls.allArgs()).toEqual([[0], [1]]);
      expect(compile).toHaveBeenCalledWith('gen');
    });

    it('disables Auto view for an unsaved report and memoises the menu', () => {
      expect(component.autoViewReason()).toBe('Save the report first');
      const menu = component.exportMenu();
      expect(menu.find((m) => m.key === 'autoView').disabled).toBeTrue();
      expect(component.exportMenu()).toBe(menu);
    });

    describe('showDefinitionOutput', () => {
      it('downloads the definition file', () => {
        const objectUrl = spyOn(URL, 'createObjectURL').and.returnValue('blob:x');
        spyOn(HTMLAnchorElement.prototype, 'dispatchEvent').and.returnValue(true);
        component.showDefinitionOutput(0);
        expect(reportingService.getDefinitionOutput).toHaveBeenCalledWith(jasmine.any(Object), 0, false);
        expect(objectUrl).toHaveBeenCalledWith(jasmine.any(Blob));
      });

      it('shows the server message when there is no content', () => {
        reportingService.getDefinitionOutput.and.returnValue(of({ Message: 'No Data' } as never));
        component.showDefinitionOutput(1);
        expect(lastModal()).toBe(MessageComponent);
      });

      it('reports a failure', () => {
        reportingService.getDefinitionOutput.and.returnValue(throwError(() => new Error('boom')));
        component.showDefinitionOutput(0);
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to produce the definition', '');
      });

      it('is a no-op before the name is confirmed', () => {
        component.confirmed.set(false);
        component.showDefinitionOutput(0);
        expect(reportingService.getDefinitionOutput).not.toHaveBeenCalled();
      });
    });

    describe('runAutoView', () => {
      const asSaved = (overrides: Record<string, unknown> = {}): void => {
        component['theData'] = { ...component['theData'], OID: 5, ...overrides };
        component['theForm'].markAsPristine();
      };

      it('explains why Auto view is unavailable instead of building', () => {
        component.runAutoView();
        expect(lastModal()).toBe(MessageComponent);
        expect(reportingService.buildAutoView).not.toHaveBeenCalled();
      });

      it('builds the view for a saved report and reads back the new view name', () => {
        asSaved();
        reportingService.getReportDefinition.and.returnValue(of({ AssociatedViewName: 'MY_REPORT_VIEW' } as never));
        component.runAutoView();
        expect(reportingService.buildAutoView).toHaveBeenCalledWith(5);
        expect(component['theData'].AssociatedViewName).toBe('MY_REPORT_VIEW');
      });

      it('asks before rebuilding an existing view, and builds on Update', () => {
        asSaved({ AssociatedViewName: 'OLD_VIEW' });
        const ref = answer('Update');
        component.runAutoView();
        expect(reportingService.buildAutoView).not.toHaveBeenCalled();
        ref.onHidden.next();
        expect(reportingService.buildAutoView).toHaveBeenCalledWith(5);
      });

      it('does not rebuild an existing view on Cancel', () => {
        asSaved({ AssociatedViewName: 'OLD_VIEW' });
        const ref = answer('Cancel');
        component.runAutoView();
        ref.onHidden.next();
        expect(reportingService.buildAutoView).not.toHaveBeenCalled();
      });

      it('reports a build failure', () => {
        asSaved();
        reportingService.buildAutoView.and.returnValue(throwError(() => new Error('boom')));
        component.runAutoView();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to build the auto view', '');
      });
    });
  });

  describe('save before the name is confirmed', () => {
    it('saveForm reports the missing name and does not save', () => {
      component.saveForm();
      expect(component.nameFieldError()).toBe('Enter a valid report name.');
      expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Report Definition', 'Confirm the report name first.', 'error');
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('saveForm asks for confirmation when a name is typed but not confirmed', () => {
      component['theForm'].controls.Name.setValue('Typed');
      component.saveForm();
      expect(component.nameFieldError()).toBe('Confirm the report name before saving.');
    });

    it('saveAs does not open the name prompt', () => {
      component.saveAs();
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  describe('save / save & close / save as / rename', () => {
    let afterSave: jasmine.Spy;
    let reload: jasmine.Spy;

    beforeEach(() => {
      confirmReport();
      // The no-fields save guard would otherwise refuse every save in this block before it reaches the
      // branch under test.
      component['theData'] = {
        ...component['theData'],
        ReportItems: [
          { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
          { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
        ],
      };
      afterSave = spyOn(component, 'afterSuccessfulSave');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      reload = spyOn<any>(component, 'loadDefinition');
      spyOrReset(component['location'], 'replaceState').and.stub();
    });

    it('saves, keeps the editor open and re-takes the lock', () => {
      component.saveForm(false);
      expect(editorService.save).toHaveBeenCalledWith(jasmine.objectContaining({ Name: 'MY_REPORT' }), false);
      expect(component['theData'].OID).toBe(77);
      expect(component.saving()).toBeFalse();
      expect(component['theForm'].pristine).toBeTrue();
      expect(afterSave).toHaveBeenCalledWith(true, true, false, null, {
        header: 'Save Success!',
        secondary: 'Report Definition Saved Successfully',
      });
      expect(reload).toHaveBeenCalledWith('MY_REPORT', true);
      // Flags the report-document-definition list pill to refetch so this save is reflected there.
      expect(reportingService.reportDocumentListDirty()).toBeTrue();
    });

    it('does not flag the list for a plain in-place save of an already-existing report', () => {
      component.saveForm(false); // First save: brand new, OID 0 -> 77. Flags the list (asserted above).
      reportingService.reportDocumentListDirty.set(false); // The list already consumed that one.
      component.saveForm(false); // Second save: same name, already-saved OID -> no rename, no new row.
      expect(reportingService.reportDocumentListDirty()).toBeFalse();
    });

    it('Save & close does not reload', () => {
      component.saveForm(true);
      expect(afterSave).toHaveBeenCalledWith(true, false, false, null, {
        header: 'Save Success!',
        secondary: 'Report Definition Saved Successfully',
      });
      expect(reload).not.toHaveBeenCalled();
    });

    it('is a no-op in inquiry mode', () => {
      component['isInquiryMode'] = true;
      component.saveForm();
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('routes an invalid form to processInvalidSave', () => {
      const invalid = spyOn(component, 'processInvalidSave');
      component['theForm'].controls.Name.setValue('');
      component.saveForm();
      expect(invalid).toHaveBeenCalled();
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('shows the setter\'s message when the save is refused', () => {
      editorService.save.and.returnValue(of({ Saved: false, Message: 'Bad definition.' } as never));
      component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the report', 'Bad definition.');
      expect(component.saving()).toBeFalse();
    });

    it('shows the server error body when the save call fails', () => {
      editorService.save.and.returnValue(throwError(() => ({ error: 'Server says no.' })));
      component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the report', 'Server says no.');
    });

    it('re-posts with the warnings confirmed on Yes', () => {
      editorService.save.and.returnValues(
        of({ ConfirmationMessage: 'Cartesian join. Continue?' } as never),
        of({ Saved: true, OID: 77 } as never)
      );
      const ref = answer('Yes');
      component.saveForm();
      ref.onHidden.next();
      expect(editorService.save).toHaveBeenCalledTimes(2);
      expect(editorService.save.calls.argsFor(1)[1]).toBeTrue();
    });

    it('stops on No to the save warning', () => {
      editorService.save.and.returnValue(of({ ConfirmationMessage: 'Continue?' } as never));
      const ref = answer('No');
      component.saveForm();
      ref.onHidden.next();
      expect(editorService.save).toHaveBeenCalledTimes(1);
      expect(component.saving()).toBeFalse();
    });

    it('onFooterSave ignores a split-menu click and forwards Save & close', () => {
      const save = spyOn(component, 'saveForm');
      component.onFooterSave(null);
      expect(save).not.toHaveBeenCalled();
      component.onFooterSave(true);
      expect(save).toHaveBeenCalledWith(true);
    });

    it('onCancel runs the shared close path', () => {
      const cancel = spyOn(component, 'cancelForm');
      component.onCancel();
      expect(cancel).toHaveBeenCalled();
    });

    describe('staged rename (RTKR)', () => {
      beforeEach(() => {
        component['theData'] = { ...component['theData'], OID: 5 };
        component['renameFrom'] = 'OLD_NAME';
      });

      it('validates, saves under the old name, renames, then reopens under the new name', () => {
        editorService.rename.and.returnValues(of({ Validated: true } as never), of({ Renamed: true } as never));
        component.saveForm();
        expect(editorService.rename.calls.argsFor(0)).toEqual([5, 'OLD_NAME', 'MY_REPORT', false, true]);
        expect(editorService.save).toHaveBeenCalledWith(jasmine.objectContaining({ Name: 'OLD_NAME' }), false);
        expect(editorService.rename.calls.argsFor(1)[4]).toBeFalse();
        expect(component['renameFrom']).toBe('');
        expect(reload).toHaveBeenCalledWith('MY_REPORT', true);
      });

      it('stops before saving when the rename does not validate', () => {
        editorService.rename.and.returnValue(of({ Validated: false, Message: 'Name taken.' } as never));
        component.saveForm();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to rename the report', 'Name taken.');
        expect(editorService.save).not.toHaveBeenCalled();
      });

      it('reports a failed rename validation call', () => {
        editorService.rename.and.returnValue(throwError(() => new Error('boom')));
        component.saveForm();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to rename the report', 'OLD_NAME has NOT been changed to MY_REPORT.');
        expect(component.saving()).toBeFalse();
      });

      it('asks the view-drop question and re-validates with it confirmed on Yes', () => {
        editorService.rename.and.returnValues(
          of({ ConfirmationMessage: 'The view will be dropped.' } as never),
          of({ Validated: true } as never),
          of({ Renamed: true } as never)
        );
        const ref = answer('Yes');
        component.saveForm();
        ref.onHidden.next();
        expect(editorService.rename.calls.argsFor(1)[3]).toBeTrue();
      });

      it('keeps the old name when the post-save rename is refused', () => {
        editorService.rename.and.returnValues(
          of({ Validated: true } as never),
          of({ Renamed: false, Message: 'Rename refused.' } as never)
        );
        component.saveForm();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to rename the report', 'Rename refused.');
        expect(reload).toHaveBeenCalledWith('OLD_NAME', true);
      });

      it('keeps the old name when the post-save rename call fails', () => {
        editorService.rename.and.returnValues(of({ Validated: true } as never), throwError(() => new Error('boom')));
        component.saveForm();
        expect(reload).toHaveBeenCalledWith('OLD_NAME', true);
      });

      it('reports a view that could not be dropped after a successful rename', () => {
        editorService.rename.and.returnValues(
          of({ Validated: true } as never),
          of({ Renamed: true, Message: 'View kept.' } as never)
        );
        component.saveForm();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Associated view not deleted', 'View kept.');
        expect(reload).toHaveBeenCalledWith('MY_REPORT', true);
      });
    });

    describe('saveAs', () => {
      it('saves a copy under the new name with OID 0', () => {
        const named = emitting<string>('named');
        component.saveAs();
        expect(lastModal()).toBe(SaveAsModalComponent);
        named.next('COPY');
        expect(editorService.save).toHaveBeenCalledWith(jasmine.objectContaining({ Name: 'COPY', OID: 0 }), false);
        expect(component['theForm'].controls.Name.value).toBe('COPY');
      });

      it('warns that Title is not carried over, then saves and clears it', () => {
        component['theForm'].controls.FriendlyName.setValue('Title');
        const named = new Subject<string>();
        const warning = modalRef();
        modalService.show.and.returnValues(modalRef({ named }) as never, warning as never);
        component.saveAs();
        named.next('COPY');
        expect(editorService.save).not.toHaveBeenCalled();
        warning.onHidden.next();
        expect(editorService.save).toHaveBeenCalledWith(jasmine.objectContaining({ Name: 'COPY', FriendlyName: '' }), false);
        expect(component['theForm'].controls.FriendlyName.value).toBe('');
      });
    });
  });

  // ---------------------------------------------------------------------------------------------------------------
  // Branch coverage: ngOnInit entry paths, guards and fallbacks
  // ---------------------------------------------------------------------------------------------------------------

  /** A fresh component for another launch path; the route stub reads the same `mockParamMap` object. */
  const recreate = (
    params: Record<string, string>,
    options: { stored?: unknown; secure$?: unknown } = {}
  ): void => {
    // Defaults to a draft marker (as if already redirected) so callers that don't care about the route name
    // don't trip the "fresh New Report" redirect branch; pass an explicit `name` to override.
    const resolvedParams = { name: 'draft-test-fixture', ...params };
    mockParamMap.get = (key: string) => resolvedParams[key] ?? null;
    fixture = TestBed.createComponent(ReportDefinitionEditorComponent);
    component = fixture.componentInstance;
    spyOn(component, 'getOrInitializePill').and.returnValue(!!options.stored);
    spyOn(component, 'getStoredData').and.returnValue((options.stored ?? null) as never);
    spyOrReset(component['coreService'], 'getSecureComment').and.returnValue(
      (options.secure$ ?? of({ Secured: false })) as never
    );
    fixture.detectChanges();
  };

  describe('ngOnInit launch paths', () => {
    it('opens a named definition from the route', () => {
      editorService.load.calls.reset();
      recreate({ FunctionCode: 'RPTRK', name: 'ABC' });
      expect(editorService.load).toHaveBeenCalledWith('ABC', false);
    });

    it('fails the secure-comment fetch closed (renders as secured)', () => {
      recreate({}, { secure$: throwError(() => new Error('boom')) });
      expect(component['secureComments']).toBeTrue();
    });

    it('reads the secured flag on a fresh open', () => {
      recreate({}, { secure$: of({ Secured: true }) });
      expect(component['secureComments']).toBeTrue();
    });

    it('restores a read-only pill without re-fetching or re-locking', () => {
      editorService.load.calls.reset();
      recreate(
        { name: 'R' },
        {
          stored: {
            report: { Name: 'R', ReportStyle: 0, DataSources: [patientDs] },
            confirmed: true,
            formValues: { Name: 'R', FriendlyName: 'T', Tracer: '', Comments: '' },
            inquiry: true,
            includeModules: false,
            includeDictionaries: true,
            criteriaEdited: true,
            renameFrom: 'OLD',
            accessLogID: 12,
            isDirty: true,
            submittedInvalid: true,
            secureComments: true,
            secureOverride: true,
          },
        }
      );
      expect(editorService.load).not.toHaveBeenCalled();
      expect(component['coreService'].getSecureComment).not.toHaveBeenCalled();
      expect(component.confirmed()).toBeTrue();
      expect(component.readOnly()).toBeTrue();
      expect(component['theForm'].disabled).toBeTrue();
      expect(component['renameFrom']).toBe('OLD');
      expect(component['AccessLogID']).toBe(12);
      expect(component['includeModules']).toBeFalse();
      expect(component.titleChip()).toBe('T');
    });

    it('restores a minimal pill with every optional field defaulted', () => {
      recreate({}, { stored: { report: { Name: 'R' }, confirmed: false } });
      expect(component.confirmed()).toBeFalse();
      expect(component.readOnly()).toBeFalse();
      expect(component['includeModules']).toBeTrue();
      expect(component['includeDictionaries']).toBeFalse();
      expect(component['renameFrom']).toBe('');
      expect(component.nameValue()).toBe('');
    });

    it('closes through the shared cancel path when its own pill is closed, and ignores other pills', () => {
      const cancel = spyOn(component, 'cancelForm');
      const pillClose = component['openItemsService'].pillCloseEvent;
      pillClose.next({ id: component['footerItemIndex'] + 1, closeDirtyForm: false } as never);
      expect(cancel).not.toHaveBeenCalled();
      pillClose.next({ id: component['footerItemIndex'], closeDirtyForm: true } as never);
      expect(cancel).toHaveBeenCalledWith(component['theForm'], component['theData'], component['accessLog'], true);
    });

    it('yields the rail when the Favorites star asks', () => {
      component.togglePanel('dataSources');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sidebar = component['sidebarCommentService'] as any;
      if (typeof sidebar.requestCloseScheduleSidebar === 'function') {
        sidebar.requestCloseScheduleSidebar();
      } else {
        sidebar.scheduleCloseRequest$.next();
      }
      expect(component.activePanel()).toBeNull();
    });

    it('ngOnDestroy releases the rail before the base teardown', () => {
      const release = spyOrReset(component['sidebarCommentService'], 'setScheduleSidebarStatus');
      const baseDestroy = spyOn(Object.getPrototypeOf(ReportDefinitionEditorComponent.prototype), 'ngOnDestroy');
      component.ngOnDestroy();
      expect(release).toHaveBeenCalledWith(false);
      expect(baseDestroy).toHaveBeenCalled();
    });

    // AB#1788120: popups live on the editor's own BsModalService, so logout's root hide() misses them.
    it('ngOnDestroy hides every popup on the editor modal service', () => {
      const hide = spyOrReset(modalService, 'hide');
      spyOn(Object.getPrototypeOf(ReportDefinitionEditorComponent.prototype), 'ngOnDestroy');
      component.ngOnDestroy();
      expect(hide).toHaveBeenCalledWith();
    });

    it('redirects a truly fresh New Report entry (no draft marker) to a unique draft URL instead of initializing', () => {
      const router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
      router.navigate.calls.reset();
      openItemsService.registerItem.calls.reset();
      mockParamMap.get = () => null;
      fixture = TestBed.createComponent(ReportDefinitionEditorComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();

      expect(router.navigate).toHaveBeenCalledTimes(1);
      const [commands, extras] = router.navigate.calls.mostRecent().args;
      expect(commands[0]).toBe('/reporting/report-definition-editor');
      expect(commands[1]).toBe('RPTRK');
      expect(commands[2]).toMatch(/^draft-/);
      expect(extras).toEqual({ replaceUrl: true });
      // Never reaches pill registration / secure-comment fetch for a redirect that hasn't landed yet.
      expect(openItemsService.registerItem).not.toHaveBeenCalled();
    });

    it('restores an open rail panel (dataSources) on reopen, replaying the same open path as a click', () => {
      recreate(
        { name: 'R' },
        {
          stored: {
            report: { Name: 'R', ReportStyle: 0, DataSources: [patientDs] },
            confirmed: true,
            formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
            activePanel: 'dataSources',
          },
        }
      );
      expect(component.activePanel()).toBe('dataSources');
    });

    it('restores an open Schedule panel by setting activePanel to schedule and claiming the sidebar rail', () => {
      // The restoration logic sets panel state directly (without calling openSchedule method) to avoid
      // flicker during pill switches. It takes a snapshot via scheduleDefinition and claims the rail
      // via sidebarCommentService.setScheduleSidebarStatus(true).
      recreate(
        { name: 'R' },
        {
          stored: {
            report: {
              Name: 'R',
              OID: 1, // Schedule stays disabled until the report has been saved once.
              ReportStyle: 0,
              DataSources: [patientDs],
              ReportItems: [
                { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
                { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
              ],
            },
            confirmed: true,
            formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
            activePanel: 'schedule',
          },
        }
      );
      expect(component.activePanel()).toBe('schedule');
    });

    it('leaves the rail closed on reopen when no panel was stored', () => {
      recreate({}, { stored: { report: { Name: 'R' }, confirmed: false } });
      expect(component.activePanel()).toBeNull();
    });
  });

  describe('name gate fallbacks', () => {
    it('reports a failed uniqueness check', () => {
      editorService.isNameUnique.and.returnValue(throwError(() => new Error('boom')));
      component['theForm'].controls.Name.setValue('My Report');
      component.confirmName();
      expect(component.nameFieldError()).toBe('Unable to verify the report name. Please try again.');
      expect(component.checkingName()).toBeFalse();
    });

    it('does not write a second entry log when one already exists', () => {
      const log = spyOn(component, 'accessLogAdd');
      component['AccessLogID'] = 99;
      confirmReport();
      expect(log).not.toHaveBeenCalled();
    });

    it('shows the form validation message when no gate error is set', () => {
      component['theForm'].controls.Name.markAsTouched();
      component['theForm'].controls.Name.setValue('');
      expect(component.nameFieldError()).not.toBe('');
    });
  });

  describe('loadDefinition branches', () => {
    it('re-acquiring after a save writes no second entry log and shows no toast without a message', () => {
      const log = spyOn(component, 'accessLogAdd');
      spyOrReset(component['lockingService'], 'removeLock').and.stub();
      editorService.load.and.returnValue(of({ Name: 'R', ReportStyle: 0, LockID: 5 } as never));
      component['loadDefinition']('R', true);
      expect(component.confirmed()).toBeTrue();
      expect(log).not.toHaveBeenCalled();
      expect(toast.genericToast).not.toHaveBeenCalled();
    });

    it('a load that came back without a lock is forced read-only', () => {
      spyOrReset(component['lockingService'], 'removeLock').and.stub();
      editorService.load.and.returnValue(of({ Name: 'R', ReportStyle: 1, LockID: 0 } as never));
      component['loadDefinition']('R', false);
      expect(component.readOnly()).toBeTrue();
    });

    it('a Document definition without a lock releases nothing', () => {
      const removeLock = spyOrReset(component['lockingService'], 'removeLock').and.stub();
      editorService.load.and.returnValue(of({ Name: 'DOC', ReportStyle: 3, LockID: 0 } as never));
      component['loadDefinition']('DOC', false);
      expect(removeLock).not.toHaveBeenCalled();
    });

    it('loadSourceTrees skips sources already loaded and leaves out a tree that fails', () => {
      confirmReport();
      addSource(patientDs); // the lookup result is already a loaded tree
      component['theData'] = { ...component['theData'], DataSources: [patientDs, encounterDs] };
      reportingService.getDataSourceTree.and.returnValue(of(null));
      reportingService.getDataSourceTree.calls.reset();
      component['loadSourceTrees']();
      expect(reportingService.getDataSourceTree).toHaveBeenCalledTimes(1);
      expect(reportingService.getDataSourceTree).toHaveBeenCalledWith('CSQL', 'Encounter');
      expect(component.sourceTreeList().length).toBe(1);

      reportingService.getDataSourceTree.calls.reset();
      component['theData'] = { ...component['theData'], DataSources: [patientDs] };
      component['loadSourceTrees']();
      expect(reportingService.getDataSourceTree).not.toHaveBeenCalled();
    });
  });

  describe('guards and fallbacks after confirming', () => {
    beforeEach(() => confirmReport());

    it('Report details with a blank name keeps the current name; an unsaved rename stages nothing', () => {
      let applied = emitting('applied');
      component.openReportDetails();
      applied.next({ Name: '', FriendlyName: 'T', Tracer: '', Comments: '' });
      expect(component['theData'].Name).toBe('MY_REPORT');

      applied = emitting('applied');
      component.openReportDetails();
      applied.next({ Name: 'OTHER', FriendlyName: 'T', Tracer: '', Comments: '' });
      expect(component['theData'].Name).toBe('OTHER');
      expect(component['renameFrom']).toBe('');
    });

    it('onJoinToggled and onRemoveDataSource are no-ops in inquiry mode or for a missing index', () => {
      addSource(patientDs);
      component.onRemoveDataSource(5);
      expect(component.sources().length).toBe(1);
      component['isInquiryMode'] = true;
      component.onJoinToggled(0);
      component.onRemoveDataSource(0);
      expect(component.sources()[0].JoinType).toBe('equi');
      expect(component.sources().length).toBe(1);
    });

    it('removing the last source with criteria edited does nothing on Cancel', () => {
      const cancel = spyOn(component, 'cancelForm');
      addSource(patientDs);
      component['criteriaEdited'] = true;
      const ref = answer('Cancel');
      component.onRemoveDataSource(0);
      ref.onHidden.next();
      expect(cancel).not.toHaveBeenCalled();
    });

    it('resolveFormulaSources fetches each referenced formula once, and a failed read resolves to none', () => {
      component['theData'] = {
        ...component['theData'],
        ReportItems: [{ OID: 1, Type: ReportItemType.FormulaField, FormulaOID: 8 }],
        Parameters: [{ OID: 2, ParameterType: ParameterType.Data, FormulaOID: 9 }],
      };
      reportingService.getFormula.and.callFake((oid: number) =>
        oid === 8 ? of({ OID: 8, DataSources: ['CSQL.Patient'] } as never) : throwError(() => new Error('boom'))
      );
      let map: ReadonlyMap<number, readonly string[]> = new Map();
      component.resolveFormulaSources().subscribe((m) => (map = m));
      expect(map.get(8)).toEqual(['CSQL.Patient']);
      expect(map.get(9)).toEqual([]);

      reportingService.getFormula.calls.reset();
      component.resolveFormulaSources().subscribe();
      expect(reportingService.getFormula).not.toHaveBeenCalled();
    });

    it('openCriterion offers the report\'s detail formulas, and still opens when that read fails', () => {
      addSource(patientDs);
      reportingService.getAvailableFormulas.and.returnValue(throwError(() => new Error('boom')));
      component.onAddCondition({ kind: 'field', containerOid: 0 });
      expect(reportingService.getAvailableFormulas).toHaveBeenCalledWith(['CSQL.Patient'], true);
      expect(lastModal()).toBe(CriterionModalComponent);
    });

    it('onEditCriterion defaults a missing container to the top level', () => {
      const open = spyOn(component, 'openCriterion');
      const plain = { OID: 1, ParameterType: ParameterType.Data, DisplayName: 'X' } as ReporTrackReportParameter;
      component.onEditCriterion(plain);
      expect(open).toHaveBeenCalledWith(plain, 0);
    });

    it('onCanvasChanged without a source path keeps the report\'s own sources', () => {
      component.onCanvasChanged({ report: { ...component['theData'], DataSources: [encounterDs] } });
      expect(component.sources().map((s) => s.SQLTableName)).toEqual(['Encounter']);
    });

    it('togglePanel loads nothing for a non-formula panel and closePanel is safe when nothing is open', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      component.closePanel();
      component.togglePanel('recordSelection');
      expect(load).not.toHaveBeenCalled();
      expect(component.activePanel()).toBe('recordSelection');
    });

    describe('formula library guards', () => {
      beforeEach(() => addSource(patientDs));

      it('every delete / edit / create entry point is a no-op in inquiry mode', () => {
        component['isInquiryMode'] = true;
        component.onDeleteFormula({ OID: 4 });
        component.onDeleteCollection({ CollectionOID: 2 });
        component.onEditCollection({ CollectionOID: 2 });
        component.openFormulaBuilder({ OID: 4 });
        expect(modalService.show).not.toHaveBeenCalled();
        expect(reportingService.getColumnCollectionForEdit).not.toHaveBeenCalled();
      });

      it('refuses an edit when no formula comes back (no lock message to append)', () => {
        reportingService.getFormulaForEdit.and.returnValue(of(null));
        component.openFormulaBuilder({ OID: 4 });
        expect(lastModal()).toBe(MessageComponent);
      });

      it('opens the builder in group mode on a non-Details band', () => {
        component.onActiveSectionChanged('Grand Total');
        reportingService.getReportSqlType.and.returnValue(of(null));
        component.openFormulaBuilder(null);
        const options = modalService.show.calls.mostRecent().args[1] as unknown as {
          initialState: { grouped: boolean; reportSqlType: string };
        };
        expect(options.initialState.grouped).toBeTrue();
        expect(options.initialState.reportSqlType).toBe('');
      });

      it('loads group formulas when the mode is Group', () => {
        component.onActiveSectionChanged('Page Header');
        component.loadFormulaLibrary();
        expect(reportingService.getAvailableFormulas).toHaveBeenCalledWith(['CSQL.Patient'], false);
      });

      it('passes null to the collection dialog when the locked read returns nothing', () => {
        reportingService.getColumnCollectionForEdit.and.returnValue(of(null));
        reportingService.getReportSqlType.and.returnValue(of(null));
        component.onEditCollection({ CollectionOID: 2 });
        const options = modalService.show.calls.mostRecent().args[1] as unknown as {
          initialState: { collection: unknown; reportSqlType: string };
        };
        expect(options.initialState.collection).toBeNull();
        expect(options.initialState.reportSqlType).toBe('');
      });

      it('onCreateCollection defaults a missing SQL type to empty', () => {
        reportingService.getReportSqlType.and.returnValue(of(null));
        component.onCreateCollection();
        const options = modalService.show.calls.mostRecent().args[1] as unknown as { initialState: { reportSqlType: string } };
        expect(options.initialState.reportSqlType).toBe('');
      });

      it('a dismissed delete prompt deletes nothing', () => {
        const ref = answer();
        component.onDeleteCollection({ CollectionOID: 2 });
        ref.onHidden.next();
        expect(reportingService.deleteColumnCollection).not.toHaveBeenCalled();
      });
    });

    describe('compile / export branches', () => {
      let windowOpen: jasmine.Spy;

      beforeEach(() => {
        addSource(patientDs);
        component['setParameters']([dataCriterion(1)]);
        component['theData'] = {
          ...component['theData'],
          ReportItems: [
            { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
            { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
          ],
        };
        windowOpen = spyOn(window, 'open');
        spyOn(localStorage, 'setItem');
      });

      it('requestPreview with an unchanged count, or in inquiry mode, leaves the definition alone', () => {
        component['theData'] = { ...component['theData'], PreviewSampleSize: 25 };
        component['theForm'].markAsPristine();
        let confirmed = emitting<number>('confirmed');
        component.requestPreview();
        confirmed.next(25);
        expect(component['theForm'].dirty).toBeFalse();

        component['isInquiryMode'] = true;
        confirmed = emitting<number>('confirmed');
        component.requestPreview();
        confirmed.next(50);
        expect(component['theData'].PreviewSampleSize).toBe(25);
        expect(windowOpen).toHaveBeenCalledTimes(2);
      });

      it('"Record selection" from the warning does not re-toggle an already-open panel, nor open one when disabled', () => {
        component['setParameters']([]);
        component.togglePanel('recordSelection');
        let ref = answer('Criteria');
        component.requestCompile('gen');
        ref.onHidden.next();
        expect(component.activePanel()).toBe('recordSelection');

        component.closePanel();
        component['theData'] = { ...component['theData'], DataSources: [] };
        component.markDefinitionChanged();
        ref = answer('Criteria');
        component.requestCompile('gen');
        ref.onHidden.next();
        expect(component.activePanel()).toBeNull();
      });

      it('requestCompile is a no-op without a report name', () => {
        component['theData'] = { ...component['theData'], Name: '' };
        component.requestCompile('gen');
        component.requestPreview();
        component.showDefinitionOutput(0);
        expect(windowOpen).not.toHaveBeenCalled();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('marks the Auto view entry as built when the report already has a view, rebuilding the cached menu', () => {
        const before = component.exportMenu();
        component['theData'] = { ...component['theData'], AssociatedViewName: 'V' };
        const after = component.exportMenu();
        expect(after).not.toBe(before);
        expect(after.find((m) => m.key === 'autoView').icon).toBe('si-check-circle');
      });

      it('autoViewReason covers unsaved changes and an over-long name', () => {
        component['theData'] = { ...component['theData'], OID: 5 };
        component['theForm'].markAsDirty();
        expect(component.autoViewReason()).toBe('Save your changes to enable');
        component['theForm'].markAsPristine();
        component['theData'] = { ...component['theData'], Name: 'A_VERY_LONG_REPORT_NAME_X' };
        expect(component.autoViewReason()).toContain('too long');
      });

      it('showDefinitionOutput tells the server a saved, clean definition is saved; no message falls back to "No Data"', () => {
        component['theData'] = { ...component['theData'], OID: 5 };
        component['theForm'].markAsPristine();
        reportingService.getDefinitionOutput.and.returnValue(of(null));
        component.showDefinitionOutput(1);
        expect(reportingService.getDefinitionOutput).toHaveBeenCalledWith(jasmine.any(Object), 1, true);
        expect(lastModal()).toBe(MessageComponent);
      });

      describe('auto view read-back', () => {
        beforeEach(() => {
          component['theData'] = { ...component['theData'], OID: 5 };
          component['theForm'].markAsPristine();
          reportingService.buildAutoView.and.returnValue(
            of({ ViewResult: [{ BuildViewStatus: 'Success', Message: 'Built.' }] } as never)
          );
        });

        it('leaves the definition alone when the stored view name is unchanged', () => {
          const save = spyOn(component, 'saveDataToSessionStorage');
          // A new report starts with AssociatedViewName '' (newReportSkeleton) — the same name reads back.
          reportingService.getReportDefinition.and.returnValue(of({ AssociatedViewName: '' } as never));
          component.runAutoView();
          expect(save).not.toHaveBeenCalled();
        });

        it('ignores a missing record or a failed read-back', () => {
          reportingService.getReportDefinition.and.returnValue(of(null));
          component.runAutoView();
          expect(component['theData'].AssociatedViewName).toBe('');

          reportingService.getReportDefinition.and.returnValue(throwError(() => new Error('boom')));
          component.runAutoView();
          expect(component['theData'].AssociatedViewName).toBe('');
        });
      });
    });

    describe('save branches', () => {
      let reload: jasmine.Spy;

      beforeEach(() => {
        // The no-fields save guard would otherwise refuse every save in this block before it reaches the
        // branch under test.
        component['theData'] = {
          ...component['theData'],
          ReportItems: [
            { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
            { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
          ],
        };
        spyOn(component, 'afterSuccessfulSave');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        reload = spyOn<any>(component, 'loadDefinition');
        spyOrReset(component['location'], 'replaceState').and.stub();
      });

      it('save and save-as are no-ops while a save is in flight or in inquiry mode', () => {
        component.saving.set(true);
        component.saveForm();
        component.saveAs();
        component.saving.set(false);
        component['isInquiryMode'] = true;
        component.saveAs();
        expect(editorService.save).not.toHaveBeenCalled();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('a refused save without a message names the report; an error without a body falls back the same way', () => {
        editorService.save.and.returnValue(of({ Saved: false } as never));
        component.saveForm();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the report', 'MY_REPORT has NOT been saved.');

        editorService.save.and.returnValue(throwError(() => new Error('boom')));
        component.saveForm();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the report', 'MY_REPORT has NOT been saved.');
      });

      it('a dismissed save warning stops the save', () => {
        editorService.save.and.returnValue(of({ ConfirmationMessage: 'Continue?' } as never));
        const ref = answer();
        component.saveForm();
        ref.onHidden.next();
        expect(editorService.save).toHaveBeenCalledTimes(1);
        expect(component.saving()).toBeFalse();
      });

      it('keeps the server\'s audit stamps and refreshed links after a save', () => {
        editorService.save.and.returnValue(
          of({
            Saved: true,
            OID: 77,
            CreatedBy: { OID: 1, Code: 'U1', Name: 'User One' },
            UpdateBy: { OID: 2, Code: 'U2', Name: 'User Two' },
            DateCreated: '2026-01-01',
            LastUpdate: '2026-01-02',
            LinkInfo: [{ SQLTableFrom: 'A', SQLTableTo: 'B' }],
          } as never)
        );
        component.saveForm();
        const saved = component['theData'];
        expect(saved.CreatedBy).toEqual({ OID: 1, Code: 'U1', Name: 'User One' });
        expect(saved.UpdateBy).toEqual({ OID: 2, Code: 'U2', Name: 'User Two' });
        expect(saved.LastUpdate).toBe('2026-01-02');
        expect(saved.LinkInfo.length).toBe(1);
        expect(saved.LockID).toBe(0);
      });

      it('a rename with no messages uses the default wording, and falls back to the payload OID', () => {
        component['theData'] = { ...component['theData'], OID: 5 };
        component['renameFrom'] = 'OLD_NAME';
        editorService.save.and.returnValue(of({ Saved: true, OID: 0 } as never));
        editorService.rename.and.returnValues(of({ Validated: true } as never), of({ Renamed: false } as never));
        component.saveForm();
        expect(editorService.rename.calls.argsFor(1)[0]).toBe(5);
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to rename the report', 'OLD_NAME has NOT been changed to MY_REPORT.');
        expect(reload).toHaveBeenCalledWith('OLD_NAME', true);
      });

      it('a rename that does not validate and carries no message uses the default wording', () => {
        component['theData'] = { ...component['theData'], OID: 5 };
        component['renameFrom'] = 'OLD_NAME';
        editorService.rename.and.returnValue(of({ Validated: false } as never));
        component.saveForm();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to rename the report', 'OLD_NAME has NOT been changed to MY_REPORT.');
      });

      it('a staged rename on an unsaved report is just an ordinary save', () => {
        component['renameFrom'] = 'OLD_NAME';
        component.saveForm();
        expect(editorService.rename).not.toHaveBeenCalled();
        expect(editorService.save).toHaveBeenCalledWith(jasmine.objectContaining({ Name: 'MY_REPORT' }), false);
      });

      it('Save As drops a staged rename', () => {
        component['renameFrom'] = 'OLD_NAME';
        const named = emitting<string>('named');
        component.saveAs();
        named.next('COPY');
        expect(component['renameFrom']).toBe('');
        expect(editorService.rename).not.toHaveBeenCalled();
      });
    });
  });

  describe('branch coverage', () => {
    const withDetailField = (): void => {
      component['theData'] = {
        ...component['theData'],
        ReportItems: [
          { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
          { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
        ],
      };
    };
    const lastInitialState = (): Record<string, unknown> =>
      (modalService.show.calls.mostRecent().args[1] as unknown as { initialState: Record<string, unknown> }).initialState;
    const stub = (key: string, value: unknown): void => {
      (component as unknown as Record<string, unknown>)[key] = () => value;
    };
    const byTestId = (id: string): HTMLElement | null =>
      (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

    describe('empty state (confirmed, no sources)', () => {
      beforeEach(() => {
        confirmReport();
        fixture.detectChanges();
      });

      // Panel open: the empty state offers "Add data source", not "Open data sources panel".
      it('shows Add data source while the Data sources panel is open', () => {
        expect(component.activePanel()).toBe('dataSources');
        expect(byTestId(component.testIds.addDataSource)).not.toBeNull();
        expect(byTestId(component.testIds.openDataSources)).toBeNull();
      });

      // The empty-state Add data source button opens the same lookup as the panel's button.
      it('Add data source opens the data source lookup', () => {
        const lookup = spyOn(component, 'openDataSourceLookup');
        byTestId(component.testIds.addDataSource)?.click();
        expect(lookup).toHaveBeenCalled();
      });

      // Panel closed: the empty state falls back to "Open data sources panel", which reopens it.
      it('shows Open data sources panel once the panel is closed, and clicking it reopens the panel', () => {
        component.closePanel();
        fixture.detectChanges();
        expect(byTestId(component.testIds.addDataSource)).toBeNull();
        const open = byTestId(component.testIds.openDataSources);
        expect(open).not.toBeNull();
        open?.click();
        expect(component.activePanel()).toBe('dataSources');
      });
    });

    describe('runtime criteria and compile viewer', () => {
      let windowOpen: jasmine.Spy;
      let setItem: jasmine.Spy;

      beforeEach(() => {
        confirmReport();
        addSource(patientDs);
        withDetailField();
        windowOpen = spyOn(window, 'open');
        setItem = spyOn(localStorage, 'setItem');
      });

      // A prompt criterion asks first, titled by Title; the answers ride along as SelectionCriteria.
      it('prompts for "Ask when running" criteria and passes the answers to the viewer', () => {
        component['theForm'].controls.FriendlyName.setValue('Title');
        component['setParameters']([{ ...dataCriterion(1), PromptForValues: true }]);
        authenticationService.getUser.and.returnValue({ OID: 7, SessionID: 9 } as never);
        const confirmed = emitting<ReporTrackReportParameter[]>('confirmed');
        component.requestCompile('gen');
        expect(lastModal()).toBe(RuntimeCriteriaModalComponent);
        expect(lastInitialState()['name']).toBe('Title');
        expect(windowOpen).not.toHaveBeenCalled();
        confirmed.next([dataCriterion(1)]);
        const request = JSON.parse(setItem.calls.mostRecent().args[1] as string);
        expect(request.SelectionCriteria.Parameters.length).toBe(1);
        expect(windowOpen.calls.mostRecent().args[0]).toContain('userId=7');
        expect(windowOpen.calls.mostRecent().args[0]).toContain('sessionID=9');
      });

      // No Title falls back to the name; empty answers send no SelectionCriteria.
      it('titles the prompt by name without a Title and omits empty answers', () => {
        component['setParameters']([{ ...dataCriterion(1), PromptForValues: true }]);
        const confirmed = emitting<ReporTrackReportParameter[]>('confirmed');
        component.requestCompile('gen');
        expect(lastInitialState()['name']).toBe('MY_REPORT');
        confirmed.next([]);
        expect(JSON.parse(setItem.calls.mostRecent().args[1] as string).SelectionCriteria).toBeUndefined();
      });

      // A file export with no delimiter picked defaults to Tab.
      it('defaults the file delimiter to Tab', () => {
        component['setParameters']([dataCriterion(1)]);
        const confirmed = emitting<string>('confirmed');
        component.requestCompile('text');
        confirmed.next(undefined);
        expect(JSON.parse(setItem.calls.mostRecent().args[1] as string).Delimiter).toBe('\t');
      });

      // A failed facility check blocks the compile with its message, or the generic one.
      it('blocks the compile when facility enforcement fails', () => {
        const check = spyOn(component['facilityEnforcementService'], 'validateFacilityEnforcement');
        check.and.returnValue({ isValid: false, errorMessage: 'Facility required.' });
        component.requestCompile('excel');
        expect(lastModal()).toBe(MessageComponent);
        expect(lastInitialState()['message']).toBe('Facility required.');

        check.and.returnValue({ isValid: false });
        component.requestCompile('excel');
        expect(lastInitialState()['message']).toBe('Facility enforcement validation failed');
        expect(windowOpen).not.toHaveBeenCalled();
      });
    });

    describe('save gate', () => {
      beforeEach(() => confirmReport());

      // A Cache-reserved character in a criterion value blocks Save.
      it('refuses to save a record-selection tree carrying a reserved character', () => {
        component['setParameters']([{ ...dataCriterion(1), PredicateValues: [{ Name: 'a^b' }] } as never]);
        component.saveForm();
        expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Report Definition', 'One or more problems found', 'error');
        expect(editorService.save).not.toHaveBeenCalled();
      });

      // An in-progress group rename in the panel blocks Save.
      it('refuses to save while the record-selection panel has a pending edit', () => {
        stub('recordSelectionPanel', { hasPendingEdit: () => true });
        component.saveForm();
        expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Report Definition', 'One or more problems found', 'error');
        expect(editorService.save).not.toHaveBeenCalled();
      });
    });

    describe('schedule drawer state', () => {
      beforeEach(() => {
        confirmReport();
        addSource(patientDs);
        component['theData'] = {
          ...component['theData'],
          OID: 1, // Schedule stays disabled until the report has been saved once.
          ReportItems: [
            { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
            { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
          ],
        };
        component.openSchedule();
      });

      // Closing the drawer captures its inputs and criteria snapshot for the pill.
      it('captures the drawer state on close', () => {
        stub('scheduleReportRef', {
          getStateForStorage: () => ({ recipients: ['A'] }),
          buildCriteriaSnapshot: () => ({ name: 'X' }),
        });
        expect(component['getDataToStore']().scheduleState).toEqual({ recipients: ['A'] } as never);
        component.onScheduleClose();
        expect(component.activePanel()).toBeNull();
        expect(component.pendingScheduleStateForTemplate()).toEqual({ recipients: ['A'] } as never);
        expect(component.pendingScheduleSelectionSnapshotForTemplate()).toEqual({ name: 'X' } as never);
      });

      // A capture that throws keeps the previous state and still closes.
      it('keeps the prior state when the capture throws', () => {
        stub('scheduleReportRef', {
          getStateForStorage: () => {
            throw new Error('boom');
          },
          buildCriteriaSnapshot: () => null,
        });
        component.onScheduleClose();
        expect(component.activePanel()).toBeNull();
        expect(component.pendingScheduleStateForTemplate()).toBeNull();
      });
    });

    describe('Add field drawer', () => {
      // A mounted canvas gets the drawer state directly.
      it('opens the canvas drawer when a source is added', () => {
        confirmReport();
        const canvas = { setAddFieldOpen: jasmine.createSpy('setAddFieldOpen') };
        stub('reportCanvas', canvas);
        addSource(patientDs);
        expect(canvas.setAddFieldOpen).toHaveBeenCalledWith(true);
      });

      // Out of retries with no canvas: nothing to apply.
      it('stops retrying once the retries run out', () => {
        const timeout = spyOn(window, 'setTimeout');
        component['applyAddFieldStateToCanvas'](true, 0);
        expect(timeout).not.toHaveBeenCalled();
      });

      // The canvas's drawer toggle is kept on the pill.
      it('onAddFieldOpenChanged stores the drawer state', () => {
        component.onAddFieldOpenChanged(true);
        expect(component.addFieldOpen()).toBeTrue();
        expect(component['getDataToStore']().addFieldOpen).toBeTrue();
      });
    });

    describe('formula library cache', () => {
      beforeEach(() => {
        confirmReport();
        addSource(patientDs);
      });

      // A second open with the same sources and kind reuses the cache; forceRefresh refetches.
      it('reuses the cached library unless forced', () => {
        reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1 }]));
        component.loadFormulaLibrary();
        reportingService.getAvailableFormulas.calls.reset();
        component.loadFormulaLibrary();
        expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
        component.loadFormulaLibrary(true);
        expect(reportingService.getAvailableFormulas).toHaveBeenCalledTimes(1);
      });

      // Null halves load as empty lists.
      it('treats null results as empty', () => {
        reportingService.getAvailableFormulas.and.returnValue(of(null));
        reportingService.getColumnCollections.and.returnValue(of(null));
        component.loadFormulaLibrary();
        expect(component.libraryFormulas()).toEqual([]);
        expect(component.libraryCollections()).toEqual([]);
      });

      // An edit with no OID asks for 0; a formula with no LockID is refused.
      it('openFormulaBuilder edits OID 0 and refuses a formula without a lock id', () => {
        reportingService.getFormulaForEdit.and.returnValue(of({ OID: 4 } as never));
        component.openFormulaBuilder({});
        expect(reportingService.getFormulaForEdit).toHaveBeenCalledWith(0);
        expect(lastModal()).toBe(MessageComponent);
      });

      // Unnamed formula / collection prompts still show.
      it('delete prompts fall back to an empty name', () => {
        component.onDeleteFormula({ OID: 4 });
        expect(lastInitialState()['message']).toBe(' will be deleted.');
        component.onDeleteCollection({ CollectionOID: 2 });
        expect(lastModal()).toBe(MessageComponent);
      });
    });

    describe('pill switching (loadReportFromRoute)', () => {
      const otherPill = (overrides: Record<string, unknown> = {}) => ({
        report: { Name: 'OTHER', ReportStyle: 0 },
        confirmed: true,
        formValues: { Name: 'OTHER', FriendlyName: '', Tracer: '', Comments: '' },
        ...overrides,
      });
      const storeReturns = (stored: unknown): void => {
        spyOn(component, 'getOrInitializePill').and.returnValue(true);
        spyOn(component, 'getStoredData').and.returnValue(stored as never);
      };

      // Leaving an open Schedule for another pill unmounts it, then restores on the next tick.
      it('tears down an open Schedule before restoring a different pill', fakeAsync(() => {
        confirmReport();
        addSource(patientDs);
        component['theData'] = {
          ...component['theData'],
          OID: 1, // Schedule stays disabled until the report has been saved once.
          ReportItems: [
            { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
            { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
          ],
        };
        component.openSchedule();
        storeReturns(otherPill());
        component['loadReportFromRoute']('OTHER');
        expect(component.activePanel()).toBeNull();
        expect(component.scheduleDefinition()).toBeNull();
        expect(component['theData'].Name).toBe('MY_REPORT');
        tick(0);
        expect(component['theData'].Name).toBe('OTHER');
        flush();
      }));

      // A different pill with no stored panel closes the open one.
      it('closes the open panel when the other pill stored none', () => {
        confirmReport();
        storeReturns(otherPill());
        const close = spyOn(component, 'closePanel').and.callThrough();
        component['loadReportFromRoute']('OTHER');
        expect(close).toHaveBeenCalled();
        expect(component['theData'].Name).toBe('OTHER');
      });

      // Stored state for another name is not restored; the route's report loads fresh.
      it('loads the route\'s report when the stored pill names another', () => {
        storeReturns(otherPill());
        editorService.load.calls.reset();
        component['loadReportFromRoute']('ABC');
        expect(editorService.load).toHaveBeenCalledWith('ABC', false);
      });
    });

    describe('pill restore', () => {
      /**
       * AB bug fix (same root cause as the Document Definition editor's identical pattern): a "New Report"
       * draft's route param is a `draft-<uuid>` marker, collapsed to `routeName = ''` in
       * `loadReportDataFromRoute` — it never carries the report's real name, even after Confirm sets
       * `theData.Name` locally; only Save (`updateIdentity`) rewrites the URL. The route-matches-stored-pill
       * guard used to require `storedName === routeName` (or both empty) before restoring, which an empty
       * route + an already-confirmed name never satisfies — the draft fell through to a fresh load,
       * resetting the name gate and losing Confirm's canvas state every time the user switched pills away
       * from and back to an unsaved, already-confirmed "New Report" draft.
       */
      it('restores a CONFIRMED but unsaved "New Report" draft, whose route never carries a name', () => {
        recreate(
          {}, // defaults to the draft route marker (`name: 'draft-test-fixture'`), never a real report name.
          {
            stored: {
              report: { Name: 'UNSAVED_DRAFT', ReportStyle: 0, DataSources: [patientDs] },
              confirmed: true,
              formValues: { Name: 'UNSAVED_DRAFT', FriendlyName: '', Tracer: '', Comments: '' },
            },
          }
        );
        expect(component.confirmed()).toBeTrue();
        expect(component.reportName()).toBe('UNSAVED_DRAFT');
      });

      // Cached library, kind and schedule state come back with the pill; a reopen skips the fetch.
      it('restores the cached formula library, kind and schedule state', () => {
        recreate(
          { name: 'R' },
          {
            stored: {
              report: { Name: 'R', ReportStyle: 0, DataSources: [patientDs] },
              confirmed: true,
              formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
              cachedFormulas: [{ OID: 3 }],
              cachedFormulaKey: 'CSQL.Patient:Group',
              cachedFormulaKind: 'Group',
              scheduleState: { recipients: ['A'] },
              scheduleSelectionSnapshot: { name: 'X' },
            },
          }
        );
        expect(component.libraryFormulas()).toEqual([{ OID: 3 }]);
        expect(component.libraryCollections()).toEqual([]);
        expect(component.formulaKind()).toBe('Group');
        expect(component.pendingScheduleStateForTemplate()).toEqual({ recipients: ['A'] } as never);
        expect(component.pendingScheduleSelectionSnapshotForTemplate()).toEqual({ name: 'X' } as never);
        reportingService.getAvailableFormulas.calls.reset();
        component.togglePanel('formulas');
        expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
      });

      // A cache without a stored kind keeps the default kind.
      it('keeps the default kind when the cache stored none', () => {
        recreate(
          { name: 'R' },
          {
            stored: {
              report: { Name: 'R', ReportStyle: 0 },
              confirmed: true,
              formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
              cachedFormulas: [{ OID: 3 }],
              cachedCollections: [{ CollectionOID: 2 }],
              cachedFormulaKey: 'CSQL.Patient:Detail',
            },
          }
        );
        expect(component.formulaKind()).toBe('Detail');
        expect(component.libraryCollections().length).toBe(1);
      });

      // A stored Schedule with no sources stays closed; the Add field drawer state comes back.
      it('does not reopen Schedule without sources, and restores the Add field state', () => {
        recreate(
          { name: 'R' },
          {
            stored: {
              report: { Name: 'R', ReportStyle: 0 },
              confirmed: true,
              formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
              activePanel: 'schedule',
              addFieldOpen: true,
            },
          }
        );
        expect(component.activePanel()).toBeNull();
        expect(component.addFieldOpen()).toBeTrue();
      });

      // The 100ms re-check puts back a panel that was cleared by a navigation race.
      it('re-applies a restored panel that was cleared before the re-check', fakeAsync(() => {
        recreate(
          { name: 'R' },
          {
            stored: {
              report: { Name: 'R', ReportStyle: 0 },
              confirmed: true,
              formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
              activePanel: 'dataSources',
            },
          }
        );
        component.activePanel.set(null);
        tick(100);
        expect(component.activePanel()).toBe('dataSources');
        flush();
      }));

      // Same re-check for Schedule, which also re-takes its snapshot.
      it('re-applies a restored Schedule that was cleared before the re-check', fakeAsync(() => {
        recreate(
          { name: 'R' },
          {
            stored: {
              report: {
                Name: 'R',
                OID: 1, // Schedule stays disabled until the report has been saved once.
                ReportStyle: 0,
                DataSources: [patientDs],
                ReportItems: [
                  { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
                  { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
                ],
              },
              confirmed: true,
              formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
              activePanel: 'schedule',
            },
          }
        );
        component.activePanel.set(null);
        component.scheduleDefinition.set(null);
        tick(100);
        expect(component.activePanel()).toBe('schedule');
        expect(component.scheduleDefinition()).not.toBeNull();
        flush();
      }));

      // A secure-comment reply without a body reads as not secured.
      it('reads a missing secure-comment reply as not secured', () => {
        recreate({}, { secure$: of(null) });
        expect(component['secureComments']).toBeFalse();
      });

      // Bug repro (reported as still happening in production after `placeOnActiveBand` shipped): switch away
      // from a pill with unsaved negative temp OIDs already on the canvas, then switch back. `tempOid` (the
      // counter `nextTempOid()` decrements) is a plain instance field, never written to `getDataToStore()` —
      // so a FRESH component instance restoring this pill starts that counter back at 0, while `theData`
      // already carries OIDs -1/-2/-3 from before the switch. `ensureItemIdentity` only fills in OID 0 (never
      // re-seeds the counter below what's already used), so the very next placement mints OIDs that COLLIDE
      // with ones already in the array. `tabularColumns`' pairing (`items.find(i => i.OID === label.Assoc...)`)
      // then matches whichever item with that OID comes first in `ReportItems` — an OLD item, not the new
      // one — which is exactly "a column's data cell shows a different item's text than its own label".
      it('does not mint a temp OID that collides with items already restored on a fresh instance', () => {
        const detailsSectionOid = -1;
        recreate(
          { name: 'R' },
          {
            stored: {
              report: {
                Name: 'R',
                ReportStyle: 0,
                DataSources: [patientDs],
                MarginLeft: 0.25,
                HorizontalFieldPadding: 1,
                LabelFont: 'Courier New',
                LabelFontSize: 10,
                DataFont: 'Courier New',
                DataFontSize: 10,
                ReportItems: [
                  {
                    OID: detailsSectionOid,
                    Type: ReportItemType.Section,
                    SectionName: SectionName.Details,
                    ContainerReportItemOID: 0,
                    DisplayName: '',
                    X: 0,
                    Y: 0,
                    Width: 0,
                  },
                  // An unsaved column added before the pill was switched away from, carrying temp OIDs -2/-3.
                  {
                    OID: -2,
                    Type: ReportItemType.Label,
                    DisplayName: 'OLD_LABEL',
                    AssociatedReportItemOID: -3,
                    ContainerReportItemOID: detailsSectionOid,
                    X: 0.25,
                    Y: 0,
                    Width: 1,
                  },
                  {
                    OID: -3,
                    Type: ReportItemType.SqlDataField,
                    DisplayName: 'OLD_DATA',
                    ContainerReportItemOID: detailsSectionOid,
                    X: 0.25,
                    Y: 0.3,
                    Width: 1,
                    SourceData: ['CSQL.Patient.OLD_DATA'],
                  },
                ],
              },
              confirmed: true,
              formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
            },
          }
        );

        const canvas = component['reportCanvas']();
        expect(canvas).toBeTruthy();

        // The repro step: switch back to this pill, then add one more field from the sidebar `+` — same
        // path `onAddFormulaToCanvas` → `placeOnActiveBand` the real "+" button calls.
        component.onAddFormulaToCanvas({ OID: 9, DisplayName: 'NEW_FORMULA', ResultDataType: 'Numeric' } as never);

        const items = component['theData'].ReportItems ?? [];
        const oids = items.map((i) => i.OID);
        expect(new Set(oids).size).toBe(oids.length); // no two items may share an OID

        const newLabel = items.find((i) => i.Type === ReportItemType.Label && i.DisplayName === 'NEW_FORMULA');
        expect(newLabel).toBeTruthy();
        const pairedData = items.find((i) => i.OID === newLabel?.AssociatedReportItemOID);
        // The new column's data cell must show the NEW item's own text, not an older item's.
        expect(pairedData?.DisplayName).toBe('NEW_FORMULA');

        const oldLabel = items.find((i) => i.Type === ReportItemType.Label && i.DisplayName === 'OLD_LABEL');
        const oldPairedData = items.find((i) => i.OID === oldLabel?.AssociatedReportItemOID);
        expect(oldPairedData?.DisplayName).toBe('OLD_DATA');
      });
    });

    describe('fallbacks', () => {
      // An empty pill-close event is ignored.
      it('ignores an empty pill-close event', () => {
        const cancel = spyOn(component, 'cancelForm');
        component['openItemsService'].pillCloseEvent.next(null as never);
        expect(cancel).not.toHaveBeenCalled();
      });

      // A null name normalizes to empty.
      it('normalizes a null name to empty', () => {
        component['theForm'].controls.Name.setValue(null);
        expect(component.nameValue()).toBe('');
        expect(component['theForm'].controls.Name.value).toBeNull();
      });

      // A source without a display name is listed as SCHEMA.TABLE.
      it('lists an unnamed source by schema and table', () => {
        confirmReport();
        component.onCanvasChanged({ report: { ...component['theData'], DataSources: [{ SQLSchema: 'CSQL', SQLTableName: 'X' }] } });
        expect(component.dataSourceNames()).toEqual(['CSQL.X']);
      });

      // Section items never take a font; FreeText takes the label font.
      it('applies the label font to FreeText and leaves Sections alone', () => {
        confirmReport();
        component['theData'] = {
          ...component['theData'],
          ReportItems: [
            { OID: 1, Type: ReportItemType.Section, SectionName: 'Details' },
            { OID: 2, Type: ReportItemType.FreeText, Font: 'Courier New' },
          ],
        };
        const applied = emitting('applied');
        component.openLayoutSettings();
        applied.next({
          report: {},
          data: { applyToExisting: true, family: 'Verdana', size: 9, style: 0, color: 0 },
          label: { applyToExisting: true, family: 'Arial', size: 12, style: 1, color: -1 },
        });
        const items = component['theData'].ReportItems;
        expect(items.find((i) => i.OID === 1).Font).toBeUndefined();
        expect(items.find((i) => i.OID === 2).Font).toBe('Arial');
      });

      // A criterion saved without a source path adds no sources.
      it('adds a criterion without a source path', () => {
        confirmReport();
        addSource(patientDs);
        const saved = emitting('saved');
        component.onAddCondition({ kind: 'field', containerOid: 0 });
        saved.next({ parameter: dataCriterion(5) });
        expect(component.parameters().length).toBe(1);
        expect(component.sources().length).toBe(1);
      });

      // Dialogs whose content has no emitter (or no content) are harmless.
      it('tolerates dialogs without emitters', () => {
        confirmReport();
        addSource(patientDs);
        addSource(encounterDs);
        withDetailField();
        component['setParameters']([dataCriterion(1)]);
        const run = (): void => {
          component.openDataSourceLookup();
          component.openReportDetails();
          component.openLinks();
          component.openOrderBy();
          component.openLayoutSettings();
          component.openIndicator();
          component.openFormulaBuilder(null);
          component.onCreateCollection();
          component.requestCompile('text');
          component.requestPreview();
          component.saveAs();
        };
        run();
        modalService.show.and.returnValue({} as never);
        run();
        expect(component.sources().length).toBe(2);
        expect(editorService.save).not.toHaveBeenCalled();
      });
    });
  });
  // ---------------------------------------------------------------------------------------------------------------
  // Branch coverage: empty-definition fallbacks and remaining guard paths
  // ---------------------------------------------------------------------------------------------------------------

  describe('branch coverage: fallbacks and guards', () => {
    const stubCanvas = () => {
      const canvas = {
        activeSectionOid: () => null as number | null,
        selectedOid: { set: jasmine.createSpy('set') },
        setAddFieldOpen: () => undefined,
      };
      (component as unknown as Record<string, unknown>)['reportCanvas'] = () => canvas;
      return canvas;
    };
    const lastInitialState = (): Record<string, unknown> =>
      (modalService.show.calls.mostRecent().args[1] as unknown as { initialState: Record<string, unknown> }).initialState;
    const fieldItems = [
      { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
      { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
    ];

    it('loads from the route paramMap stream when the route exposes one', () => {
      editorService.load.calls.reset();
      fixture = TestBed.createComponent(ReportDefinitionEditorComponent);
      component = fixture.componentInstance;
      (component as unknown as Record<string, unknown>)['route'] = {
        snapshot: { paramMap: mockParamMap },
        paramMap: of({ get: () => null }, { get: () => 'ABC' }),
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'getStoredData').and.returnValue(null as never);
      fixture.detectChanges();
      expect(editorService.load).toHaveBeenCalledWith('ABC', false);
    });

    it('treats a stored pill without a report name as a fresh load', () => {
      recreate({}, { stored: { report: {}, confirmed: false } });
      expect(component.activePanel()).toBeNull();
    });

    it('restores an open Formulas panel and loads the library for it', () => {
      reportingService.getAvailableFormulas.calls.reset();
      recreate(
        { name: 'R' },
        {
          stored: {
            report: { Name: 'R', ReportStyle: 0, DataSources: [patientDs] },
            confirmed: true,
            formValues: { Name: 'R', FriendlyName: '', Tracer: '', Comments: '' },
            activePanel: 'formulas',
          },
        }
      );
      expect(component.activePanel()).toBe('formulas');
      expect(reportingService.getAvailableFormulas).toHaveBeenCalled();
    });

    it('derives empty header state from a missing definition and unnamed sources', () => {
      component['theData'] = undefined as never;
      component['theForm'].patchValue({ FriendlyName: null, Tracer: null }, { emitEvent: false });
      component['refreshDerivedState']();
      expect(component['reportName']()).toBe('');
      expect(component.titleChip()).toBe('');
      expect(component.tracerChip()).toBe('');
      expect(component.sources()).toEqual([]);
      component['theData'] = { DataSources: [{}] };
      component['refreshDerivedState']();
      expect(component.dataSourceNames()).toEqual(['.']);
    });

    it('opens Report details with empty defaults for an unnamed, unsaved definition', () => {
      component['theData'] = {};
      component['theForm'].patchValue({ FriendlyName: null, Tracer: null, Comments: null }, { emitEvent: false });
      component.openReportDetails();
      expect(lastInitialState()).toEqual(
        jasmine.objectContaining({ reportName: '', reportOid: 0, friendlyName: '', tracer: '', comments: '' })
      );
    });

    it('applies Report details to an unnamed definition without staging a rename', () => {
      component['theData'] = { OID: 5 };
      component['applyReportDetails']({ Name: '', FriendlyName: '', Tracer: '', Comments: '' } as never);
      expect(component['renameFrom']).toBe('');
      expect(component['theData'].Name).toBe('');

      component['theData'] = {};
      component['applyReportDetails']({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' } as never);
      expect(component['renameFrom']).toBe('');
      expect(component['theData'].Name).toBe('NEW');
    });

    it('skips the formula library call for a definition without a source list', () => {
      component['theData'] = { ...component['theData'], DataSources: undefined };
      reportingService.getAvailableFormulas.calls.reset();
      component.loadFormulaLibrary();
      expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
    });

    it('reports a refused delete of an unnamed collection', () => {
      reportingService.deleteColumnCollection.and.returnValue(of(false));
      const confirm = answer('OK');
      component.onDeleteCollection({ CollectionOID: 3 });
      confirm.onHidden.next();
      expect(reportingService.deleteColumnCollection).toHaveBeenCalledWith(3);
      expect(lastInitialState()['message']).toBe(' could not be deleted.');
    });

    it('switches the library kind without refetching while nothing shows it', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      component.activePanel.set(null);
      component.addFieldOpen.set(false);
      component.onActiveSectionChanged('Page Header');
      expect(component.formulaKind()).toBe('Group');
      expect(load).not.toHaveBeenCalled();
    });

    it('places nothing when the definition has no band', () => {
      const canvas = stubCanvas();
      component['theData'] = { ReportItems: [] };
      const before = component['theData'];
      component.onAddFormulaToCanvas({ OID: 4, DisplayName: 'Age' });
      expect(component['theData']).toBe(before);
      expect(canvas.selectedOid.set).not.toHaveBeenCalled();
    });

    it('falls back to the first band without a Details band, keeping an absent source list empty', () => {
      const canvas = stubCanvas();
      component['theData'] = { ReportItems: [{ OID: -900, Type: ReportItemType.Section, SectionName: SectionName.PageHeader }] };
      component.onAddFormulaToCanvas({ OID: 4, DisplayName: 'Age', ResultDataType: 'Numeric' } as never);
      expect(component['theData'].DataSources).toEqual([]);
      expect(canvas.selectedOid.set).toHaveBeenCalled();
    });

    it('reports a collection that matches no field, named or not', () => {
      component.sourceTrees.set(new Map([['CSQL.Patient', { ...patientDs, Fields: [{ SQLField: 'X' }] } as never]]));
      component.onAddCollectionToCanvas({ CollectionName: 'zzz' });
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to add collection', "zzz was not found in this report's data sources.");
      component.sourceTrees.set(new Map());
      component.onAddCollectionToCanvas({});
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to add collection', " was not found in this report's data sources.");
    });

    it('asks for the SQL type of an unnamed definition and tolerates empty answers', () => {
      component['theData'] = {};
      reportingService.getReportSqlType.and.returnValue(of(null as never));
      reportingService.getColumnCollectionForEdit.and.returnValue(of(null as never));
      reportingService.getReportSqlType.calls.reset();
      component.openFormulaBuilder(null);
      component.onCreateCollection();
      component.onEditCollection({ CollectionOID: 3 });
      expect(reportingService.getReportSqlType.calls.allArgs()).toEqual([[''], [''], ['']]);
      expect(lastInitialState()['collection']).toBeNull();
      expect(lastInitialState()['reportSqlType']).toBe('');
    });

    it('resyncs the temp OID past items and criteria, tolerating missing ids', () => {
      component['tempOid'] = 0;
      component['resyncTempOid']({ ReportItems: [{}], Parameters: [{ OID: -50, ContainerParameterOID: -60 }, {}] });
      expect(component['tempOid']).toBe(-60);
    });

    it('treats a definition without a source list as having no sources', () => {
      modalService.show.calls.reset();
      component['theData'] = {};
      component.onJoinToggled(0);
      expect(component['theData'].DataSources).toEqual([]);

      component['theData'] = {};
      component.onRemoveDataSource(0);
      component.openLinks();
      expect(modalService.show).not.toHaveBeenCalled();

      addSource(patientDs);
      expect(component['theData'].DataSources?.length).toBe(1);
    });

    it('opens links with no initial links when the definition has none', () => {
      component['theData'] = { DataSources: [patientDs, encounterDs] };
      component.openLinks();
      expect(lastInitialState()['initialLinks']).toEqual([]);
    });

    it('resolves a formula whose read returned nothing to no sources', () => {
      component['theData'] = { ReportItems: [{ OID: -1, FormulaOID: 4 }] };
      reportingService.getFormula.and.returnValue(of(null));
      let sources: readonly string[] | undefined;
      component.resolveFormulaSources().subscribe((map) => (sources = map.get(4)));
      expect(sources).toEqual([]);
    });

    it('accepts a canvas edit whose report carries no source list', () => {
      component.onCanvasChanged({ report: { Name: 'X' } } as never);
      expect(component['theData'].DataSources).toEqual([]);
    });

    it('opens layout settings for a missing definition with an empty report', () => {
      component['theData'] = undefined as never;
      component.openLayoutSettings();
      expect(lastInitialState()['report']).toEqual({});
      component['theData'] = {};
    });

    it('applies the label font to FreeText items and tolerates a definition without items', () => {
      const font = { applyToExisting: true, family: 'Arial', size: 9, style: 0, color: 'red' };
      component['theData'] = { ReportItems: [{ OID: 1, Type: ReportItemType.FreeText }] };
      component['applyLayoutSettings']({ report: {}, label: font, data: null } as never);
      expect(component['theData'].ReportItems?.[0].Font).toBe('Arial');

      component['theData'] = {};
      component['applyLayoutSettings']({ report: {}, label: null, data: null } as never);
      expect(component['theData'].ReportItems).toEqual([]);
    });

    it('edits criteria on a definition without a parameter list', () => {
      const run = (edit: () => void): void => {
        component['theData'] = {};
        edit();
      };
      run(() => component.onAddGroup(0));
      expect(component.parameters().length).toBe(1);
      run(() => component.onLevelJoinChanged({ containerOid: 0, join: 'OR' }));
      run(() => component.onRemoveCriterion(dataCriterion(1)));
      run(() => component.onUngroup(dataCriterion(1)));
      run(() => component.onMoveCriterion({ parameter: dataCriterion(1), containerOid: 0, before: null } as never));
      run(() => component.onRenameGroup({ group: dataCriterion(1), name: 'X' }));
      expect(component.parameters()).toEqual([]);
      component['theData'] = {};
      expect(typeof component['joinForNew'](0)).toBe('string');
    });

    it('renames only the matching group and replaces only the edited criterion', () => {
      const group: ReporTrackReportParameter = { OID: 9, ParameterType: ParameterType.ParameterGroup, DisplayName: 'Old', ContainerParameterOID: 0 };
      component['setParameters']([group, dataCriterion(1)]);
      component.onRenameGroup({ group: component.parameters().find((p) => p.OID === 9), name: 'New' });
      expect(component.parameters().find((p) => p.OID === 1)?.DisplayName).toBe('Field 1');

      const [first, second] = [dataCriterion(1), dataCriterion(2)];
      component['theData'] = { Parameters: [first, second] };
      component['upsertParameter'](first, { ...first, DisplayName: 'Edited' });
      expect(component.parameters().find((p) => p.OID === 1)?.DisplayName).toBe('Edited');
      expect(component.parameters().find((p) => p.OID === 2)?.DisplayName).toBe('Field 2');
    });

    it('adds a saved criterion to a definition without a source list', () => {
      component['theData'] = { Parameters: [] };
      component['onCriterionSaved'](null, { parameter: dataCriterion(1) } as never);
      expect(component['theData'].DataSources).toEqual([]);
      expect(component.parameters().length).toBe(1);
    });

    it('compiles straight away for a definition without criteria, and prompts an unnamed one', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const viewer = spyOn<any>(component, 'openCompileViewer').and.stub();
      component['askRuntimeCriteria']({} as never, 'pdf' as never);
      expect(viewer).toHaveBeenCalled();

      component['askRuntimeCriteria']({ Parameters: [{ OID: 1, PromptForValues: true }] } as never, 'pdf' as never);
      expect(lastModal()).toBe(RuntimeCriteriaModalComponent);
      expect(lastInitialState()['name']).toBe('');
    });

    it('offers a zero preview count when the definition has none', () => {
      confirmReport();
      component['theData'] = { ...component['theData'], PreviewSampleSize: undefined, ReportItems: fieldItems };
      component.requestPreview();
      expect(lastModal()).toBe(PreviewCountModalComponent);
      expect(lastInitialState()['current']).toBe(0);
    });

    it('refreshes the associated view name of an unnamed definition', () => {
      component['theData'] = {};
      reportingService.getReportDefinition.calls.reset();
      component['refreshAssociatedViewName']();
      expect(reportingService.getReportDefinition).toHaveBeenCalledWith('', true);
    });

    it('uses the default "later release" detail for a stubbed action', () => {
      component['notAvailable']('Print');
      expect(toast.genericToast).toHaveBeenCalledWith(
        'Print is not available in this release.',
        'This action will be enabled in a later release.',
        'warning'
      );
    });

    it('refuses to save a definition without a detail field', () => {
      confirmReport();
      component['theData'] = { ...component['theData'], ReportItems: [] };
      editorService.save.calls.reset();
      component.saveForm(false);
      expect(toast.ErrorToast).toHaveBeenCalledWith(
        'Unable to save the report',
        'The report must contain at least one field. Operation aborted.'
      );
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('saves in place when a rename is staged on a definition without an OID', () => {
      confirmReport();
      spyOn(component, 'afterSuccessfulSave');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      spyOn<any>(component, 'loadDefinition');
      spyOrReset(component['location'], 'replaceState').and.stub();
      component['theData'] = { ...component['theData'], OID: undefined, ReportItems: fieldItems };
      component['renameFrom'] = 'OLD';
      editorService.rename.calls.reset();
      component.saveForm(false);
      expect(editorService.rename).not.toHaveBeenCalled();
      expect(editorService.save).toHaveBeenCalled();
    });

    it('renames an unnamed, unsaved definition with empty defaults', () => {
      component['theData'] = {};
      component['renameFrom'] = 'OLD';
      editorService.rename.and.returnValue(of({ Validated: false, Message: 'No.' } as never));
      component['renameThenSave'](false, false);
      expect(editorService.rename).toHaveBeenCalledWith(0, 'OLD', '', false, true);
    });

    it('renames after save with a zero OID when neither the result nor the payload has one', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      spyOn<any>(component, 'completeSave').and.stub();
      component['pendingRename'] = { oldName: 'A', newName: 'B', confirmedViewDrop: false };
      editorService.rename.and.returnValue(of({ Renamed: false } as never));
      component['renameAfterSave']({} as never, { OID: 0 } as never, false, 'Modify' as never);
      expect(editorService.rename).toHaveBeenCalledWith(0, 'A', 'B', false, false);
    });

    it('builds the surfaced values with empty defaults', () => {
      component['theData'] = {};
      component['theForm'].patchValue({ Name: null, FriendlyName: null, Tracer: null, Comments: null }, { emitEvent: false });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      spyOn<any>(component, 'prepCommentForSave').and.returnValue(undefined);
      expect(component['surfacedValues']()).toEqual({ Name: '', FriendlyName: '', Tracer: '', Comments: '' });
    });

    it('flags the list stale after the first save of a definition with no identity yet', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      spyOn<any>(component, 'afterAccessLoggedSave').and.stub();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      spyOn<any>(component, 'updateIdentity').and.stub();
      spyOn(component, 'afterSuccessfulSave');
      component['theData'] = {};
      reportingService.markReportDocumentListStale.calls.reset();
      component['completeSave']({} as never, { OID: 0 } as never, false, false, 'Add' as never);
      expect(reportingService.markReportDocumentListStale).toHaveBeenCalled();
    });
  });
});
