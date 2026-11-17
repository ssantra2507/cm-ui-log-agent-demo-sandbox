import { FunctionLinksPanelComponent } from './components/function-links-panel/function-links-panel.component';
import { ChangeDetectorRef, Component, ElementRef, signal, WritableSignal, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, fakeAsync, flush, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { AccessLogService, AuthenticationService, CoreService, LockingService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { ScheduleReportComponent } from '../indicator-landing/schedule-report/schedule-report.component';
import { ReportDefinitionEditorService } from '../report-definition-editor/services/report-definition-editor.service';
import { DataSourceLookupModalComponent } from '../report-definition-editor/components/data-source-lookup-modal/data-source-lookup-modal.component';
import { CollectionModalComponent } from '../report-definition-editor/components/formula-library-panel/components/collection-modal/collection-modal.component';
import { ReportItemType } from '../report-definition-editor/services/report-canvas-data';
import { AddFieldChoice } from '../report-definition-editor/components/report-canvas/components/field-navigator/field-navigator.component';
import { DocumentDefinitionEditorComponent, DocumentDefinitionEditorPillState } from './document-definition-editor.component';
import { DocumentDefinitionEditorService } from './services/document-definition-editor.service';
import { RichEditBridge } from './services/rich-edit-bridge';
import { DocumentOpenPasswordStore } from './services/document-open-password.store';
import { addDataField, detailsSection, DOCUMENT_SPECIAL_FIELDS, hasAnyDocumentField } from './services/document-items';
import { wordFieldCode } from './services/date-time-formats';
import { COLLECTION_LISTING_REFUSAL, DATA_FIELD_HEADER_REFUSAL, DEFINITION_MODE, DocumentStyle, FORMULA_FIELD_HEADER_REFUSAL } from './services/document-type';
import { HttpErrorResponse } from '@angular/common/http';
import { DocumentDefinitionEditorTestIds } from './document-definition-editor.testids';
import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { SqlDataType } from '../report-definition-editor/services/canvas-rules';
import {
  DocumentEpisodesChoice,
  DocumentEpisodesModalComponent,
} from './components/document-episodes-modal/document-episodes-modal.component';
import { FORMULA_DELETE_FAILED_MESSAGE, FORMULA_LOCKED_MESSAGE } from '../report-definition-editor/services/formula-rules';
import { AccessLogAction } from 'projects/cm-midas-api/model/accessLogAction';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';

/** Stub for ScheduleReportComponent to avoid its deep service chain.
 *  Selector must match the real component's selector ('schedule-report') so that
 *  viewChild<ScheduleReportComponent>('scheduleReport') resolves to this instance. */
@Component({ selector: 'schedule-report', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class ScheduleReportStubComponent {
  public isSchedulePanelValid(): boolean { return true; }
  public markScheduleTouched(): void {}
  public onScheduleGraph(): void {}
  private readonly _scheduledSubject = new Subject<void>();
  public readonly scheduled = {
    subscribe: (cb: () => void) => this._scheduledSubject.subscribe(cb),
  };
  /** Fires the scheduled output — call from tests to simulate a successful schedule save. */
  public fireScheduled(): void { this._scheduledSubject.next(); }
}

/**
 * Scope: name gate, right rail, data sources, readOnly guards, computeds, insert-field flow and save gating.
 * Not covered: loadDocument/applyDocument, pill restore, rename, Export/Generate, prompts, protection, Save As, conflict dialogs.
 */
describe('DocumentDefinitionEditorComponent (17.18, legacy ReporTrack.vb Word mode)', () => {
  let component: DocumentDefinitionEditorComponent;
  let fixture: ComponentFixture<DocumentDefinitionEditorComponent>;
  let editorService: jasmine.SpyObj<DocumentDefinitionEditorService>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let bridge: {
    ready: WritableSignal<boolean>;
    isProtected: WritableSignal<boolean>;
    changes: WritableSignal<number>;
    request: jasmine.Spy;
    attach: jasmine.Spy;
    hello: jasmine.Spy;
    detach: jasmine.Spy;
  };
  let toast: { ErrorToast: jasmine.Spy; genericToast: jasmine.Spy; successToast: jasmine.Spy };
  let mockParamMap: { get: (key: string) => string | null };

  // Root singletons outlive a TestBed teardown, so spy once and reset on later tests.
  const spyOrReset = (obj: object, method: string): jasmine.Spy => {
    const existing = (obj as Record<string, jasmine.Func>)[method];
    const spy = jasmine.isSpy(existing) ? (existing as jasmine.Spy) : spyOn(obj as never, method as never);
    spy.calls.reset();
    return spy;
  };

  const modalRef = (content: Record<string, unknown> = {}) => ({
    content,
    onHidden: new Subject<void>(),
    onHide: new Subject<void>(),
  });

  /** The next modal answers `value` when it closes. */
  const answer = (value?: string) => {
    const ref = modalRef(value === undefined ? {} : { value });
    modalService.show.and.returnValue(ref as never);
    return ref;
  };

  /** The next modal exposes `emitter` under `key` on its content. */
  const emitting = <T>(key: string) => {
    const emitter = new Subject<T>();
    modalService.show.and.returnValue(modalRef({ [key]: emitter }) as never);
    return emitter;
  };

  const lastModal = (): unknown => modalService.show.calls.mostRecent().args[0];
  const lastInitialState = (): Record<string, unknown> =>
    (modalService.show.calls.mostRecent().args[1] as unknown as { initialState: Record<string, unknown> }).initialState;
  const lastMessage = (): unknown => lastInitialState()['message'];

  const patientDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };
  const encounterDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Encounter', DisplayName: 'Encounter' };

  const confirmDoc = (name = 'My Doc', type = '2'): void => {
    component.typeValue.set(type);
    component['theForm'].controls.Name.setValue(name);
    component.confirmName();
  };

  const addSource = (ds: ReporTrackDataSource): void => component['addSources']([ds]);

  /** Puts one Details data item on `theData` directly — the field guard's "has a field" case, without going
   *  through `onFieldChosen`'s editor round trip. */
  const addSqlDetailField = (name = 'Last Name'): void => {
    const details = detailsSection(component['theData']);
    component['theData'] = {
      ...component['theData'],
      ReportItems: [
        ...component['theData'].ReportItems,
        { OID: -9, Type: ReportItemType.SqlDataField, DisplayName: name, ContainerReportItemOID: details.OID },
      ],
    };
  };

  const fieldChoice = (displayName = 'Last Name'): Extract<AddFieldChoice, { kind: 'field' }> => ({
    kind: 'field',
    sourceData: ['CSQL.Patient.LASTNAME'],
    displayName,
    lastField: { DisplayName: displayName } as never,
    hasMethod: false,
    sourcePath: [patientDs],
  });

  const formulaChoice = (): AddFieldChoice => ({ kind: 'formula', formula: { OID: 7, DisplayName: 'Age' } as never });

  beforeEach(async () => {
    mockParamMap = { get: () => null };

    const authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity'],
      { cmFunctions: { getEditFromView: jasmine.createSpy().and.returnValue('RPTRK') }, loggedIn: true, loggingOut: false }
    );
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({ AuthFunctionsObj: {}, WorklistFunctionsObj: {} } as never);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'clearNonPatient']);

    reportingService = jasmine.createSpyObj('ReportingService', [
      'markReportDocumentListStale',
      'getDataSourceTree',
      'getAvailableFormulas',
      'getColumnCollections',
      'getFormula',
      'primeDocumentFunctionLookup',
      'resolveDocumentFunction',
      'renameDocumentDefinition',
      'releaseReporTrackLock',
      'getDocumentDefinitionPrint',
    ]);
    (reportingService as unknown as { reportDocumentListDirty: WritableSignal<boolean> }).reportDocumentListDirty = signal(false);
    reportingService.getDataSourceTree.and.returnValue(of(null));
    reportingService.getAvailableFormulas.and.returnValue(of([]));
    reportingService.getColumnCollections.and.returnValue(of([]));
    reportingService.getFormula.and.returnValue(of(null));
    reportingService.primeDocumentFunctionLookup.and.returnValue(of(true));
    reportingService.releaseReporTrackLock.and.returnValue(of(true));

    editorService = jasmine.createSpyObj('DocumentDefinitionEditorService', ['load', 'body', 'wordFields', 'save', 'isNameUnique']);
    editorService.isNameUnique.and.returnValue(of(true));
    editorService.body.and.returnValue(of({ DocxBase64: 'QQ==' } as never));
    editorService.wordFields.and.returnValue(of({ KeyFields: [], DefaultFields: [] } as never));
    editorService.load.and.returnValue(of(null));
    editorService.save.and.returnValue(of({ Saved: true, OID: 77, ConcurrencyToken: 'tok' } as never));

    bridge = {
      ready: signal(false),
      isProtected: signal(false),
      changes: signal(0),
      request: jasmine.createSpy('request').and.resolveTo({ type: 'rtd:inserted', v: 1 }),
      attach: jasmine.createSpy('attach'),
      hello: jasmine.createSpy('hello'),
      detach: jasmine.createSpy('detach'),
    };

    const router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/reporting/document-definition-editor/RPTRK',
    });

    const coreService = jasmine.createSpyObj(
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

    const openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getOpenItems', 'setItemIsDirty', 'handleDirtyStatus', 'getStoredData', 'saveDataToSessionStorage',
        'setItemDescription', 'removeItem', 'getItem', 'getItemIndexByProp', 'getItemList',
        'getItemProp', 'getPreviousAvailablePill', 'getTraversalIndex', 'registerItem', 'selectItem',
        'setItemKey', 'setItemName', 'setItemRoute', 'markTraversal', 'cameFromWorklist',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, loadAction: null }
    );
    openItemsService.getItem.and.returnValue({ componentKey: 'RPTRK|DOC|NEW', name: '', route: '' } as never);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);
    openItemsService.getTraversalIndex.and.returnValue(-1);

    const accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);
    const loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });
    const toastService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError', 'successToast', 'ErrorToast', 'genericToast']);
    const sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      ['setCommentSidebarStatus', 'setDocumentSidebarStatus', 'getCommentSidebarStatus', 'getDocumentSidebarStatus', 'setDocumentDetails', 'setScheduleSidebarStatus'],
      { showCommentSidebar: new BehaviorSubject(false), scheduleCloseRequest$: new Subject() }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

    const documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    await TestBed.configureTestingModule({
      imports: [DocumentDefinitionEditorComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: mockParamMap }, url: new Subject() } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']) },
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show'], { onHide: new Subject(), onHidden: new Subject() }) },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']) },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']) },
        { provide: FieldRulesService, useValue: null },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: DocumentDefinitionEditorService, useValue: editorService },
        { provide: ReportDefinitionEditorService, useValue: jasmine.createSpyObj('ReportDefinitionEditorService', ['isNameUnique']) },
        { provide: ReportingService, useValue: reportingService },
        { provide: MenuService, useValue: jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']) },
        { provide: DocumentService, useValue: documentService },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
    })
      .overrideComponent(DocumentDefinitionEditorComponent, {
        remove: { imports: [ScheduleReportComponent], providers: [RichEditBridge] },
        add: { imports: [ScheduleReportStubComponent], providers: [{ provide: RichEditBridge, useValue: bridge }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DocumentDefinitionEditorComponent);
    component = fixture.componentInstance;

    // Module-level providers win over TestBed-level ones for these tokens, so spy on the instances the component resolved.
    modalService = component['modalService'] as jasmine.SpyObj<BsModalService>;
    spyOrReset(modalService, 'show').and.callFake(() => modalRef() as never);

    const accessLog = component['accesslogService'] as jasmine.SpyObj<AccessLogService>;
    spyOrReset(accessLog, 'setAccessLogAction').and.callFake(
      (action: unknown, _id: unknown, log: object) => ({ ...(log ?? {}), Action: action }) as never
    );
    spyOrReset(accessLog, 'addAuditLog').and.returnValue(of(null));

    const realToast = component['toastService'];
    toast = {
      ErrorToast: spyOrReset(realToast, 'ErrorToast').and.stub(),
      genericToast: spyOrReset(realToast, 'genericToast').and.stub(),
      successToast: spyOrReset(realToast, 'successToast').and.stub(),
    };

    // Empty route name -> startNewDocument; only the name gate renders.
    fixture.detectChanges();
  });

  describe('initial state', () => {
    it('starts an unconfirmed document with the name gate showing and the rail closed', () => {
      expect(component).toBeTruthy();
      expect(component.confirmed()).toBeFalse();
      expect(component.activePanel()).toBeNull();
      expect(component.readOnly()).toBeFalse();
      expect(component.typeValue()).toBe('2');
      expect(component.documentStyle()).toBe(DocumentStyle.WordDocument);
    });

    it('clears the patient context on init (CF-030)', () => {
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(patientService.clearNonPatient).toHaveBeenCalled();
    });
  });

  describe('name gate (confirmName)', () => {
    it('rejects a blank name without a server round trip', () => {
      component.confirmName();
      expect(component.nameFieldError()).toBe('You must make an entry in the Document Name field.');
      expect(component.submittedInvalid).toBeTrue();
      expect(editorService.isNameUnique).not.toHaveBeenCalled();
      expect(component.activePanel()).toBeNull();
    });

    it('reports a collision, stays unconfirmed and opens no panel', () => {
      editorService.isNameUnique.and.returnValue(of(false));
      component['theForm'].controls.Name.setValue('Taken');
      component.confirmName();
      expect(component.confirmed()).toBeFalse();
      expect(component.nameFieldError()).toBe('TAKEN already exists.  Enter a different name.');
      expect(component.checkingName()).toBeFalse();
      expect(component.activePanel()).toBeNull();
    });

    it('confirms a unique name, opens the dataSources rail panel and writes the entry log once', () => {
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callThrough();
      confirmDoc('My Doc');
      expect(editorService.isNameUnique).toHaveBeenCalledWith('MY_DOC', 0, 'New ReporTrack Document');
      expect(component.confirmed()).toBeTrue();
      expect(component['theData'].Name).toBe('MY_DOC');
      expect(component.documentName()).toBe('MY_DOC');
      expect(component.activePanel()).toBe('dataSources');
      expect(component['theForm'].dirty).toBeTrue();
      expect(accessLogAddSpy).toHaveBeenCalledTimes(1);
      expect(editorService.body).toHaveBeenCalledWith('MY_DOC', DocumentStyle.WordDocument);
    });

    it('does not write a second entry log when one already exists', () => {
      const log = spyOn(component, 'accessLogAdd');
      component['AccessLogID'] = 99;
      confirmDoc();
      expect(log).not.toHaveBeenCalled();
      expect(component.activePanel()).toBe('dataSources');
    });

    it('strips trailing underscores before the uniqueness check', () => {
      confirmDoc('abc_');
      expect(editorService.isNameUnique).toHaveBeenCalledWith('ABC', 0, 'New ReporTrack Document');
    });

    it('takes the chosen document type', () => {
      component.onTypeChanged(new CustomEvent('x', { detail: '5' }));
      confirmDoc('Listing', '5');
      expect(component.documentStyle()).toBe(DocumentStyle.WordListing);
      expect(component.typeLabel()).toBe('Word listing (directory)');
      expect(component['theData'].ReportStyle).toBe(DocumentStyle.WordListing);
    });

    it('onTypeChanged falls back to Word Document without a detail', () => {
      component.onTypeChanged(new CustomEvent('x'));
      expect(component.typeValue()).toBe('2');
    });

    it('is a no-op while a check is in flight or once already confirmed', () => {
      component['theForm'].controls.Name.setValue('Doc');
      component.checkingName.set(true);
      component.confirmName();
      expect(editorService.isNameUnique).not.toHaveBeenCalled();
      component.checkingName.set(false);
      component.confirmed.set(true);
      component.confirmName();
      expect(editorService.isNameUnique).not.toHaveBeenCalled();
    });

    it('reports a failed uniqueness check', () => {
      editorService.isNameUnique.and.returnValue(throwError(() => new Error('boom')));
      component['theForm'].controls.Name.setValue('Doc');
      component.confirmName();
      expect(component.nameFieldError()).toBe('Unable to verify the document name. Please try again.');
      expect(component.checkingName()).toBeFalse();
      expect(component.confirmed()).toBeFalse();
    });

    it('reports a failed body fetch after confirming', () => {
      editorService.body.and.returnValue(throwError(() => ({ error: 'no template' })));
      confirmDoc();
      expect(component.confirmed()).toBeTrue();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to create the document body', 'no template');
    });

    it('typing a name normalises it, tracks the remaining length and clears a gate error', () => {
      component.confirmName();
      expect(component.nameFieldError()).not.toBe('');
      component['theForm'].controls.Name.setValue('ab c');
      expect(component.nameValue()).toBe('AB_C');
      expect(component.nameRemaining()).toBe(component.nameMaxLength - 4);
      expect(component.nameGateError()).toBe('');
    });

    it('shows the form validation message only once the control is touched', () => {
      expect(component.nameFieldError()).toBe('');
      component['theForm'].controls.Name.setValue('');
      component['theForm'].controls.Name.markAsTouched();
      expect(component.nameFieldError()).not.toBe('');
    });
  });

  describe('right rail (togglePanel / closePanel)', () => {
    it('togglePanel claims the rail and a repeat click closes it', () => {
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

    it('claims the page rail for every panel except Fields (inline)', () => {
      const status = spyOrReset(component['sidebarCommentService'], 'setScheduleSidebarStatus');
      component.togglePanel('dataSources');
      expect(status).toHaveBeenCalledWith(true);
      status.calls.reset();
      component.toggleFields();
      expect(status).not.toHaveBeenCalled();
      expect(component.activePanel()).toBe('dataSources');
    });

    it('closePanel clears the schedule snapshot, releases the rail and persists the pill', () => {
      const status = spyOrReset(component['sidebarCommentService'], 'setScheduleSidebarStatus');
      component.togglePanel('dataSources');
      const save = spyOn(component, 'saveDataToSessionStorage');
      component.scheduleDefinition.set({ Name: 'X' } as never);
      component.scheduleDocuments.set([{ Report: { Name: 'X' } } as never]);
      component.closePanel();
      expect(component.activePanel()).toBeNull();
      expect(component.scheduleDefinition()).toBeNull();
      // Left set, this is exactly what leaks a prior document's schedule data into the next pill that
      // reopens Schedule and doesn't recompute it (see the pill-restore test below).
      expect(component.scheduleDocuments()).toEqual([]);
      expect(status).toHaveBeenCalledWith(false);
      expect(save).toHaveBeenCalledTimes(1);
    });

    describe('schedule drawer state', () => {
      const stub = (key: string, value: unknown): void => {
        (component as unknown as Record<string, unknown>)[key] = () => value;
      };

      beforeEach(async () => {
        confirmDoc();
        addSource(patientDs);
        addSqlDetailField();
        component['theData'] = { ...component['theData'], OID: 1 }; // Saved — Schedule now enables.
        await component.openSchedule();
      });

      // Closing the drawer captures its inputs and criteria snapshot for the pill — the gap that let a
      // document's in-progress schedule inputs (dates, recipients) vanish on a pill switch, unlike every
      // other rail panel.
      it('captures the drawer state on close', () => {
        stub('scheduleReportRef', {
          getStateForStorage: () => ({ recipients: ['A'] }),
          buildCriteriaSnapshot: () => ({ name: 'X' }),
        });
        expect(component['getDataToStore']().scheduleState).toEqual({ recipients: ['A'] } as never);
        component.closePanel();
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
        component.closePanel();
        expect(component.activePanel()).toBeNull();
        expect(component.pendingScheduleStateForTemplate()).toBeNull();
      });
    });

    it('closePanel with nothing open does not persist the pill', () => {
      const save = spyOn(component, 'saveDataToSessionStorage');
      component.closePanel();
      expect(component.activePanel()).toBeNull();
      expect(save).not.toHaveBeenCalled();
    });

    it('loads the formula library for the formulas and fields panels only', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      component.togglePanel('recordSelection');
      expect(load).not.toHaveBeenCalled();
      component.togglePanel('formulas');
      component.toggleFields();
      expect(load).toHaveBeenCalledTimes(2);
    });

    it('primes the function lookup once when Function links first opens', () => {
      component.togglePanel('functionLinks');
      expect(reportingService.primeDocumentFunctionLookup).toHaveBeenCalledTimes(1);
      expect(component.functionLookupsPrimed()).toBeTrue();
      component.togglePanel('recordSelection');
      component.togglePanel('functionLinks');
      expect(reportingService.primeDocumentFunctionLookup).toHaveBeenCalledTimes(1);
    });

    it('reports a failed function lookup prime', () => {
      reportingService.primeDocumentFunctionLookup.and.returnValue(throwError(() => ({ error: 'down' })));
      component.togglePanel('functionLinks');
      expect(component.functionLookupsPrimed()).toBeFalse();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to load the function list', 'down');
    });

    it('getDataToStore captures the open panel so a pill reopen can restore it', () => {
      expect(component['getDataToStore']().activePanel).toBeNull();
      component.togglePanel('recordSelection');
      expect(component['getDataToStore']().activePanel).toBe('recordSelection');
    });

    it('the Favorites star close request releases the rail', () => {
      component.togglePanel('dataSources');
      const sidebar = component['sidebarCommentService'] as unknown as { requestCloseScheduleSidebar?: () => void; scheduleCloseRequest$: Subject<void> };
      if (typeof sidebar.requestCloseScheduleSidebar === 'function') {
        sidebar.requestCloseScheduleSidebar();
      } else {
        sidebar.scheduleCloseRequest$.next();
      }
      expect(component.activePanel()).toBeNull();
    });

    it('openSchedule is blocked until confirmed with a source, a field, and the document is saved', async () => {
      await component.openSchedule();
      expect(component.activePanel()).toBeNull();
      confirmDoc();
      component.closePanel();
      await component.openSchedule();
      expect(component.activePanel()).toBeNull();
      addSource(patientDs);
      component.closePanel();
      await component.openSchedule();
      expect(component.activePanel()).toBeNull();
      addSqlDetailField();
      component.closePanel();
      await component.openSchedule();
      expect(component.activePanel()).toBeNull();
      component['theData'] = { ...component['theData'], OID: 1 }; // Saved — Schedule now enables.
      await component.openSchedule();
      expect(component.activePanel()).toBe('schedule');
      expect(component.scheduleDefinition()).not.toBeNull();
      await component.openSchedule();
      expect(component.activePanel()).toBeNull();
    });
  });

  describe('inline Fields panel (toggleFields / closeFields)', () => {
    // Opens Fields, loads formulas and persists; a second call closes and persists again.
    it('toggleFields opens then closes the inline panel, persisting each change', () => {
      const load = spyOn(component, 'loadFormulaLibrary');
      const save = spyOn(component, 'saveDataToSessionStorage');
      component.toggleFields();
      expect(component.fieldsOpen()).toBeTrue();
      expect(load).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenCalledTimes(1);
      component.toggleFields();
      expect(component.fieldsOpen()).toBeFalse();
      expect(load).toHaveBeenCalledTimes(1);
      expect(save).toHaveBeenCalledTimes(2);
    });

    // Closing an already closed panel does nothing.
    it('closeFields is a no-op when Fields is closed', () => {
      const save = spyOn(component, 'saveDataToSessionStorage');
      component.closeFields();
      expect(component.fieldsOpen()).toBeFalse();
      expect(save).not.toHaveBeenCalled();
    });

    // Fields and a rail panel stay open together.
    it('Fields does not displace the open rail panel, and closing the rail leaves Fields open', () => {
      component.togglePanel('dataSources');
      component.toggleFields();
      expect(component.activePanel()).toBe('dataSources');
      expect(component.fieldsOpen()).toBeTrue();
      component.closePanel();
      expect(component.fieldsOpen()).toBeTrue();
    });

    // Fields state is part of the pill snapshot.
    it('getDataToStore captures the Fields open state', () => {
      expect(component['getDataToStore']().fieldsOpen).toBeFalse();
      component.toggleFields();
      expect(component['getDataToStore']().fieldsOpen).toBeTrue();
    });

    // A second added source keeps both panels open.
    it('adding another source keeps the data sources panel and Fields open', () => {
      confirmDoc();
      const first = emitting('added');
      component.openDataSourceLookup();
      first.next({ dataSource: patientDs, includeModules: true, includeDictionaries: false });
      const second = emitting('added');
      component.openDataSourceLookup();
      second.next({ dataSource: encounterDs, includeModules: true, includeDictionaries: false });
      expect(component.sources().length).toBe(2);
      expect(component.activePanel()).toBe('dataSources');
      expect(component.fieldsOpen()).toBeTrue();
    });
  });

  describe('base-class hooks', () => {
    // Every surfaced control maps to the Definition section.
    it('getTabReferences maps each surfaced control', () => {
      const refs = component['getTabReferences']();
      expect(Object.keys(refs.ByField)).toEqual(['Name', 'FriendlyName', 'Tracer', 'Comments']);
    });

    // Name is required and length-capped.
    it('getReactiveForm builds a required Name control', () => {
      const form = component['getReactiveForm']();
      form.controls['Name'].setValue('');
      expect(form.controls['Name'].hasError('required')).toBeTrue();
      form.controls['Name'].setValue('x'.repeat(500));
      expect(form.controls['Name'].hasError('maxlength')).toBeTrue();
    });

    // cleanUpForm leaves the definition untouched.
    it('cleanUpForm does not change theData', () => {
      const before = component['theData'];
      component['cleanUpForm']();
      expect(component['theData']).toBe(before);
    });

    // Cancel delegates to the base cancel path.
    it('onCancel runs cancelForm with the form, data and access log', () => {
      const cancel = spyOn(component as never, 'cancelForm').and.stub() as unknown as jasmine.Spy;
      component.onCancel();
      expect(cancel).toHaveBeenCalledWith(component['theForm'], component['theData'], component['accessLog']);
    });
  });

  describe('computed signals', () => {
    it('hasSources follows the source list', () => {
      expect(component.hasSources()).toBeFalse();
      component.sources.set([patientDs]);
      expect(component.hasSources()).toBeTrue();
    });

    it('outputDisabled is true unless confirmed AND at least one source', () => {
      expect(component.outputDisabled()).toBeTrue();
      component.sources.set([patientDs]);
      expect(component.outputDisabled()).toBeTrue();
      component.confirmed.set(true);
      expect(component.outputDisabled()).toBeFalse();
      component.sources.set([]);
      expect(component.outputDisabled()).toBeTrue();
    });

    it('outputDisabled clears once a confirmed document gets a source', () => {
      confirmDoc();
      expect(component.outputDisabled()).toBeTrue();
      addSource(patientDs);
      expect(component.outputDisabled()).toBeFalse();
    });

    it('typeLabel is empty for a non-document style and named for each document style', () => {
      component.documentStyle.set(0);
      expect(component.typeLabel()).toBe('');
      component.documentStyle.set(DocumentStyle.WordEnvelope);
      expect(component.typeLabel()).toBe('Envelope');
      component.documentStyle.set(DocumentStyle.WordLabels);
      expect(component.typeLabel()).toBe('Labels');
    });

    it('visibility follows the document style', () => {
      component.documentStyle.set(DocumentStyle.WordListing);
      expect(component.visibility().refuseCollections).toBeTrue();
      component.documentStyle.set(DocumentStyle.WordEnvelope);
      expect(component.visibility().warnCollections).toBeTrue();
      expect(component.visibility().envelopeOptions).toBeTrue();
    });

    it('generateMenuItems uses the style labels, falling back to Word Document', () => {
      component.documentStyle.set(DocumentStyle.WordLabels);
      expect(component.generateMenuItems().map((i) => i.text)).toEqual(['Labels', 'Labels definition']);
      component.documentStyle.set(99);
      expect(component.generateMenuItems().map((i) => i.text)).toEqual(['Word Document', 'Word Document definition']);
    });

    it('lockedSources, functionCount and scheduleFunctionList derive from the linked functions', () => {
      component.functions.set([
        { FunctionName: 'Patient Letter', FunctionCode: 'PL', PrimaryDataSource: ' CSQL.Patient ' },
        { FunctionName: 'Plain', PrimaryDataSource: '' },
      ] as never);
      expect(component.functionCount()).toBe(2);
      expect([...component.lockedSources()]).toEqual(['CSQL.Patient']);
      expect(component.scheduleFunctionList()).toEqual([
        { key: 'PL', text: 'Patient Letter' },
        { key: 'Plain', text: 'Plain' },
      ]);
    });
  });

  describe('openDataSourceLookup', () => {
    beforeEach(() => confirmDoc());

    it('is a no-op when read-only', () => {
      component.readOnly.set(true);
      component.openDataSourceLookup();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('opens the lookup dialog with the include flags', () => {
      emitting('added');
      component.openDataSourceLookup();
      expect(lastModal()).toBe(DataSourceLookupModalComponent);
      expect(lastInitialState()).toEqual({ includeModules: true, includeDictionaries: false });
    });

    it('opens the Fields panel after a source is added', () => {
      expect(component.activePanel()).toBe('dataSources');
      const added = emitting('added');
      component.openDataSourceLookup();
      added.next({ dataSource: patientDs, includeModules: false, includeDictionaries: true });
      expect(component.sources().length).toBe(1);
      expect(component.fieldsOpen()).toBeTrue();
      expect(component.activePanel()).toBe('dataSources');
      expect(component['includeModules']).toBeFalse();
      expect(component['includeDictionaries']).toBeTrue();
    });

    it('loads the formula library for the sources when Fields opens', () => {
      const added = emitting('added');
      component.openDataSourceLookup();
      added.next({ dataSource: patientDs, includeModules: true, includeDictionaries: false });
      expect(reportingService.getAvailableFormulas).toHaveBeenCalledWith(['CSQL.Patient'], true);
    });

    it('does not re-toggle Fields (and so does not close it) when it is already open', () => {
      component.fieldsOpen.set(true);
      const toggle = spyOn(component, 'toggleFields').and.callThrough();
      const added = emitting('added');
      component.openDataSourceLookup();
      added.next({ dataSource: patientDs, includeModules: true, includeDictionaries: false });
      expect(toggle).not.toHaveBeenCalled();
      expect(component.fieldsOpen()).toBeTrue();
    });

    it('still lands on Fields when the chosen source is a duplicate', () => {
      addSource(patientDs);
      component.closePanel();
      const added = emitting('added');
      component.openDataSourceLookup();
      added.next({ dataSource: { ...patientDs }, includeModules: true, includeDictionaries: false });
      expect(component.sources().length).toBe(1);
      expect(component.fieldsOpen()).toBeTrue();
    });

    it('a dialog without an added emitter changes nothing', () => {
      modalService.show.and.returnValue({ content: {} } as never);
      component.openDataSourceLookup();
      expect(component.activePanel()).toBe('dataSources');
    });
  });

  describe('addSources (dedupe)', () => {
    beforeEach(() => confirmDoc());

    it('adds a source once and drops a repeat in the same call', () => {
      component['addSources']([patientDs, { ...patientDs }]);
      expect(component.sources().length).toBe(1);
      expect(component['theData'].DataSources.length).toBe(1);
    });

    it('drops a repeat across calls without marking the definition changed', () => {
      addSource(patientDs);
      const changed = spyOn(component, 'markDefinitionChanged');
      addSource({ ...patientDs });
      expect(component.sources().length).toBe(1);
      expect(changed).not.toHaveBeenCalled();
    });

    it('treats the same table in another schema as a different source', () => {
      addSource(patientDs);
      addSource({ ...patientDs, SQLSchema: 'OTHER' });
      expect(component.sources().length).toBe(2);
    });

    it('ignores entries without a table name', () => {
      const changed = spyOn(component, 'markDefinitionChanged');
      component['addSources']([null, { SQLSchema: 'CSQL' } as never]);
      expect(component.sources().length).toBe(0);
      expect(changed).not.toHaveBeenCalled();
    });

    it('marks the definition changed and fetches the tree of a new source', () => {
      component['theForm'].markAsPristine();
      addSource(patientDs);
      expect(component['theForm'].dirty).toBeTrue();
      expect(reportingService.getDataSourceTree).toHaveBeenCalledWith('CSQL', 'Patient');
    });

    it('keeps a source that arrives with its fields as its own tree and does not refetch it', () => {
      addSource({ ...encounterDs, Fields: [{ DisplayName: 'Date' }] } as never);
      expect(component.sourceTreeList().length).toBe(1);
      expect(reportingService.getDataSourceTree).not.toHaveBeenCalled();
    });

    it('adds both ends of a batch', () => {
      component['addSources']([patientDs, encounterDs]);
      expect(component.sources().map((s) => s.SQLTableName)).toEqual(['Patient', 'Encounter']);
    });
  });

  describe('data source list edits', () => {
    beforeEach(() => {
      confirmDoc();
      addSource(patientDs);
      addSource(encounterDs);
    });

    it('onJoinToggled flips the join on the chosen source', () => {
      component.onJoinToggled(0);
      expect(component.sources()[0].JoinType).not.toBe('equi');
    });

    it('onRemoveDataSource removes a source with nothing blocking it', () => {
      component.onRemoveDataSource(0);
      expect(component.sources().map((s) => s.SQLTableName)).toEqual(['Encounter']);
    });

    it('onRemoveDataSource ignores a missing index', () => {
      component.onRemoveDataSource(9);
      expect(component.sources().length).toBe(2);
    });

    it('keeps a source that a linked function locks', () => {
      component.functions.set([{ FunctionName: 'F', PrimaryDataSource: 'CSQL.Patient' }] as never);
      component.onRemoveDataSource(0);
      expect(component.sources().length).toBe(2);
    });

    it('openLinks needs two sources and opens the links dialog with them', () => {
      component['theData'] = { ...component['theData'], DataSources: [patientDs] };
      component.openLinks();
      expect(modalService.show).not.toHaveBeenCalled();
      component['theData'] = { ...component['theData'], DataSources: [patientDs, encounterDs] };
      emitting('applied');
      component.openLinks();
      expect(modalService.show).toHaveBeenCalled();
    });
  });

  describe('formulas follow source changes while shown (legacy re-queries per open, FormulaLibrary.vb:703)', () => {
    let load: jasmine.Spy;

    beforeEach(() => {
      confirmDoc();
      addSource(patientDs);
      load = spyOn(component, 'loadFormulaLibrary');
    });

    it('reloads when a source is added with Fields open', () => {
      component.fieldsOpen.set(true);
      addSource(encounterDs);
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('reloads when a source is added with the Formulas panel open', () => {
      component.activePanel.set('formulas');
      addSource(encounterDs);
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('does not load when neither Fields nor Formulas is open', () => {
      addSource(encounterDs);
      expect(load).not.toHaveBeenCalled();
    });

    it('does not reload when the added source is already on the document', () => {
      component.fieldsOpen.set(true);
      addSource({ ...patientDs });
      expect(load).not.toHaveBeenCalled();
    });

    it('reloads when a source is removed with Fields open', () => {
      addSource(encounterDs);
      component.fieldsOpen.set(true);
      component.onRemoveDataSource(0);
      expect(component.sources().map((s) => s.SQLTableName)).toEqual(['Encounter']);
      expect(load).toHaveBeenCalledTimes(1);
    });
  });

  describe('readOnly guards', () => {
    beforeEach(() => {
      confirmDoc();
      addSource(patientDs);
      addSource(encounterDs);
      component.readOnly.set(true);
      modalService.show.calls.reset();
      bridge.request.calls.reset();
    });

    it('data source edits are no-ops', () => {
      component.openDataSourceLookup();
      component.onJoinToggled(0);
      component.onRemoveDataSource(0);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(component.sources().length).toBe(2);
      expect(component.sources()[0].JoinType).toBe('equi');
    });

    it('function link edits are no-ops', () => {
      component.functions.set([{ FunctionName: 'F' }] as never);
      component.onFunctionAdded({ functionName: 'G', termOid: 1 });
      component.onFunctionRemoved({ FunctionName: 'F' } as never);
      expect(reportingService.resolveDocumentFunction).not.toHaveBeenCalled();
      expect(component.functions().length).toBe(1);
    });

    it('formula edits are no-ops', () => {
      component.openFormulaBuilder(null);
      component.onDeleteFormula({ OID: 3 } as never);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('saveForm and saveAs do not save', async () => {
      await component.saveForm();
      await component.saveAs();
      expect(editorService.save).not.toHaveBeenCalled();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('field and special-field inserts never reach the editor', async () => {
      await component.onFieldChosen(fieldChoice());
      await component.onSpecialField(DOCUMENT_SPECIAL_FIELDS[0]);
      await component.insertPrompt({ promptNumber: 1, text: 'Ask' });
      expect(bridge.request).not.toHaveBeenCalled();
    });

    it('editor strip dialogs that need an editable document are blocked', async () => {
      await component.openHeaderFooter();
      await component.openUserPrompts();
      await component.openLabelOptions();
      await component.openEnvelopeOptions();
      expect(bridge.request).not.toHaveBeenCalled();
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  describe('insert-field flow (onFieldChosen)', () => {
    it('ignores choices that are not a field or a formula', async () => {
      confirmDoc();
      await component.onFieldChosen({ kind: 'text' });
      expect(bridge.request).not.toHaveBeenCalled();
    });

    it('inserts a data field, adds the label/data pair and its source path', async () => {
      confirmDoc();
      component['theForm'].markAsPristine();
      await component.onFieldChosen(fieldChoice());
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: jasmine.any(String), rejectInHeaderFooter: false });
      expect(hasAnyDocumentField(component['theData'])).toBeTrue();
      expect(component.sources().map((s) => s.SQLTableName)).toEqual(['Patient']);
      expect(component['theForm'].dirty).toBeTrue();
    });

    // Merge name prefixes the picked node, not the tree root (`FieldPicker.vb:649-655`).
    it('names the merge field after the source the field was picked from', async () => {
      confirmDoc();
      const auth: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Auth', DisplayName: 'Authorization' };
      const services: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'AuthSvc', DisplayName: 'Authorization Services' };
      const comments: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'AuthCmt', DisplayName: 'Authorization Comments' };
      await component.onFieldChosen({
        ...fieldChoice('(Authorization Services ID)'),
        sourceData: ['CSQL.AuthCmt.AUTHSVCID'],
        sourcePath: [auth, services, comments],
      });
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', {
        name: 'Authorization_Comments_Authorization_Services_ID',
        rejectInHeaderFooter: false,
      });
    });

    // Same field label from two sibling sources gives two distinct merge names.
    it('gives sibling sources distinct merge names for the same field label', async () => {
      confirmDoc();
      const params: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'AuthPrm', DisplayName: 'Authorization Parameters' };
      const comments: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'AuthCmt', DisplayName: 'Authorization Comments' };
      await component.onFieldChosen({ ...fieldChoice('(Authorization ID)'), sourceData: ['CSQL.AuthPrm.AUTHID'], sourcePath: [patientDs, params] });
      await component.onFieldChosen({ ...fieldChoice('(Authorization ID)'), sourceData: ['CSQL.AuthCmt.AUTHID'], sourcePath: [patientDs, comments] });
      const names = bridge.request.calls.allArgs().map((args) => (args[1] as { name: string }).name);
      expect(names).toEqual(['Authorization_Parameters_Authorization_ID', 'Authorization_Comments_Authorization_ID']);
    });

    // A ⚙ field option: stored on the data item, and legacy's suffix ends the merge name (`ReporTrack.vb:4163-4194`).
    it('stores a field option on the data item and suffixes the merge name', async () => {
      confirmDoc();
      await component.onFieldChosen({
        ...fieldChoice('Last Name'),
        sourcePath: undefined as never,
        rightClickCode: 'MIDS_NTH(\'CSQL.Patient.LNAME\',"1","","","")',
        rightClickSourceSchemaTable: 'CSQL.Owner',
      });
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: 'Last_Name_nth1', rejectInHeaderFooter: false });
      const data = (component['theData'].ReportItems ?? []).find((i) => i.RightClickCode);
      expect(data?.RightClickCode).toBe('MIDS_NTH(\'CSQL.Patient.LNAME\',"1","","","")');
      expect(data?.RightClickSourceSchemaTable).toBe('CSQL.Owner');
    });

    // No source path means no root prefix.
    it('uses the bare field name when the choice has no source path', async () => {
      confirmDoc();
      await component.onFieldChosen({ ...fieldChoice('Last Name'), sourcePath: undefined as never });
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: 'Last_Name', rejectInHeaderFooter: false });
    });

    // A non-Error rejection is stringified into the toast.
    it('reports a non-Error editor rejection as text', async () => {
      confirmDoc();
      bridge.request.and.returnValue(Promise.reject('offline'));
      await component.onFieldChosen(fieldChoice());
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to insert the field', 'offline');
    });

    // An empty rejection gives an empty toast detail.
    it('reports an empty editor rejection with blank detail', async () => {
      confirmDoc();
      bridge.request.and.returnValue(Promise.reject(undefined));
      await component.onFieldChosen(fieldChoice());
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to insert the field', '');
    });

    it('inserts a formula field into the definition', async () => {
      confirmDoc();
      await component.onFieldChosen(formulaChoice());
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: 'Age', rejectInHeaderFooter: false });
      expect(component['theData'].ReportItems.some((i) => i.DisplayName === 'Age')).toBeTrue();
    });

    it('a listing refuses a data field placed in a header/footer and leaves the definition alone', async () => {
      confirmDoc('Listing', '5');
      bridge.request.and.resolveTo({ type: 'rtd:rejected', v: 1 });
      await component.onFieldChosen(fieldChoice());
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: jasmine.any(String), rejectInHeaderFooter: true });
      expect(lastModal()).toBe(MessageComponent);
      expect(lastMessage()).toBe(DATA_FIELD_HEADER_REFUSAL);
      expect(hasAnyDocumentField(component['theData'])).toBeFalse();
      expect(component.sources().length).toBe(0);
    });

    it('a listing refuses a formula field in a header/footer with the formula wording', async () => {
      confirmDoc('Listing', '5');
      bridge.request.and.resolveTo({ type: 'rtd:rejected', v: 1 });
      await component.onFieldChosen(formulaChoice());
      expect(lastMessage()).toBe(FORMULA_FIELD_HEADER_REFUSAL);
      expect(hasAnyDocumentField(component['theData'])).toBeFalse();
    });

    it('a Word document does not ask the editor to reject header/footer data fields', async () => {
      confirmDoc('Doc', '2');
      await component.onFieldChosen(fieldChoice());
      expect(bridge.request.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ rejectInHeaderFooter: false }));
    });

    it('reports an editor failure and adds nothing', async () => {
      confirmDoc();
      bridge.request.and.rejectWith(new Error('boom'));
      await component.onFieldChosen(fieldChoice());
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to insert the field', 'boom');
      expect(hasAnyDocumentField(component['theData'])).toBeFalse();
    });

    it('a listing refuses a collection field outright without calling the editor', async () => {
      confirmDoc('Listing', '5');
      await component.onFieldChosen(fieldChoice('Notes_COL'));
      expect(lastMessage()).toBe(COLLECTION_LISTING_REFUSAL);
      expect(bridge.request).not.toHaveBeenCalled();
    });

    it('an envelope warns once about a collection field; Cancel aborts the insert', async () => {
      confirmDoc('Env', '3');
      const ref = answer('Cancel');
      const pending = component.onFieldChosen(fieldChoice('Notes_COL'));
      ref.onHidden.next();
      await pending;
      expect(bridge.request).not.toHaveBeenCalled();
      expect(component['collectionWarned']).toBeFalse();
    });

    it('an envelope inserts the collection field after OK and does not warn again', async () => {
      confirmDoc('Env', '3');
      const ref = answer('OK');
      const pending = component.onFieldChosen(fieldChoice('Notes_COL'));
      ref.onHidden.next();
      await pending;
      expect(bridge.request).toHaveBeenCalledTimes(1);
      expect(component['collectionWarned']).toBeTrue();

      modalService.show.calls.reset();
      await component.onFieldChosen(fieldChoice('Other_COL'));
      expect(bridge.request).toHaveBeenCalledTimes(2);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('a protected document stays untouched when the user declines to unprotect', async () => {
      confirmDoc();
      bridge.isProtected.set(true);
      const ref = answer('No');
      const pending = component.onFieldChosen(fieldChoice());
      ref.onHidden.next();
      await pending;
      expect(bridge.request).not.toHaveBeenCalled();
    });

    it('onSpecialField inserts the merge field and records the item', async () => {
      confirmDoc();
      await component.onSpecialField(DOCUMENT_SPECIAL_FIELDS[0]);
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: 'Report_Title', rejectInHeaderFooter: false });
      expect(component['theData'].ReportItems.some((i) => i.DisplayName === 'Report Title')).toBeTrue();
    });

    it('onSpecialField records nothing when the editor refuses', async () => {
      confirmDoc();
      bridge.request.and.resolveTo({ type: 'rtd:rejected', v: 1 });
      await component.onSpecialField(DOCUMENT_SPECIAL_FIELDS[0]);
      expect(component['theData'].ReportItems.some((i) => i.DisplayName === 'Report Title')).toBeFalse();
    });

    it('onSpecialField stays untouched when the user declines to unprotect', async () => {
      confirmDoc();
      bridge.isProtected.set(true);
      const ref = answer('No');
      const pending = component.onSpecialField(DOCUMENT_SPECIAL_FIELDS[0]);
      ref.onHidden.next();
      await pending;
      expect(bridge.request).not.toHaveBeenCalled();
    });

    it('insertPrompt inserts the prompt merge field into an editable document', async () => {
      confirmDoc();
      await component.insertPrompt({ promptNumber: 1, text: 'Ask' });
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: jasmine.any(String), rejectInHeaderFooter: false });
    });

    it('a listing refuses a collection pick named only by its display name', async () => {
      confirmDoc('Listing', '5');
      await component.onFieldChosen({ ...fieldChoice('Notes_COL'), lastField: undefined as never });
      expect(lastMessage()).toBe(COLLECTION_LISTING_REFUSAL);
      expect(bridge.request).not.toHaveBeenCalled();
    });
  });

  describe('formula library sidebar + (onAddFormulaToCanvas / onAddCollectionToCanvas)', () => {
    it('onAddFormulaToCanvas inserts the formula merge field, same as the Fields panel', async () => {
      confirmDoc();
      await component.onAddFormulaToCanvas({ OID: 7, DisplayName: 'Age' } as never);
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: 'Age', rejectInHeaderFooter: false });
      expect(component['theData'].ReportItems.some((i) => i.DisplayName === 'Age')).toBeTrue();
    });

    it('onAddFormulaToCanvas is a no-op while read-only', async () => {
      confirmDoc();
      component.readOnly.set(true);
      await component.onAddFormulaToCanvas({ OID: 7, DisplayName: 'Age' } as never);
      expect(bridge.request).not.toHaveBeenCalled();
    });

    it('onAddCollectionToCanvas resolves the matching field in the loaded source tree and inserts it', async () => {
      confirmDoc();
      const collectionField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'AK_END_DATE_COL', DisplayName: 'AK_END_DATE_COL' };
      component.sourceTrees.set(new Map([['CSQL.Patient', { ...patientDs, Fields: [collectionField] }]]));
      await component.onAddCollectionToCanvas({ CollectionName: 'ak_end_date_col' } as never);
      // A `_COL` name carries no root prefix (`mergeItemDisplayName`, `ReporTrack.vb:4326-4346`).
      expect(bridge.request).toHaveBeenCalledWith('rtd:insertMergeField', { name: 'AK_END_DATE_COL', rejectInHeaderFooter: false });
    });

    it('onAddCollectionToCanvas toasts when the collection has no matching field in the current source tree', async () => {
      confirmDoc();
      component.sourceTrees.set(new Map());
      await component.onAddCollectionToCanvas({ CollectionName: 'MISSING_COL' } as never);
      expect(bridge.request).not.toHaveBeenCalled();
      expect(toast.ErrorToast).toHaveBeenCalledWith(
        'Unable to add collection',
        "MISSING_COL was not found in this document's data sources."
      );
    });

    it('onAddCollectionToCanvas is a no-op while read-only', async () => {
      confirmDoc();
      component.readOnly.set(true);
      await component.onAddCollectionToCanvas({ CollectionName: 'MISSING_COL' } as never);
      expect(toast.ErrorToast).not.toHaveBeenCalled();
    });
  });

  describe('save gating', () => {
    let afterSave: jasmine.Spy;

    beforeEach(() => {
      afterSave = spyOn(component, 'afterSuccessfulSave');
      spyOrReset(component['location'], 'replaceState').and.stub();
      bridge.request.and.callFake(async (type: string) =>
        type === 'rtd:getBody'
          ? { type: 'rtd:body', v: 1, docxBase64: 'QUJD' }
          : type === 'rtd:findMergeFields'
            ? { type: 'rtd:found', v: 1, hits: [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }] }
            : { type: 'rtd:ok', v: 1 }
      );
    });

    it('refuses a blank, unconfirmed document with the name-required message', async () => {
      await component.saveForm();
      expect(component.nameFieldError()).toBe('You must make an entry in the Document Name field.');
      expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Document Definition', 'Confirm the document name first.', 'error');
      expect(component.submittedInvalid).toBeTrue();
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('asks to confirm a typed but unconfirmed name', async () => {
      component['theForm'].controls.Name.setValue('Typed');
      await component.saveForm();
      expect(component.nameFieldError()).toBe('Confirm the document name before saving.');
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('saveAs applies the same name gate and opens no prompt', async () => {
      await component.saveAs();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('routes an invalid form to processInvalidSave', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      const invalid = spyOn(component, 'processInvalidSave');
      component['theForm'].controls.Name.setValue('');
      await component.saveForm();
      expect(invalid).toHaveBeenCalled();
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('blocks the save until a linked Focus function has a focus chosen', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      component.functions.set([{ FunctionName: 'Focus Letter' }] as never);
      await component.saveForm();
      expect(component.functionLinksSubmitted()).toBeTrue();
      // AB#1783061 switched this from a blocking modal to a toast; `lastMessage()`/`modalService.show` no
      // longer apply here.
      expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save form', 'One or more problems found', 'error');
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('a Focus function with a focus chosen does not block', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      component.functions.set([{ FunctionName: 'Focus Letter', FocusOID: 4 }] as never);
      await component.saveForm();
      expect(editorService.save).toHaveBeenCalledTimes(1);
    });

    it('blocks the save on a Focus function picked but not yet resolved (AB#1783061 follow-up)', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      component.pendingFocusFunctions.set([{ OID: 50054, Name: 'Focus Patient Entry' }]);
      await component.saveForm();
      expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save form', 'One or more problems found', 'error');
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('an envelope with collection items asks before saving; Cancel stops it', async () => {
      confirmDoc('Env', '3');
      bridge.ready.set(true);
      addSqlDetailField();
      const details = detailsSection(component['theData']);
      component['theData'] = {
        ...component['theData'],
        ReportItems: [
          ...component['theData'].ReportItems,
          { OID: -9, Type: ReportItemType.SqlDataField, DisplayName: 'Notes_COL', ContainerReportItemOID: details.OID },
        ],
      };
      const ref = answer('Cancel');
      const pending = component.saveForm();
      ref.onHidden.next();
      await pending;
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('refuses while the editor iframe is not ready', async () => {
      confirmDoc();
      await component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Cannot Save Document Definition', 'The document editor is still loading.');
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('does not start a second save while one is in flight', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      component.saving.set(true);
      await component.saveForm();
      expect(editorService.save).not.toHaveBeenCalled();
    });

    /**
     * The save response echoes the parameters WITHOUT their derived `DataType` (the server computes it on load
     * only). Adopting it raw turned EVERY date criterion's run-time prompt into a plain text box after a save —
     * Event Date and a date formula alike — even though only one criterion was edited.
     */
    it('keeps each criterion DataType after adopting the save response', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      const eventDate = {
        OID: 2,
        ParameterType: 'Data',
        DisplayName: 'Event Date',
        DataSourceFields: ['CSQL.Risk.EventDate'],
        Operator: 'GreaterThan',
        PromptForValues: true,
        DataType: 'Date',
      };
      const formula = {
        OID: -1,
        ParameterType: 'Data',
        DisplayName: 'Today +3 (Formula)',
        DataSourceFields: [],
        FormulaOID: 77,
        Operator: 'EqualTo',
        PromptForValues: true,
        DataType: 'Date',
      };
      component['theData'] = { ...component['theData'], Parameters: [eventDate, formula] };
      // Server echo: no DataType anywhere, and the new criterion's temp OID renumbered.
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const strip = ({ DataType: _d, ...rest }: Record<string, unknown>) => rest;
      editorService.save.and.callFake(
        ((request: { Document: { Report: object } }) =>
          of({
            Saved: true,
            OID: 77,
            ConcurrencyToken: 'tok',
            Document: {
              ...request.Document,
              Report: { ...request.Document.Report, OID: 77, Parameters: [strip(eventDate), strip({ ...formula, OID: 3 })] },
            },
          })) as never
      );

      await component.saveForm(false);

      const saved = component['theData'].Parameters ?? [];
      expect(saved.map((p) => [p.DisplayName, p.DataType])).toEqual([
        ['Event Date', 'Date'],
        ['Today +3 (Formula)', 'Date'],
      ]);
    });

    it('saves with the body, clears the dirty state and runs the post-save path', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      await component.saveForm(false);
      const request = editorService.save.calls.mostRecent().args[0];
      expect(request.BodyDocxBase64).toBe('QUJD');
      expect(request.Document.Report.Name).toBe('MY_DOC');
      expect(request.OldOid).toBe(0);
      expect(component['theData'].OID).toBe(77);
      expect(component['concurrencyToken']).toBe('tok');
      expect(component['theForm'].pristine).toBeTrue();
      expect(component.saving()).toBeFalse();
      expect(afterSave).toHaveBeenCalledWith(true, true, false, null, {
        header: 'Save Success!',
        secondary: 'Document Definition Saved Successfully',
      });
      // Flags the report-document-definition list pill to refetch so the newly-saved document shows up there.
      expect(reportingService.reportDocumentListDirty()).toBeTrue();
    });

    it('does not flag the list for a plain in-place save of an already-existing document', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      await component.saveForm(false); // First save: brand new, OID 0 -> 77. Flags the list (asserted above).
      reportingService.reportDocumentListDirty.set(false); // The list already consumed that one.
      await component.saveForm(false); // Second save: same name, already-saved OID -> no rename, no new row.
      expect(reportingService.reportDocumentListDirty()).toBeFalse();
    });

    it('Save & close does not keep the editor open', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      await component.saveForm(true);
      expect(afterSave).toHaveBeenCalledWith(true, false, false, null, {
        header: 'Save Success!',
        secondary: 'Document Definition Saved Successfully',
      });
    });

    it('shows the server message when the save is refused', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      editorService.save.and.returnValue(of({ Saved: false, Message: 'Bad definition.' } as never));
      await component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the document', 'Bad definition.');
      expect(component.saving()).toBeFalse();
      expect(afterSave).not.toHaveBeenCalled();
    });

    it('falls back to a generic message for a refused save and for a failed call', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      editorService.save.and.returnValue(of({ Saved: false } as never));
      await component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the document', 'MY_DOC has NOT been saved.');
      editorService.save.and.returnValue(throwError(() => ({ error: 'Server says no.' })));
      await component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the document', 'Server says no.');
    });

    it('stops without saving when the body cannot be read', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      bridge.request.and.callFake(async (type: string) =>
        type === 'rtd:findMergeFields'
          ? { type: 'rtd:found', v: 1, hits: [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }] }
          : { type: 'rtd:body', v: 1 }
      );
      await component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the document', 'The document editor returned no body.');
      expect(editorService.save).not.toHaveBeenCalled();
    });

    it('re-posts with the warnings confirmed on Yes', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      editorService.save.and.returnValues(
        of({ ConfirmationMessage: 'Continue?' } as never),
        of({ Saved: true, OID: 77 } as never)
      );
      const ref = answer('Yes');
      const pending = component.saveForm();
      await new Promise<void>((resolve) => setTimeout(resolve));
      ref.onHidden.next();
      await pending;
      expect(editorService.save).toHaveBeenCalledTimes(2);
      expect(editorService.save.calls.argsFor(1)[0].ConfirmedWarnings).toBeTrue();
    });

    it('No on the server confirmation stops the save', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      editorService.save.and.returnValue(of({ ConfirmationMessage: 'Continue?' } as never));
      const ref = answer('No');
      const pending = component.saveForm();
      await new Promise<void>((resolve) => setTimeout(resolve));
      ref.onHidden.next();
      await pending;
      expect(editorService.save).toHaveBeenCalledTimes(1);
      expect(component.saving()).toBeFalse();
    });

    it('falls back to the not-saved message when the failed call has no text body', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      editorService.save.and.returnValue(throwError(() => new Error('x')));
      await component.saveForm();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to save the document', 'MY_DOC has NOT been saved.');
    });

    it('saveForm and saveAs do nothing without a definition', async () => {
      component['theData'] = undefined as never;
      await component.saveForm();
      await component.saveAs();
      expect(editorService.save).not.toHaveBeenCalled();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('flags the list when an existing document saves a changed Tracer', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      component['theData'] = { ...component['theData'], OID: 5, Tracer: 'OLD' };
      component['theForm'].controls.Tracer.setValue('NEW');
      await component.saveForm(false);
      expect(reportingService.markReportDocumentListStale).toHaveBeenCalled();
      expect(reportingService.reportDocumentListDirty()).toBeTrue();
    });

    it('adopts the document the server returns after a save', async () => {
      confirmDoc();
      bridge.ready.set(true);
      addSqlDetailField();
      editorService.save.and.returnValue(
        of({
          Saved: true,
          OID: 77,
          ConcurrencyToken: 'tok3',
          Document: { Report: { Name: 'MY_DOC', OID: 77, ReportStyle: DocumentStyle.WordDocument, Tracer: '' }, Functions: [] },
        } as never)
      );
      await component.saveForm(false);
      expect(component['theData'].OID).toBe(77);
      expect(component['concurrencyToken']).toBe('tok3');
    });

    it('onFooterSave ignores a split-menu click and forwards Save & close', () => {
      const save = spyOn(component, 'saveForm');
      component.onFooterSave(null);
      expect(save).not.toHaveBeenCalled();
      component.onFooterSave(true);
      expect(save).toHaveBeenCalledWith(true);
    });

    describe('schedule panel integration (AB#1789014)', () => {
      const setupScheduleOpen = () => {
        confirmDoc();
        bridge.ready.set(true);
        addSqlDetailField();
        component.activePanel.set('schedule');
        fixture.detectChanges();
      };

      const scheduleStub = (): ScheduleReportStubComponent =>
        component['scheduleReportRef']() as unknown as ScheduleReportStubComponent;

      it('schedule panel closed: afterSuccessfulSave called normally, no schedule dialog', async () => {
        confirmDoc();
        bridge.ready.set(true);
        addSqlDetailField();
        // activePanel() is null by default
        await component.saveForm(false);
        expect(afterSave).toHaveBeenCalledTimes(1);
      });

      it('schedule panel open: shows schedule dialog, afterSuccessfulSave is NOT called', async () => {
        setupScheduleOpen();
        const ref = answer('Cancel');
        await component.saveForm(false);
        ref.onHidden.next();
        expect(lastMessage()).toBe('Document definition saved. Do you want to proceed further to schedule the report?');
        expect(afterSave).not.toHaveBeenCalled();
      });

      it('dialog Cancel: closes panel, stays on screen (regular Save)', async () => {
        setupScheduleOpen();
        const closePanelSpy = spyOn(component, 'closePanel');
        const routerSpy = (component['router'] as jasmine.SpyObj<Router>).navigate;
        const ref = answer('Cancel');
        await component.saveForm(false);
        ref.onHidden.next();
        expect(closePanelSpy).toHaveBeenCalled();
        expect(routerSpy).not.toHaveBeenCalled();
      });

      it('dialog Cancel + Save & Close: closes panel AND navigates away', async () => {
        setupScheduleOpen();
        const closePanelSpy = spyOn(component, 'closePanel');
        const routerSpy = (component['router'] as jasmine.SpyObj<Router>).navigate;
        const ref = answer('Cancel');
        await component.saveForm(true); // saveAndClose
        ref.onHidden.next();
        expect(closePanelSpy).toHaveBeenCalled();
        expect(routerSpy).toHaveBeenCalled();
      });

      it('dialog Schedule Report with invalid schedule: errors surfaced, onScheduleGraph NOT called', async () => {
        setupScheduleOpen();
        const stub = scheduleStub();
        const markSpy = spyOn(stub, 'markScheduleTouched');
        spyOn(stub, 'isSchedulePanelValid').and.returnValue(false);
        const scheduleSpy = spyOn(stub, 'onScheduleGraph');
        const ref = answer('ScheduleReport');
        await component.saveForm(false);
        ref.onHidden.next();
        expect(markSpy).toHaveBeenCalled();
        expect(scheduleSpy).not.toHaveBeenCalled();
      });

      it('dialog Schedule Report with valid schedule: onScheduleGraph called', async () => {
        setupScheduleOpen();
        const stub = scheduleStub();
        spyOn(stub, 'isSchedulePanelValid').and.returnValue(true);
        const scheduleSpy = spyOn(stub, 'onScheduleGraph');
        const ref = answer('ScheduleReport');
        await component.saveForm(false);
        ref.onHidden.next();
        expect(scheduleSpy).toHaveBeenCalled();
      });

      it('Save & Close + valid schedule: navigates only after scheduled event fires', async () => {
        setupScheduleOpen();
        const stub = scheduleStub();
        spyOn(stub, 'isSchedulePanelValid').and.returnValue(true);
        spyOn(stub, 'onScheduleGraph');
        const routerSpy = (component['router'] as jasmine.SpyObj<Router>).navigate;
        const ref = answer('ScheduleReport');
        await component.saveForm(true); // saveAndClose
        ref.onHidden.next();
        expect(routerSpy).not.toHaveBeenCalled(); // not yet — waiting for schedule success
        stub.fireScheduled(); // simulate successful schedule save
        expect(routerSpy).toHaveBeenCalled();
      });
    });
  });
});

{
/** Stub for ScheduleReportComponent to avoid its deep service chain. */
@Component({ selector: 'cm-app-schedule-report', template: '', standalone: true })
class ScheduleReportStubComponent {}

/**
 * Scope: route-driven load, applyDocument/failLoad, pill restore, bridge effects, full screen, panel close, destroy, rendered template.
 */
describe('DocumentDefinitionEditorComponent lifecycle', () => {
  let component: DocumentDefinitionEditorComponent;
  let fixture: ComponentFixture<DocumentDefinitionEditorComponent>;
  let editorService: jasmine.SpyObj<DocumentDefinitionEditorService>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let bridge: {
    ready: WritableSignal<boolean>;
    isProtected: WritableSignal<boolean>;
    changes: WritableSignal<number>;
    request: jasmine.Spy;
    attach: jasmine.Spy;
    hello: jasmine.Spy;
    detach: jasmine.Spy;
  };
  let toast: { ErrorToast: jasmine.Spy; genericToast: jasmine.Spy; successToast: jasmine.Spy };
  let routeStub: { snapshot: { paramMap: { get: (key: string) => string | null } }; url: Subject<unknown>; paramMap?: Subject<{ get: (key: string) => string | null }> };
  let saveSession: jasmine.Spy;
  let getStored: jasmine.Spy;
  let getOrInit: jasmine.Spy;
  let scheduleStatus: jasmine.Spy;
  let coreSvc: jasmine.SpyObj<CoreService>;

  const spyOrReset = (obj: object, method: string): jasmine.Spy => {
    const existing = (obj as Record<string, jasmine.Func>)[method];
    const spy = jasmine.isSpy(existing) ? (existing as jasmine.Spy) : spyOn(obj as never, method as never);
    spy.calls.reset();
    return spy;
  };

  const instanceSpy = (name: string): jasmine.Spy => spyOn(component as never, name as never) as unknown as jasmine.Spy;

  const paramMapOf = (name: string | null) => ({ get: (key: string) => (key === 'name' ? name : null) });

  const patientDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };

  const loadedDoc = (over: Record<string, unknown> = {}, style = DocumentStyle.WordDocument) =>
    ({
      Document: {
        Report: { Name: 'DOC1', ReportStyle: style, FriendlyName: 'Friendly', Tracer: 'TR', Comments: 'c', DataSources: [patientDs], ...over },
        Functions: [],
      },
      ConcurrencyToken: 'tok1',
    }) as never;

  const storedState = (over: Partial<DocumentDefinitionEditorPillState> = {}): DocumentDefinitionEditorPillState =>
    ({
      report: { Name: 'DOC1', ReportStyle: DocumentStyle.WordDocument, DataSources: [] },
      extras: { Functions: [], ChosenLabel: null, EnvelopeSize: '', EnvelopeHeight: 0, EnvelopeWidth: 0 },
      keyFields: [],
      defaultFields: [],
      concurrencyToken: 'tokS',
      confirmed: true,
      formValues: { Name: 'DOC1', FriendlyName: 'F', Tracer: 'T', Comments: '' },
      documentStyle: DocumentStyle.WordDocument,
      lastBody: 'BODY',
      collectionWarned: true,
      activePanel: null,
      accessLogID: 5,
      ...over,
    }) as unknown as DocumentDefinitionEditorPillState;

  /** Builds the component for a route name; `pill` makes the pill-storage path answer with that state. */
  const create = (name: string | null, pill?: DocumentDefinitionEditorPillState): void => {
    routeStub.snapshot.paramMap = paramMapOf(name);
    fixture = TestBed.createComponent(DocumentDefinitionEditorComponent);
    component = fixture.componentInstance;
    const accessLog = component['accesslogService'] as jasmine.SpyObj<AccessLogService>;
    spyOrReset(accessLog, 'setAccessLogAction').and.callFake(
      (action: unknown, _id: unknown, log: object) => ({ ...(log ?? {}), Action: action }) as never
    );
    spyOrReset(accessLog, 'addAuditLog').and.returnValue(of(null));
    const realToast = component['toastService'];
    toast = {
      ErrorToast: spyOrReset(realToast, 'ErrorToast').and.stub(),
      genericToast: spyOrReset(realToast, 'genericToast').and.stub(),
      successToast: spyOrReset(realToast, 'successToast').and.stub(),
    };
    scheduleStatus = spyOrReset(component['sidebarCommentService'], 'setScheduleSidebarStatus');
    saveSession = instanceSpy('saveDataToSessionStorage').and.stub();
    getOrInit = instanceSpy('getOrInitializePill').and.returnValue(!!pill);
    getStored = instanceSpy('getStoredData').and.returnValue(pill ?? null);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    routeStub = { snapshot: { paramMap: paramMapOf(null) }, url: new Subject() };

    const authenticationService = jasmine.createSpyObj(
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
      'getDataSourceTree',
      'getAvailableFormulas',
      'getColumnCollections',
      'getFormula',
      'primeDocumentFunctionLookup',
      'resolveDocumentFunction',
      'renameDocumentDefinition',
      'releaseReporTrackLock',
      'getDocumentDefinitionPrint',
    ]);
    (reportingService as unknown as { reportDocumentListDirty: WritableSignal<boolean> }).reportDocumentListDirty = signal(false);
    reportingService.getDataSourceTree.and.returnValue(of(null));
    reportingService.getAvailableFormulas.and.returnValue(of([]));
    reportingService.getColumnCollections.and.returnValue(of([]));
    reportingService.getFormula.and.returnValue(of(null));
    reportingService.primeDocumentFunctionLookup.and.returnValue(of(true));
    reportingService.releaseReporTrackLock.and.returnValue(of(true));

    editorService = jasmine.createSpyObj('DocumentDefinitionEditorService', ['load', 'body', 'wordFields', 'save', 'isNameUnique']);
    editorService.isNameUnique.and.returnValue(of(true));
    editorService.body.and.returnValue(of({ DocxBase64: 'QQ==' } as never));
    editorService.wordFields.and.returnValue(of({ KeyFields: [], DefaultFields: [] } as never));
    editorService.load.and.returnValue(of(loadedDoc()));
    editorService.save.and.returnValue(of({ Saved: true, OID: 77, ConcurrencyToken: 'tok' } as never));

    bridge = {
      ready: signal(false),
      isProtected: signal(false),
      changes: signal(0),
      request: jasmine.createSpy('request').and.resolveTo({ type: 'rtd:inserted', v: 1 }),
      attach: jasmine.createSpy('attach'),
      hello: jasmine.createSpy('hello'),
      detach: jasmine.createSpy('detach'),
    };

    const router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/reporting/document-definition-editor/RPTRK',
    });

    const coreService = jasmine.createSpyObj(
      'CoreService',
      ['cleanupSecureCommentsFrom', 'getSiteParameter', 'getSecureComment', 'extendedScreenAppVarsGet', 'getFunctionDefn'],
      { countOfDocument: new BehaviorSubject(false), listOfDocument: new BehaviorSubject(null) }
    );
    coreService.getSiteParameter.and.returnValue(of(['N'] as never));
    coreService.getSecureComment.and.returnValue(of({ Secured: false }));
    coreService.extendedScreenAppVarsGet.and.returnValue(of(null));
    coreService.getFunctionDefn.and.returnValue(of(null));
    coreSvc = coreService;

    const rulesService = jasmine.createSpyObj('RulesService', ['setValidationDisplayStatus', 'setclikedsaveformStatus', 'getInterQualValue']);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    const openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getOpenItems', 'setItemIsDirty', 'handleDirtyStatus', 'getStoredData', 'saveDataToSessionStorage',
        'setItemDescription', 'removeItem', 'getItem', 'getItemIndexByProp', 'getItemList',
        'getItemProp', 'getPreviousAvailablePill', 'getTraversalIndex', 'registerItem', 'selectItem',
        'setItemKey', 'setItemName', 'setItemRoute', 'markTraversal', 'cameFromWorklist',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, loadAction: null }
    );
    openItemsService.getItem.and.returnValue({ componentKey: 'RPTRK|DOC|NEW', name: '', route: '' } as never);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);
    openItemsService.getTraversalIndex.and.returnValue(-1);

    const accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);
    const loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });
    const toastService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError', 'successToast', 'ErrorToast', 'genericToast']);
    const sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      ['setCommentSidebarStatus', 'setDocumentSidebarStatus', 'getCommentSidebarStatus', 'getDocumentSidebarStatus', 'setDocumentDetails', 'setScheduleSidebarStatus'],
      { showCommentSidebar: new BehaviorSubject(false), scheduleCloseRequest$: new Subject() }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

    const documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    await TestBed.configureTestingModule({
      imports: [DocumentDefinitionEditorComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']) },
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show'], { onHide: new Subject(), onHidden: new Subject() }) },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']) },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']) },
        { provide: FieldRulesService, useValue: null },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: DocumentDefinitionEditorService, useValue: editorService },
        { provide: ReportDefinitionEditorService, useValue: jasmine.createSpyObj('ReportDefinitionEditorService', ['isNameUnique']) },
        { provide: ReportingService, useValue: reportingService },
        { provide: MenuService, useValue: jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']) },
        { provide: DocumentService, useValue: documentService },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
    })
      .overrideComponent(DocumentDefinitionEditorComponent, {
        remove: { imports: [ScheduleReportComponent], providers: [RichEditBridge] },
        add: { imports: [ScheduleReportStubComponent], providers: [{ provide: RichEditBridge, useValue: bridge }] },
      })
      .overrideComponent(FunctionLinksPanelComponent, { set: { template: '', imports: [] } })
      .compileComponents();
  });

  describe('route-driven load', () => {
    it('loads the named document, adopts it and queues its body', () => {
      const accessLogAdd = spyOn(DocumentDefinitionEditorComponent.prototype, 'accessLogAdd');
      create('doc1');
      expect(editorService.load).toHaveBeenCalledWith('doc1');
      expect(editorService.body).toHaveBeenCalledWith('DOC1', DocumentStyle.WordDocument);
      expect(component.loading()).toBeFalse();
      expect(component.loadFailed()).toBeFalse();
      expect(component.confirmed()).toBeTrue();
      expect(component.documentName()).toBe('DOC1');
      expect(component.titleChip()).toBe('Friendly');
      expect(component.tracerChip()).toBe('TR');
      expect(component.nameValue()).toBe('DOC1');
      expect(component.sources().length).toBe(1);
      expect(component['concurrencyToken']).toBe('tok1');
      expect(component['lastBody']).toBe('QQ==');
      expect(component['pendingBody']).toBe('QQ==');
      expect(component['theForm'].pristine).toBeTrue();
      expect(accessLogAdd).toHaveBeenCalledTimes(1);
      expect(saveSession).toHaveBeenCalled();
    });

    // AB#1787845 — Export ▾ is an `RTKE` action, resolved at init like FSE / RTKR / RSMAI.
    it('resolves export permission from RTKE', () => {
      create('doc1');
      expect(component.canExport()).toBeTrue();
    });

    it('denies export when RTKE is missing, leaving the other gates alone', () => {
      const auth = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
      auth.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: MidasFunctions) => code !== MidasFunctions.RTKE);
      create('doc1');
      expect(component.canExport()).toBeFalse();
      expect(component.canSchedule()).toBeTrue();
      expect(component.canRename()).toBeTrue();
    });

    it('trims the route name and treats a blank one as a new document', () => {
      create('   ');
      expect(editorService.load).not.toHaveBeenCalled();
      expect(component.confirmed()).toBeFalse();
      expect(component.readOnly()).toBeFalse();
      expect(component.submittedInvalid).toBeFalse();
    });

    it('does not write a second entry log when one exists', () => {
      const accessLogAdd = spyOn(DocumentDefinitionEditorComponent.prototype, 'accessLogAdd');
      editorService.load.and.returnValue(of(loadedDoc()));
      routeStub.snapshot.paramMap = paramMapOf('doc1');
      fixture = TestBed.createComponent(DocumentDefinitionEditorComponent);
      component = fixture.componentInstance;
      component['AccessLogID'] = 12;
      saveSession = instanceSpy('saveDataToSessionStorage').and.stub();
      fixture.detectChanges();
      expect(accessLogAdd).not.toHaveBeenCalled();
    });

    it('shows a warning toast when the report carries a Message', () => {
      editorService.load.and.returnValue(of(loadedDoc({ Message: 'Heads up' })));
      create('doc1');
      expect(toast.genericToast).toHaveBeenCalledWith('Heads up', '', 'warning');
    });

    it('applies the label default for a Labels document', () => {
      editorService.load.and.returnValue(of(loadedDoc({}, DocumentStyle.WordLabels)));
      create('doc1');
      expect(component.documentStyle()).toBe(DocumentStyle.WordLabels);
      expect(component['extras'].ChosenLabel?.Name).toBeTruthy();
      expect(component.layoutIndicator()).not.toBe('');
    });

    it('applies the Size 10 default for an Envelope document', () => {
      editorService.load.and.returnValue(of(loadedDoc({}, DocumentStyle.WordEnvelope)));
      create('doc1');
      expect(component['extras'].EnvelopeSize).toBe('Size 10');
      expect(component.layoutIndicator()).not.toBe('');
    });

    it('keeps an envelope size the server already supplied', () => {
      const doc = loadedDoc({}, DocumentStyle.WordEnvelope) as unknown as { Document: Record<string, unknown> };
      doc.Document['EnvelopeSize'] = 'Size 6';
      doc.Document['EnvelopeHeight'] = 4;
      doc.Document['EnvelopeWidth'] = 6;
      editorService.load.and.returnValue(of(doc as never));
      create('doc1');
      expect(component['extras'].EnvelopeSize).toBe('Size 6');
    });

    it('fetches data source trees for the loaded sources', () => {
      reportingService.getDataSourceTree.and.returnValue(of({ SQLSchema: 'CSQL', SQLTableName: 'Patient' } as never));
      create('doc1');
      expect(reportingService.getDataSourceTree).toHaveBeenCalledWith('CSQL', 'Patient');
      expect(component.sourceTreeList().length).toBe(1);
    });

    it('keeps the load result when a source tree fetch fails', () => {
      reportingService.getDataSourceTree.and.returnValue(throwError(() => new Error('boom')));
      create('doc1');
      expect(component.sourceTreeList().length).toBe(0);
      expect(component.confirmed()).toBeTrue();
    });

    it('survives a wordFields failure with empty field lists', () => {
      editorService.wordFields.and.returnValue(throwError(() => new Error('nope')));
      create('doc1');
      expect(component.confirmed()).toBeTrue();
      expect(component['keyFields']).toEqual([]);
      expect(component['defaultFields']).toEqual([]);
    });

    it('re-loads when the route paramMap emits a new name', () => {
      routeStub.paramMap = new Subject();
      create(null);
      routeStub.paramMap.next(paramMapOf('doc1'));
      expect(editorService.load).toHaveBeenCalledWith('doc1');
      expect(component.confirmed()).toBeTrue();
    });

    it('records the secured-comments flags on open', () => {
      const core = coreSvc;
      core.getSecureComment.and.returnValue(of({ Secured: true } as never));
      create('doc1');
      expect(component['secureComments']).toBeTrue();
      expect(component['secureOverride']).toBeTrue();
    });

    it('treats a secure-comment lookup error as secured', () => {
      const core = coreSvc;
      core.getSecureComment.and.returnValue(throwError(() => new Error('x')));
      create('doc1');
      expect(component['secureComments']).toBeTrue();
    });

    it('takes the function code from the route when present', () => {
      routeStub.snapshot.paramMap = { get: (key: string) => (key === 'FunctionCode' ? 'RTKR' : null) };
      fixture = TestBed.createComponent(DocumentDefinitionEditorComponent);
      component = fixture.componentInstance;
      getOrInit = instanceSpy('getOrInitializePill').and.returnValue(false);
      fixture.detectChanges();
      expect(component['functionCode']).toBe('RTKR' as never);
      expect(getOrInit.calls.mostRecent().args[0].componentKey).toBe('RTKR|DOC|NEW');
    });

    it('starts a new document when the route paramMap emits no name', () => {
      routeStub.paramMap = new Subject();
      create(null);
      routeStub.paramMap.next(paramMapOf(null));
      expect(editorService.load).not.toHaveBeenCalled();
      expect(component.confirmed()).toBeFalse();
    });

    it('captures the schedule drawer inputs before a route switch', () => {
      routeStub.paramMap = new Subject();
      create('doc1');
      routeStub.paramMap.next(paramMapOf('doc1'));
      component.activePanel.set('schedule');
      (component as unknown as Record<string, unknown>)['scheduleReportRef'] = () => ({
        getStateForStorage: () => ({ recipients: ['A'] }),
        buildCriteriaSnapshot: () => ({ name: 'X' }),
      });
      routeStub.paramMap.next(paramMapOf('doc2'));
      expect(component.pendingScheduleStateForTemplate()).toEqual({ recipients: ['A'] } as never);
    });

    it('treats a missing secure-comment answer as not secured', () => {
      coreSvc.getSecureComment.and.returnValue(of(null as never));
      create('doc1');
      expect(component['secureComments']).toBeFalse();
    });

    it('falls back to empty field lists and body when the server answers null', () => {
      editorService.wordFields.and.returnValue(of(null as never));
      editorService.body.and.returnValue(of(null as never));
      create('doc1');
      expect(component['keyFields']).toEqual([]);
      expect(component['defaultFields']).toEqual([]);
      expect(component['lastBody']).toBe('');
    });

    it('keeps a label the server already supplied', () => {
      const doc = loadedDoc({}, DocumentStyle.WordLabels) as unknown as { Document: Record<string, unknown> };
      doc.Document['ChosenLabel'] = { Name: '5163', ProductName: 'Avery' };
      editorService.load.and.returnValue(of(doc as never));
      create('doc1');
      expect(component['extras'].ChosenLabel?.Name).toBe('5163');
      expect(component.layoutIndicator()).toBe('Avery - 5163');
    });

    it('applyDocument defaults every missing wrapper and report member', () => {
      create(null);
      component['applyDocument'](null as never, undefined as never);
      expect(component['extras']).toEqual({ Functions: [], ChosenLabel: null, EnvelopeSize: '', EnvelopeHeight: 0, EnvelopeWidth: 0 });
      expect(component.functions()).toEqual([]);
      expect(component['concurrencyToken']).toBeNull();
      expect(component.documentStyle()).toBe(DocumentStyle.WordDocument);
      expect(component.nameValue()).toBe('');
      expect(component['theForm'].getRawValue()).toEqual(jasmine.objectContaining({ Name: '', FriendlyName: '', Tracer: '', Comments: '' }));
      expect(component.confirmed()).toBeTrue();
    });

    it('refreshDerivedState tolerates a missing report and null surfaced values', () => {
      create(null);
      component['theData'] = null as never;
      component['theForm'].patchValue({ FriendlyName: null, Tracer: null }, { emitEvent: false });
      component['refreshDerivedState']();
      expect(component.documentName()).toBe('');
      expect(component.titleChip()).toBe('');
      expect(component.tracerChip()).toBe('');
      expect(component.sources()).toEqual([]);
      expect(component.linkCount()).toBe(0);
      expect(component.parameters()).toEqual([]);
    });

    it('clears the layout indicator for a label or envelope document with no layout chosen', () => {
      create(null);
      component['extras'] = { ...component['extras'], ChosenLabel: null, EnvelopeSize: '' };
      component.documentStyle.set(DocumentStyle.WordLabels);
      component['refreshDerivedState']();
      expect(component.layoutIndicator()).toBe('');
      component.documentStyle.set(DocumentStyle.WordEnvelope);
      component['refreshDerivedState']();
      expect(component.layoutIndicator()).toBe('');
    });
  });

  describe('load failures', () => {
    it('reports a missing document', () => {
      editorService.load.and.returnValue(of(null as never));
      create('ghost');
      expect(component.loadFailed()).toBeTrue();
      expect(component.loadFailedMessage()).toBe('ghost could not be found.');
      expect(component.confirmed()).toBeFalse();
      expect(component.loading()).toBeFalse();
      expect(component['theForm'].disabled).toBeTrue();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to open the document definition', 'ghost could not be found.');
    });

    it('refuses a report definition', () => {
      editorService.load.and.returnValue(of(loadedDoc({ ReportStyle: 1 }, 1 as DocumentStyle)));
      create('rep1');
      expect(component.loadFailed()).toBeTrue();
      expect(component.loadFailedMessage()).toBe('rep1 is a report definition. Open it from the Report Definition editor.');
      expect(editorService.body).not.toHaveBeenCalled();
    });

    it('refuses a report with no style', () => {
      editorService.load.and.returnValue(of(loadedDoc({ ReportStyle: undefined })));
      create('rep1');
      expect(component.loadFailed()).toBeTrue();
    });

    it('reports a load result with no Document', () => {
      editorService.load.and.returnValue(of({} as never));
      create('ghost');
      expect(component.loadFailedMessage()).toBe('ghost could not be found.');
    });

    it('uses the server text when the load call fails with a string body', () => {
      editorService.load.and.returnValue(throwError(() => new HttpErrorResponse({ error: 'Server says no' })));
      create('doc1');
      expect(component.loadFailedMessage()).toBe('Server says no');
    });

    it('falls back to a generic message when the load error has no text', () => {
      editorService.load.and.returnValue(throwError(() => new Error('x')));
      create('doc1');
      expect(component.loadFailedMessage()).toBe('Unable to open doc1.');
    });

    it('fails with the body message when the body call errors', () => {
      editorService.body.and.returnValue(throwError(() => new HttpErrorResponse({ error: '  ' })));
      create('doc1');
      expect(component.loadFailed()).toBeTrue();
      expect(component.loadFailedMessage()).toBe('Unable to open the body of doc1.');
      expect(component.loading()).toBeFalse();
    });

    it('renders the load-failed empty state and hides the action bar and Save as', () => {
      editorService.load.and.returnValue(of(null as never));
      create('ghost');
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.loadFailed}"]`)).not.toBeNull();
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionFormulas}"]`)).toBeNull();
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.footerSaveAs}"]`)).toBeNull();
    });
  });

  describe('pill restore (restoreFromStorage)', () => {
    it('restores a confirmed pill without reloading from the server', () => {
      create('doc1', storedState({ isDirty: true, submittedInvalid: true, secureComments: true, secureOverride: true } as never));
      expect(editorService.load).not.toHaveBeenCalled();
      expect(component.confirmed()).toBeTrue();
      expect(component['AccessLogID']).toBe(5);
      expect(component['isDirty']).toBeTrue();
      expect(component.submittedInvalid).toBeTrue();
      expect(component['secureComments']).toBeTrue();
      expect(component['secureOverride']).toBeTrue();
      expect(component['concurrencyToken']).toBe('tokS');
      expect(component['collectionWarned']).toBeTrue();
      expect(component.nameValue()).toBe('DOC1');
      expect(component.titleChip()).toBe('F');
      expect(component['pendingBody']).toBe('BODY');
      expect(component.activePanel()).toBeNull();
      expect(scheduleStatus).toHaveBeenCalledWith(false);
    });

    it('re-reads the body when the stored pill has none', () => {
      create('doc1', storedState({ lastBody: '' }));
      expect(editorService.body).toHaveBeenCalledWith('DOC1', DocumentStyle.WordDocument);
      expect(component['pendingBody']).toBe('QQ==');
    });

    it('ignores a body re-read error', () => {
      editorService.body.and.returnValue(throwError(() => new Error('x')));
      create('doc1', storedState({ lastBody: '' }));
      expect(component.confirmed()).toBeTrue();
    });

    it('brings an unconfirmed draft back clean', () => {
      create(null, storedState({ confirmed: false, isDirty: true, submittedInvalid: true, report: { Name: '' } as never }));
      expect(component.confirmed()).toBeFalse();
      expect(component['isDirty']).toBeFalse();
      expect(component.submittedInvalid).toBeFalse();
      expect(editorService.body).not.toHaveBeenCalled();
    });


    it('defaults missing optional stored members', () => {
      create(
        'doc1',
        storedState({ extras: undefined, keyFields: undefined, defaultFields: undefined, concurrencyToken: undefined, formValues: undefined, documentStyle: undefined } as never)
      );
      expect(component['keyFields']).toEqual([]);
      expect(component['concurrencyToken']).toBeNull();
      expect(component.documentStyle()).toBe(DocumentStyle.WordDocument);
      expect(component.nameValue()).toBe('');
    });

    it('re-opens the stored rail panel directly', fakeAsync(() => {
      create('doc1', storedState({ activePanel: 'dataSources' }));
      expect(component.activePanel()).toBe('dataSources');
      expect(scheduleStatus).toHaveBeenCalledWith(true);
      tick(100);
      expect(component.activePanel()).toBe('dataSources');
    }));

    /**
     * `scheduleDefinition`/`scheduleDocuments` are plain instance signals, not part of the stored pill state
     * (`getDataToStore` never persists them) — so restoring the Schedule panel must recompute them from THIS
     * pill's own data, not leave behind whatever a previously-active pill's `openSchedule()` last set. That
     * mismatch is what rendered a different document's (or scheduleType's) view in the Schedule rail.
     */
    it('recomputes schedule data from this pill on restore, overwriting a stale cross-pill value', fakeAsync(() => {
      create('doc1', storedState({ activePanel: null }));
      component.scheduleDefinition.set({ Name: 'OTHER_DOC' } as never);
      component.scheduleDocuments.set([{ Report: { Name: 'OTHER_DOC' } } as never]);

      component['restoreFromStorage'](storedState({ activePanel: 'schedule' }));
      tick(100);

      expect(component.scheduleDefinition()?.Name).toBe('DOC1');
      expect(component.scheduleDocuments().length).toBe(1);
      expect(component.scheduleDocuments()[0].Report?.Name).toBe('DOC1');
    }));

    it('loads the formula library for a restored formulas panel and keeps the page rail off for fields', fakeAsync(() => {
      const report = { Name: 'DOC1', ReportStyle: DocumentStyle.WordDocument, DataSources: [{ SQLSchema: 'CSQL', SQLTableName: 'Patient' }] };
      create('doc1', storedState({ fieldsOpen: true, report: report as never }));
      expect(scheduleStatus).toHaveBeenCalledWith(false);
      expect(component.fieldsOpen()).toBeTrue();
      expect(reportingService.getAvailableFormulas).toHaveBeenCalled();
      tick(100);
    }));

    // A pill saved without Fields restores it closed.
    it('restores Fields closed when the pill did not have it open', fakeAsync(() => {
      create('doc1', storedState({ fieldsOpen: undefined }));
      expect(component.fieldsOpen()).toBeFalse();
      tick(100);
    }));

    // Fields and the data sources rail are restored together.
    it('restores Fields alongside an open data sources panel', fakeAsync(() => {
      create('doc1', storedState({ fieldsOpen: true, activePanel: 'dataSources' }));
      tick(100);
      expect(component.fieldsOpen()).toBeTrue();
      expect(component.activePanel()).toBe('dataSources');
    }));

    it('primes function lookups for a restored functionLinks panel', fakeAsync(() => {
      create('doc1', storedState({ activePanel: 'functionLinks' }));
      expect(reportingService.primeDocumentFunctionLookup).toHaveBeenCalled();
      expect(component.functionLookupsPrimed()).toBeTrue();
      tick(100);
    }));

    it('toasts when priming the function lookups fails on restore', fakeAsync(() => {
      reportingService.primeDocumentFunctionLookup.and.returnValue(throwError(() => new HttpErrorResponse({ error: 'denied' })));
      create('doc1', storedState({ activePanel: 'functionLinks' }));
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to load the function list', 'denied');
      tick(100);
    }));

    it('re-asserts the panel after the navigation settles when it was cleared meanwhile', fakeAsync(() => {
      create('doc1', storedState({ activePanel: 'prompts' }));
      component.activePanel.set(null);
      tick(100);
      expect(component.activePanel()).toBe('prompts');
    }));

    it('discards a stored pill whose name does not match the route and loads fresh', () => {
      create('other', storedState());
      expect(component.activePanel()).toBeNull();
      expect(editorService.load).toHaveBeenCalledWith('other');
    });

    it('restores a stored unnamed pill on a nameless route', () => {
      create(null, storedState({ confirmed: false, report: { Name: '' } as never }));
      expect(editorService.load).not.toHaveBeenCalled();
      expect(component.confirmed()).toBeFalse();
    });

    it('does not close a panel the target pill had saved when switching documents', () => {
      routeStub.paramMap = new Subject();
      create('doc1');
      component.activePanel.set('dataSources');
      getOrInit.and.returnValue(true);
      getStored.and.returnValue(storedState({ report: { Name: 'DOC2' } as never, activePanel: 'formulas' }));
      routeStub.paramMap.next(paramMapOf('doc2'));
      expect(component.activePanel()).toBe('formulas');
    });

    it('closes the open panel when switching to a different pill with no saved panel', () => {
      routeStub.paramMap = new Subject();
      create('doc1');
      component.activePanel.set('dataSources');
      getOrInit.and.returnValue(true);
      getStored.and.returnValue(storedState({ report: { Name: 'DOC2' } as never, activePanel: null }));
      routeStub.paramMap.next(paramMapOf('doc2'));
      expect(component.activePanel()).toBeNull();
    });

    it('restores the same document pill when the route returns to it', () => {
      routeStub.paramMap = new Subject();
      create('doc1');
      routeStub.paramMap.next(paramMapOf('doc1'));
      editorService.load.calls.reset();
      getOrInit.and.returnValue(true);
      getStored.and.returnValue(storedState({ activePanel: null }));
      routeStub.paramMap.next(paramMapOf('doc1'));
      expect(editorService.load).not.toHaveBeenCalled();
      expect(component['concurrencyToken']).toBe('tokS');
    });

    it('loads fresh and keeps the panel when the stored pill has a panel but no report', () => {
      const close = spyOn(DocumentDefinitionEditorComponent.prototype, 'closePanel').and.callThrough();
      create('doc1', storedState({ report: undefined, activePanel: 'formulas' } as never));
      expect(editorService.load).toHaveBeenCalledWith('doc1');
      expect(close).not.toHaveBeenCalled();
    });

    it('discards a stored pill with an unnamed report on a named route', () => {
      create('doc1', storedState({ report: { DataSources: [] } as never }));
      expect(editorService.load).toHaveBeenCalledWith('doc1');
    });

    /**
     * AB bug fix: this used to assert the opposite (start fresh, `confirmed()` false) — encoding the bug
     * itself as "expected". A brand-new document's route never gains a name; only Save rewrites the URL
     * (the `updateMyFooter` call at the bottom of this file). So `routeName` stays '' for the whole life of
     * an unsaved draft even after Confirm sets `theData.Name` (and the form's Name control) locally. The
     * mismatch guard in `loadDocumentFromRoute` used to require `storedName === routeName` (or both empty)
     * before restoring — an empty route with an already-confirmed name NEVER satisfies that, so the restore
     * was skipped and `startNewDocument()` ran instead, resetting the name gate and losing Confirm's canvas
     * state every time the user switched pills away from and back to an unsaved new document.
     */
    it('restores a CONFIRMED but unsaved new-document draft, whose route never carries a name', () => {
      create(null, storedState());
      expect(editorService.load).not.toHaveBeenCalled();
      expect(component.confirmed()).toBeTrue();
      expect(component.nameValue()).toBe('DOC1');
    });

    it('restores the cached formula library when the pill carries one', () => {
      create('doc1', storedState({ cachedFormulas: [{ OID: 1 }], cachedFormulaKey: 'CSQL.Patient' } as never));
      expect(component.libraryFormulas().length).toBe(1);
      expect(component.libraryCollections()).toEqual([]);
      expect(component['formulaLibraryCacheKey']).toBe('CSQL.Patient');
    });

    it('drops cached formulas stored without a cache key', () => {
      create('doc1', storedState({ cachedFormulas: [{ OID: 1 }], cachedFormulaKey: '' } as never));
      expect(component.libraryFormulas()).toEqual([]);
      expect(component['formulaLibraryCacheKey']).toBe('');
    });

    it('restores the stored schedule drawer state', () => {
      create('doc1', storedState({ scheduleState: { recipients: ['A'] }, scheduleSelectionSnapshot: { name: 'X' } } as never));
      expect(component.pendingScheduleStateForTemplate()).toEqual({ recipients: ['A'] } as never);
      expect(component.pendingScheduleSelectionSnapshotForTemplate()).toEqual({ name: 'X' } as never);
    });

    it('loads the formula library for a restored formulas panel', fakeAsync(() => {
      const load = spyOn(DocumentDefinitionEditorComponent.prototype, 'loadFormulaLibrary');
      create('doc1', storedState({ activePanel: 'formulas' }));
      expect(load).toHaveBeenCalled();
      expect(scheduleStatus).toHaveBeenCalledWith(true);
      tick(100);
    }));

    it('keeps the schedule sidebar off for a restored fields panel', fakeAsync(() => {
      create('doc1', storedState({ activePanel: 'fields' }));
      expect(component.activePanel()).toBe('fields');
      expect(scheduleStatus).not.toHaveBeenCalledWith(true);
      tick(100);
    }));

    it('does not prime the function lookups again once primed', fakeAsync(() => {
      create('doc1', storedState({ activePanel: 'functionLinks' }));
      tick(100);
      reportingService.primeDocumentFunctionLookup.calls.reset();
      component['restoreFromStorage'](storedState({ activePanel: 'functionLinks' }));
      tick(100);
      expect(reportingService.primeDocumentFunctionLookup).not.toHaveBeenCalled();
    }));

    it('restores a pending Focus function pick that had no focus chosen yet', () => {
      create('doc1', storedState({ pendingFocusFunctions: [{ OID: 50054, Name: 'Focus Patient Entry' }] }));
      expect(component.pendingFocusFunctions()).toEqual([{ OID: 50054, Name: 'Focus Patient Entry' }]);
    });

    it('defaults to no pending Focus picks when the stored pill predates this field', () => {
      create('doc1', storedState({ pendingFocusFunctions: undefined } as never));
      expect(component.pendingFocusFunctions()).toEqual([]);
    });
  });

  describe('getDataToStore', () => {
    it('captures the current document, panel and body', () => {
      create('doc1');
      component.activePanel.set('formulas');
      component['collectionWarned'] = true;
      const state = component['getDataToStore']();
      expect(state.report.Name).toBe('DOC1');
      expect(state.confirmed).toBeTrue();
      expect(state.documentStyle).toBe(DocumentStyle.WordDocument);
      expect(state.lastBody).toBe('QQ==');
      expect(state.concurrencyToken).toBe('tok1');
      expect(state.activePanel).toBe('formulas');
      expect(state.collectionWarned).toBeTrue();
      expect(state.formValues.Name).toBe('DOC1');
      expect(state.extras.Functions).toEqual([]);
      expect(state.fieldsOpen).toBeFalse();
    });

    it('captures a pending Focus function pick, with its real term OID, so a pill switch does not lose it', () => {
      create('doc1');
      component.pendingFocusFunctions.set([{ OID: 50054, Name: 'Focus Patient Entry' }]);
      expect(component['getDataToStore']().pendingFocusFunctions).toEqual([{ OID: 50054, Name: 'Focus Patient Entry' }]);
    });
  });

  describe('bridge-driven effects', () => {
    it('opens the queued body when the page reports ready', fakeAsync(() => {
      create('doc1');
      expect(component.editorReady()).toBeFalse();
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      expect(component.editorReady()).toBeTrue();
      expect(bridge.request).toHaveBeenCalledWith('rtd:open', { docxBase64: 'QQ==', documentType: DocumentStyle.WordDocument, readOnly: false }, 30000);
      expect(component['pendingBody']).toBe('');
    }));

    it('opens a body queued after the page is already ready, then applies label geometry', fakeAsync(() => {
      create('doc1');
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      bridge.request.calls.reset();
      component.documentStyle.set(DocumentStyle.WordLabels);
      component['extras'] = { ...component['extras'], ChosenLabel: { Name: '5160' } as never };
      component['queueBody']('ZZ==');
      flushMicrotasks();
      expect(bridge.request.calls.argsFor(0)[0]).toBe('rtd:open');
      expect(bridge.request.calls.argsFor(1)[0]).toBe('rtd:setPage');
    }));

    it('applies envelope geometry after opening an envelope body', fakeAsync(() => {
      editorService.load.and.returnValue(of(loadedDoc({}, DocumentStyle.WordEnvelope)));
      create('doc1');
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      expect(bridge.request.calls.allArgs().some((a) => a[0] === 'rtd:setPage')).toBeTrue();
    }));

    it('opens read-only when the editor is read-only', fakeAsync(() => {
      create('doc1');
      component.readOnly.set(true);
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      expect(bridge.request.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({ readOnly: true }));
    }));

    it('does nothing when there is no pending body', fakeAsync(() => {
      create(null);
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      expect(bridge.request).not.toHaveBeenCalled();
    }));

    it('toasts when opening the body fails', fakeAsync(() => {
      bridge.request.and.rejectWith(new Error('iframe gone'));
      create('doc1');
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to open the document body', 'iframe gone');
    }));

    it('marks the definition dirty on a page change and captures the body after the debounce', fakeAsync(() => {
      create('doc1');
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      bridge.request.calls.reset();
      bridge.request.and.resolveTo({ docxBase64: 'NEWBODY' });
      saveSession.calls.reset();
      bridge.changes.set(1);
      fixture.detectChanges();
      expect(component['theForm'].dirty).toBeTrue();
      expect(component['openItemsService'].setItemIsDirty).toHaveBeenCalledWith(component['footerItemIndex'], true);
      tick(1500);
      flushMicrotasks();
      expect(bridge.request).toHaveBeenCalledWith('rtd:getBody');
      expect(component['lastBody']).toBe('NEWBODY');
      expect(saveSession).toHaveBeenCalled();
    }));

    it('does not dirty the form on a page change while read-only', fakeAsync(() => {
      create('doc1');
      component.readOnly.set(true);
      bridge.changes.set(1);
      fixture.detectChanges();
      expect(component['theForm'].dirty).toBeFalse();
      tick(1500);
      flushMicrotasks();
    }));

    it('skips the capture when the page is not ready', fakeAsync(() => {
      create('doc1');
      bridge.changes.set(1);
      fixture.detectChanges();
      tick(1500);
      flushMicrotasks();
      expect(bridge.request).not.toHaveBeenCalledWith('rtd:getBody');
    }));

    it('keeps the previous body when the capture fails or returns none', fakeAsync(() => {
      create('doc1');
      bridge.ready.set(true);
      fixture.detectChanges();
      flushMicrotasks();
      bridge.request.and.rejectWith(new Error('x'));
      bridge.changes.set(1);
      fixture.detectChanges();
      tick(1500);
      flushMicrotasks();
      expect(component['lastBody']).toBe('QQ==');
      bridge.request.and.resolveTo({});
      bridge.changes.set(2);
      fixture.detectChanges();
      tick(1500);
      flushMicrotasks();
      expect(component['lastBody']).toBe('QQ==');
    }));

    it('queues an empty body for a null payload', () => {
      create(null);
      component['queueBody'](null as never);
      expect(component['pendingBody']).toBe('');
      expect(component['lastBody']).toBe('');
    });

    it('keeps a pending body until the page is ready', async () => {
      create(null);
      component['pendingBody'] = 'X';
      await component['openPendingBody']();
      expect(bridge.request).not.toHaveBeenCalled();
      expect(component['pendingBody']).toBe('X');
    });
  });

  describe('full screen, escape and panel close', () => {
    it('toggles full screen and hides the action bar and footer while on', () => {
      create('doc1');
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionFormulas}"]`)).not.toBeNull();
      component.toggleFullScreen();
      fixture.detectChanges();
      expect(component.fullScreen()).toBeTrue();
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionFormulas}"]`)).toBeNull();
      expect(el.querySelector('cm-form-footer')).toBeNull();
      component.toggleFullScreen();
      expect(component.fullScreen()).toBeFalse();
    });

    it('Escape leaves full screen and is a no-op otherwise', () => {
      create('doc1');
      component.onEscape();
      expect(component.fullScreen()).toBeFalse();
      component.fullScreen.set(true);
      component.onEscape();
      expect(component.fullScreen()).toBeFalse();
    });

    it('closePanel clears the panel, schedule definition and persists once', () => {
      create('doc1');
      component.activePanel.set('schedule');
      component.scheduleDefinition.set({ Name: 'X' } as never);
      saveSession.calls.reset();
      scheduleStatus.calls.reset();
      component.closePanel();
      expect(component.activePanel()).toBeNull();
      expect(component.scheduleDefinition()).toBeNull();
      expect(saveSession).toHaveBeenCalledTimes(1);
      expect(scheduleStatus).toHaveBeenCalledWith(false);
    });

    it('closePanel with nothing open does not persist', () => {
      create('doc1');
      saveSession.calls.reset();
      component.closePanel();
      expect(saveSession).not.toHaveBeenCalled();
    });

    it('closes the panel on the Favorites close request', () => {
      create('doc1');
      component.activePanel.set('dataSources');
      (component['sidebarCommentService'].scheduleCloseRequest$ as unknown as Subject<void>).next();
      expect(component.activePanel()).toBeNull();
    });

    it('runs the Cancel path when the matching pill X is clicked', () => {
      create('doc1');
      const cancel = instanceSpy('cancelForm').and.stub();
      const pillClose = component['openItemsService'].pillCloseEvent as unknown as Subject<unknown>;
      pillClose.next({ id: component['footerItemIndex'] + 100, closeDirtyForm: false });
      expect(cancel).not.toHaveBeenCalled();
      pillClose.next({ id: component['footerItemIndex'], closeDirtyForm: true });
      expect(cancel).toHaveBeenCalledWith(component['theForm'], component['theData'], component['accessLog'], true);
    });

    it('ignores an empty pill close event', () => {
      create('doc1');
      component['footerItemIndex'] = 3;
      const cancel = instanceSpy('cancelForm').and.stub();
      (component['openItemsService'].pillCloseEvent as unknown as Subject<unknown>).next(null);
      expect(cancel).not.toHaveBeenCalled();
    });
  });

  describe('rendered template after load', () => {
    it('shows the document name, type tag, chips and the action bar', () => {
      create('doc1');
      const el = fixture.nativeElement as HTMLElement;
      const q = (id: string) => el.querySelector(`[data-testid="${id}"]`);
      expect(q(DocumentDefinitionEditorTestIds.documentName)?.textContent).toContain('DOC1');
      expect(q(DocumentDefinitionEditorTestIds.typeTag)).not.toBeNull();
      expect(q(DocumentDefinitionEditorTestIds.titleChip)?.textContent).toContain('Friendly');
      expect(q(DocumentDefinitionEditorTestIds.tracerChip)?.textContent).toContain('TR');
      expect(q(DocumentDefinitionEditorTestIds.actionDocumentDetails)).not.toBeNull();
      expect(q(DocumentDefinitionEditorTestIds.actionDisplayFields)).not.toBeNull();
      expect(q(DocumentDefinitionEditorTestIds.actionDataSources)).not.toBeNull();
      expect(q(DocumentDefinitionEditorTestIds.actionRecordSelection)).not.toBeNull();
      expect(q(DocumentDefinitionEditorTestIds.editorCard)).not.toBeNull();
      expect(q(DocumentDefinitionEditorTestIds.nameGate)).toBeNull();
    });

    // AB#1787845 — absent `RTKE` HIDES Export ▾ (button and its menu); Generate ▾ is untouched.
    it('renders Export when export permission is held', () => {
      create('doc1');
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionExport}"]`)).not.toBeNull();
    });

    it('hides Export and its menu without export permission, keeping Generate', () => {
      create('doc1');
      component.canExport.set(false);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionExport}"]`)).toBeNull();
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionExportMenu}"]`)).toBeNull();
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionGenerate}"]`)).not.toBeNull();
    });

    it('keeps Display fields (view-only) but hides Save as when read-only', () => {
      create('doc1');
      component.readOnly.set(true);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionDisplayFields}"]`)).not.toBeNull();
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.footerSaveAs}"]`)).toBeNull();
    });

    it('opens Display fields view-only from the read-only action bar', () => {
      create('doc1');
      component.readOnly.set(true);
      fixture.detectChanges();
      const open = spyOn(component, 'openDisplayFields');
      const el = fixture.nativeElement as HTMLElement;
      (el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionDisplayFields}"]`) as HTMLElement).click();
      expect(open).toHaveBeenCalled();
    });

    it('shows the function-link count badge when functions exist', () => {
      create('doc1');
      component.functions.set([{ FunctionName: 'F1' } as never]);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.actionFunctionLinksCount}"]`)).not.toBeNull();
    });

    it('shows the layout tag for a Labels document', () => {
      editorService.load.and.returnValue(of(loadedDoc({}, DocumentStyle.WordLabels)));
      create('doc1');
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.layoutTag}"]`)).not.toBeNull();
    });

    it('opens the right rail for each panel and closes it again', () => {
      create('doc1');
      const el = fixture.nativeElement as HTMLElement;
      for (const panel of ['dataSources', 'recordSelection', 'formulas', 'functionLinks', 'prompts'] as const) {
        component.togglePanel(panel);
        fixture.detectChanges();
        expect(el.querySelector('aside.editor-rail')).not.toBeNull();
        component.togglePanel(panel);
        fixture.detectChanges();
        expect(el.querySelector('aside.editor-rail')).toBeNull();
      }
    });

    it('shows the inline empty Fields card when no sources exist and closes it from the icon', () => {
      editorService.load.and.returnValue(of(loadedDoc({ DataSources: [] })));
      create('doc1');
      component.toggleFields();
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('.fields-inline-empty')).not.toBeNull();
      expect(el.querySelector('aside.editor-rail')).toBeNull();
      component.closeFields();
      fixture.detectChanges();
      expect(el.querySelector('.fields-inline-empty')).toBeNull();
    });

    it('shows the field navigator when sources exist', () => {
      create('doc1');
      component.toggleFields();
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('cm-app-rde-field-navigator')).not.toBeNull();
    });

    it('renders the schedule panel once a schedule is opened', async () => {
      create('doc1');
      component['theData'] = {
        ...component['theData'],
        OID: 1, // Schedule stays disabled until the document has been saved once.
        ReportItems: [
          { OID: -900, Type: ReportItemType.Section, SectionName: 'Details' },
          { OID: -899, Type: ReportItemType.SqlDataField, ContainerReportItemOID: -900 },
        ],
      };
      await component.openSchedule();
      fixture.detectChanges();
      expect(component.activePanel()).toBe('schedule');
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector(`[data-testid="${DocumentDefinitionEditorTestIds.schedulePanel}"]`)).not.toBeNull();
    });
  });

  describe('ngOnDestroy', () => {
    it('releases the schedule sidebar claim and hides the spinner', () => {
      create('doc1');
      scheduleStatus.calls.reset();
      const hide = spyOrReset(component['spinner'], 'hide');
      fixture.destroy();
      expect(scheduleStatus).toHaveBeenCalledWith(false);
      expect(hide).toHaveBeenCalled();
    });

    // AB#1788120: popups live on the editor's own BsModalService, so logout's root hide() misses them.
    it('hides every popup on the editor modal service', () => {
      create('doc1');
      const hide = spyOrReset(component['modalService'], 'hide');
      fixture.destroy();
      expect(hide).toHaveBeenCalledWith();
    });

    it('stops reacting to bridge changes after destroy', fakeAsync(() => {
      create('doc1');
      fixture.destroy();
      bridge.changes.set(5);
      tick(1500);
      flushMicrotasks();
      expect(bridge.request).not.toHaveBeenCalledWith('rtd:getBody');
    }));
  });
});
}

{
/** Stub for ScheduleReportComponent to avoid its deep service chain. */
@Component({ selector: 'cm-app-schedule-report', template: '', standalone: true })
class ScheduleReportStubComponent {}

type FakeRef = { content: Record<string, unknown>; onHidden: Subject<void>; onHide: Subject<void> };
interface Step {
  content?: Record<string, unknown>;
  emit?: (content: Record<string, unknown>) => void;
}

/**
 * Scope: modal-driven editor actions (details/rename, display fields, date format, order by, label/envelope, prompts),
 * protection password loop, function links and the save-conflict dialog.
 */
describe('DocumentDefinitionEditorComponent dialogs (17.18)', () => {
  let component: DocumentDefinitionEditorComponent;
  let fixture: ComponentFixture<DocumentDefinitionEditorComponent>;
  let editorService: jasmine.SpyObj<DocumentDefinitionEditorService>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let bridge: {
    ready: WritableSignal<boolean>;
    isProtected: WritableSignal<boolean>;
    changes: WritableSignal<number>;
    request: jasmine.Spy;
    attach: jasmine.Spy;
    hello: jasmine.Spy;
    detach: jasmine.Spy;
  };
  let toast: { ErrorToast: jasmine.Spy; genericToast: jasmine.Spy; successToast: jasmine.Spy };
  let replaceState: jasmine.Spy;

  // Root singletons outlive a TestBed teardown, so spy once and reset on later tests.
  const spyOrReset = (obj: object, method: string): jasmine.Spy => {
    const existing = (obj as Record<string, jasmine.Func>)[method];
    const spy = jasmine.isSpy(existing) ? (existing as jasmine.Spy) : spyOn(obj as never, method as never);
    spy.calls.reset();
    return spy;
  };

  const modalRef = (content: Record<string, unknown> = {}): FakeRef => ({
    content,
    onHidden: new Subject<void>(),
    onHide: new Subject<void>(),
  });

  /** Each modal opened answers with the next step, then hides on a microtask. */
  const scripted = (...steps: Step[]): void => {
    modalService.show.and.callFake(() => {
      const step = steps.shift() ?? {};
      const ref = modalRef(step.content ?? {});
      void Promise.resolve().then(() => {
        step.emit?.(ref.content);
        ref.onHidden.next();
      });
      return ref as never;
    });
  };

  const messageStep = (value?: string): Step => ({ content: value === undefined ? {} : { value } });
  const passwordStep = (password: string | null): Step => ({
    content: { entered: new Subject<string>() },
    emit: (c) => password !== null && (c['entered'] as Subject<string>).next(password),
  });
  const promptStep = (answers: Record<string, string> | null): Step => ({
    content: { save: new Subject<Record<string, string>>() },
    emit: (c) => answers !== undefined && (c['save'] as Subject<unknown>).next(answers),
  });

  /** The next modal exposes `emitter` under `key`; the test fires it later. */
  const emitting = (key: string): Subject<unknown> => {
    const emitter = new Subject<unknown>();
    modalService.show.and.returnValue(modalRef({ [key]: emitter }) as never);
    return emitter;
  };

  const initialStateOf = (call: number): Record<string, unknown> =>
    (modalService.show.calls.argsFor(call)[1] as unknown as { initialState: Record<string, unknown> }).initialState;
  const lastInitialState = (): Record<string, unknown> => initialStateOf(modalService.show.calls.count() - 1);
  const lastMessage = (): unknown => lastInitialState()['message'];
  const buttonValues = (): string[] => (lastInitialState()['responseButtons'] as { value: string }[]).map((b) => b.value);

  /** Drains microtasks (and timers) and returns what the promise resolved to. */
  const settle = <T>(promise: Promise<T>): T => {
    let result!: T;
    void promise.then((v) => (result = v));
    flushMicrotasks();
    tick();
    return result;
  };

  const patientDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };
  const encounterDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Encounter', DisplayName: 'Encounter' };

  const confirmDoc = (name = 'My Doc', type = '2'): void => {
    component.typeValue.set(type);
    component['theForm'].controls.Name.setValue(name);
    component.confirmName();
  };

  /** Adds a data field item to Details; `dataType` overrides the item's SQL type. */
  const addField = (displayName: string, dataType?: number): void => {
    const pick = { displayName, rootDataSource: 'Patient', sourceData: ['CSQL.Patient.X'], lastField: null, hasMethod: false } as never;
    let report = addDataField(component['theData'], pick, () => component.nextTempOid()).report;
    if (dataType !== undefined) {
      report = {
        ...report,
        ReportItems: report.ReportItems.map((i) => (i.Type === ReportItemType.SqlDataField ? { ...i, DataType: dataType } : i)),
      };
    }
    component['theData'] = report;
  };

  const fn = (name: string, extra: object = {}): ReporTrackDocumentFunction => ({ FunctionName: name, ...extra }) as ReporTrackDocumentFunction;

  beforeEach(async () => {
    const authenticationService = jasmine.createSpyObj(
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
      'getDataSourceTree',
      'getAvailableFormulas',
      'getColumnCollections',
      'getFormula',
      'primeDocumentFunctionLookup',
      'resolveDocumentFunction',
      'renameDocumentDefinition',
      'releaseReporTrackLock',
      'getDocumentDefinitionPrint',
    ]);
    (reportingService as unknown as { reportDocumentListDirty: WritableSignal<boolean> }).reportDocumentListDirty = signal(false);
    reportingService.getDataSourceTree.and.returnValue(of(null));
    reportingService.getAvailableFormulas.and.returnValue(of([]));
    reportingService.getColumnCollections.and.returnValue(of([]));
    reportingService.getFormula.and.returnValue(of(null));
    reportingService.primeDocumentFunctionLookup.and.returnValue(of(true));
    reportingService.releaseReporTrackLock.and.returnValue(of(true));

    editorService = jasmine.createSpyObj('DocumentDefinitionEditorService', ['load', 'body', 'wordFields', 'save', 'isNameUnique']);
    editorService.isNameUnique.and.returnValue(of(true));
    editorService.body.and.returnValue(of({ DocxBase64: 'QQ==' } as never));
    editorService.wordFields.and.returnValue(of({ KeyFields: [], DefaultFields: [] } as never));
    editorService.load.and.returnValue(of(null));
    editorService.save.and.returnValue(of({ Saved: true, OID: 77, ConcurrencyToken: 'tok' } as never));

    bridge = {
      ready: signal(false),
      isProtected: signal(false),
      changes: signal(0),
      request: jasmine.createSpy('request').and.resolveTo({ type: 'rtd:inserted', v: 1 }),
      attach: jasmine.createSpy('attach'),
      hello: jasmine.createSpy('hello'),
      detach: jasmine.createSpy('detach'),
    };

    const router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/reporting/document-definition-editor/RPTRK',
    });

    const coreService = jasmine.createSpyObj(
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

    const openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getOpenItems', 'setItemIsDirty', 'handleDirtyStatus', 'getStoredData', 'saveDataToSessionStorage',
        'setItemDescription', 'removeItem', 'getItem', 'getItemIndexByProp', 'getItemList',
        'getItemProp', 'getPreviousAvailablePill', 'getTraversalIndex', 'registerItem', 'selectItem',
        'setItemKey', 'setItemName', 'setItemRoute', 'markTraversal', 'cameFromWorklist',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, loadAction: null }
    );
    openItemsService.getItem.and.returnValue({ componentKey: 'RPTRK|DOC|NEW', name: '', route: '' } as never);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);
    openItemsService.getTraversalIndex.and.returnValue(-1);

    const accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);
    const loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });
    const toastService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError', 'successToast', 'ErrorToast', 'genericToast']);
    const sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      ['setCommentSidebarStatus', 'setDocumentSidebarStatus', 'getCommentSidebarStatus', 'getDocumentSidebarStatus', 'setDocumentDetails', 'setScheduleSidebarStatus'],
      { showCommentSidebar: new BehaviorSubject(false), scheduleCloseRequest$: new Subject() }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

    const documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    await TestBed.configureTestingModule({
      imports: [DocumentDefinitionEditorComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } }, url: new Subject() } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']) },
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show'], { onHide: new Subject(), onHidden: new Subject() }) },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']) },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']) },
        { provide: FieldRulesService, useValue: null },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: DocumentDefinitionEditorService, useValue: editorService },
        { provide: ReportDefinitionEditorService, useValue: jasmine.createSpyObj('ReportDefinitionEditorService', ['isNameUnique']) },
        { provide: ReportingService, useValue: reportingService },
        { provide: MenuService, useValue: jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']) },
        { provide: DocumentService, useValue: documentService },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
    })
      .overrideComponent(DocumentDefinitionEditorComponent, {
        remove: { imports: [ScheduleReportComponent], providers: [RichEditBridge] },
        add: { imports: [ScheduleReportStubComponent], providers: [{ provide: RichEditBridge, useValue: bridge }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DocumentDefinitionEditorComponent);
    component = fixture.componentInstance;

    // Module-level providers win over TestBed-level ones for these tokens, so spy on the instances the component resolved.
    modalService = component['modalService'] as jasmine.SpyObj<BsModalService>;
    spyOrReset(modalService, 'show').and.callFake(() => modalRef() as never);

    const accessLog = component['accesslogService'] as jasmine.SpyObj<AccessLogService>;
    spyOrReset(accessLog, 'setAccessLogAction').and.callFake(
      (action: unknown, _id: unknown, log: object) => ({ ...(log ?? {}), Action: action }) as never
    );
    spyOrReset(accessLog, 'addAuditLog').and.returnValue(of(null));

    const realToast = component['toastService'];
    toast = {
      ErrorToast: spyOrReset(realToast, 'ErrorToast').and.stub(),
      genericToast: spyOrReset(realToast, 'genericToast').and.stub(),
      successToast: spyOrReset(realToast, 'successToast').and.stub(),
    };
    replaceState = spyOrReset(component['location'], 'replaceState').and.stub();

    // Empty route name -> startNewDocument; only the name gate renders.
    fixture.detectChanges();
  });

  describe('document details and rename', () => {
    const saveDocument = (): void => {
      confirmDoc('Doc');
      component['theData'] = { ...component['theData'], OID: 5 };
      component['theForm'].markAsPristine();
    };

    it('opens with rename allowed and the form values for an unsaved document', () => {
      confirmDoc('Doc');
      component['theForm'].controls.FriendlyName.setValue('Friendly');
      emitting('applied');
      component.openDocumentDetails();
      const state = lastInitialState();
      expect(state['canRename']).toBeTrue();
      expect(state['reportName']).toBe('DOC');
      expect(state['friendlyName']).toBe('Friendly');
      expect(state['readOnly']).toBeFalse();
    });

    it('does not subscribe when the dialog exposes no applied emitter', () => {
      confirmDoc('Doc');
      expect(() => component.openDocumentDetails()).not.toThrow();
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('applies surfaced details for an unsaved document without renaming', () => {
      confirmDoc('Doc');
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'Other', FriendlyName: 'F', Tracer: 'T', Comments: 'C' });
      const { FriendlyName, Tracer, Comments } = component['theForm'].controls;
      expect([FriendlyName.value, Tracer.value, Comments.value]).toEqual(['F', 'T', 'C']);
      expect(reportingService.renameDocumentDefinition).not.toHaveBeenCalled();
    });

    it('blocks rename of a saved document while the form is dirty', () => {
      saveDocument();
      component['theForm'].markAsDirty();
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lastMessage()).toBe('Save your changes before renaming.');
      expect(reportingService.renameDocumentDefinition).not.toHaveBeenCalled();
    });

    it('a saved document keeping its name only applies the details', () => {
      saveDocument();
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: '', FriendlyName: 'F', Tracer: '', Comments: '' });
      expect(component['theForm'].controls.FriendlyName.value).toBe('F');
      expect(reportingService.renameDocumentDefinition).not.toHaveBeenCalled();
    });

    it('read-only saved document cannot rename', () => {
      saveDocument();
      component.readOnly.set(true);
      emitting('applied');
      component.openDocumentDetails();
      expect(lastInitialState()['canRename']).toBeFalse();
      expect(lastInitialState()['readOnly']).toBeTrue();
    });

    it('renames a saved document and reloads it under the new name', () => {
      saveDocument();
      spyOrReset(component, 'updateMyFooter').and.stub();
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: true, Message: '' }));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(reportingService.renameDocumentDefinition).toHaveBeenCalledWith(5, 'DOC', 'NEW');
      expect(replaceState).toHaveBeenCalledWith('/reporting/document-definition-editor/RPTRK/NEW');
      expect(editorService.load).toHaveBeenCalledWith('NEW');
      // Flags the report-document-definition list pill to refetch rather than showing the stale old name.
      expect(reportingService.reportDocumentListDirty()).toBeTrue();
    });

    it('re-applies Tracer (and FriendlyName/Comments) after a combined name+tracer change, overriding the stale reload', () => {
      saveDocument();
      spyOrReset(component, 'updateMyFooter').and.stub();
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: true, Message: '' }));
      // The rename endpoint only renames — the reload below reflects the OLD, pre-rename Tracer/FriendlyName,
      // simulating the server state the editor must override with the just-applied values.
      editorService.load.and.returnValue(
        of({
          Document: { Report: { Name: 'NEW', ReportStyle: DocumentStyle.WordDocument, FriendlyName: 'OldFriendly', Tracer: 'OldTracer', Comments: '' }, Functions: [] },
          ConcurrencyToken: 'tok2',
        } as never)
      );
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: 'NewFriendly', Tracer: 'NewTracer', Comments: '' });
      const { FriendlyName, Tracer } = component['theForm'].controls;
      expect(Tracer.value).toBe('NewTracer');
      expect(FriendlyName.value).toBe('NewFriendly');
    });

    it('shows the server message when the rename is refused', () => {
      saveDocument();
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: false, Message: 'Name in use.' }));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lastMessage()).toBe('Name in use.');
      expect(editorService.load).not.toHaveBeenCalled();
    });

    it('falls back to the default message on a refused rename without text', () => {
      saveDocument();
      reportingService.renameDocumentDefinition.and.returnValue(of(null as never));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lastMessage()).toBe('DOC has NOT been changed to NEW.');
    });

    it('shows the server error text when the rename call fails', () => {
      saveDocument();
      reportingService.renameDocumentDefinition.and.returnValue(throwError(() => ({ error: 'Boom' })));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lastMessage()).toBe('Boom');
    });

    it('falls back to the default message when the rename error has no body', () => {
      saveDocument();
      reportingService.renameDocumentDefinition.and.returnValue(throwError(() => ({})));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lastMessage()).toBe('DOC has NOT been changed to NEW.');
    });

    it('opens with empty name, OID and details when the document and form have none', () => {
      confirmDoc('Doc');
      component['theData'] = { ...component['theData'], Name: undefined, OID: undefined };
      const { FriendlyName, Tracer, Comments } = component['theForm'].controls;
      [FriendlyName, Tracer, Comments].forEach((c) => c.setValue(null as never));
      emitting('applied');
      component.openDocumentDetails();
      const state = lastInitialState();
      expect([state['reportName'], state['reportOid']]).toEqual(['', 0]);
      expect([state['friendlyName'], state['tracer'], state['comments']]).toEqual(['', '', '']);
    });

    it('a saved document without RTKR cannot rename even when editable', () => {
      saveDocument();
      component.canRename.set(false);
      emitting('applied');
      component.openDocumentDetails();
      expect(lastInitialState()['canRename']).toBeFalse();
    });

    it('re-applies a Comments-only change after the rename reload', () => {
      saveDocument();
      spyOrReset(component, 'updateMyFooter').and.stub();
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: true, Message: '' }));
      editorService.load.and.returnValue(
        of({
          Document: { Report: { Name: 'NEW', ReportStyle: DocumentStyle.WordDocument, FriendlyName: '', Tracer: '', Comments: '' }, Functions: [] },
          ConcurrencyToken: 'tok2',
        } as never)
      );
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: 'NewComments' });
      expect(component['theForm'].controls.Comments.value).toBe('NewComments');
    });

    it('treats null form details as empty when deciding nothing is pending', () => {
      saveDocument();
      spyOrReset(component, 'updateMyFooter').and.stub();
      const { FriendlyName, Tracer, Comments } = component['theForm'].controls;
      [FriendlyName, Tracer, Comments].forEach((c) => c.setValue(null as never));
      component['theForm'].markAsPristine();
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: true, Message: '' }));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(editorService.load).toHaveBeenCalledWith('NEW');
    });

    it('AB#1785311: suppresses the >20-character view warning for documents', () => {
      confirmDoc('Doc');
      emitting('applied');
      component.openDocumentDetails();
      expect(lastInitialState()['viewNameWarning']).toBeFalse();
    });

    it('AB#1785311: releases its own lock before renaming, then reloads under the new name', () => {
      saveDocument();
      component['theData'] = { ...component['theData'], LockID: 42 };
      spyOrReset(component, 'updateMyFooter').and.stub();
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: true, Message: '' }));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(reportingService.releaseReporTrackLock).toHaveBeenCalledOnceWith(42);
      expect(reportingService.releaseReporTrackLock).toHaveBeenCalledBefore(reportingService.renameDocumentDefinition);
      expect(reportingService.renameDocumentDefinition).toHaveBeenCalledWith(5, 'DOC', 'NEW');
      expect(editorService.load).toHaveBeenCalledOnceWith('NEW');
    });

    it('AB#1785311: waits for the lock release before renaming', () => {
      saveDocument();
      component['theData'] = { ...component['theData'], LockID: 42 };
      const released = new Subject<boolean>();
      reportingService.releaseReporTrackLock.and.returnValue(released);
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: false, Message: 'x' }));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(reportingService.renameDocumentDefinition).not.toHaveBeenCalled();
      released.next(true);
      released.complete();
      expect(reportingService.renameDocumentDefinition).toHaveBeenCalledWith(5, 'DOC', 'NEW');
    });

    it('AB#1785311: clears the released LockID before the rename call', () => {
      saveDocument();
      component['theData'] = { ...component['theData'], LockID: 42 };
      let lockAtRename: number | undefined;
      reportingService.renameDocumentDefinition.and.callFake(() => {
        lockAtRename = component['theData'].LockID;
        return of({ Renamed: false, Message: 'x' });
      });
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lockAtRename).toBe(0);
    });

    it('AB#1785311: still renames when the lock release fails', () => {
      saveDocument();
      component['theData'] = { ...component['theData'], LockID: 42 };
      spyOrReset(component, 'updateMyFooter').and.stub();
      reportingService.releaseReporTrackLock.and.returnValue(throwError(() => ({})));
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: true, Message: '' }));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(reportingService.renameDocumentDefinition).toHaveBeenCalledWith(5, 'DOC', 'NEW');
      expect(editorService.load).toHaveBeenCalledOnceWith('NEW');
    });

    it('AB#1785311: a refused rename reloads under the old name to re-take the released lock', () => {
      saveDocument();
      component['theData'] = { ...component['theData'], LockID: 42 };
      reportingService.renameDocumentDefinition.and.returnValue(of({ Renamed: false, Message: 'Name in use.' }));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lastMessage()).toBe('Name in use.');
      expect(editorService.load).toHaveBeenCalledOnceWith('DOC');
    });

    it('AB#1785311: a failed rename call reloads under the old name to re-take the released lock', () => {
      saveDocument();
      component['theData'] = { ...component['theData'], LockID: 42 };
      reportingService.renameDocumentDefinition.and.returnValue(throwError(() => ({ error: 'Boom' })));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(lastMessage()).toBe('Boom');
      expect(editorService.load).toHaveBeenCalledOnceWith('DOC');
    });

    it('AB#1785311: without a held lock a failed rename does not reload', () => {
      saveDocument();
      component['theData'] = { ...component['theData'], LockID: 0 };
      reportingService.renameDocumentDefinition.and.returnValue(throwError(() => ({ error: 'Boom' })));
      const applied = emitting('applied');
      component.openDocumentDetails();
      applied.next({ Name: 'NEW', FriendlyName: '', Tracer: '', Comments: '' });
      expect(reportingService.releaseReporTrackLock).toHaveBeenCalledWith(0);
      expect(editorService.load).not.toHaveBeenCalled();
    });
  });

  describe('display fields', () => {
    /** Reconciliation (`liveMergeFieldNames`) treats every field as still present in the live body by default. */
    beforeEach(() => {
      bridge.request.and.callFake((type: string) =>
        type === 'rtd:findMergeFields'
          ? Promise.resolve({ type: 'rtd:found', v: 1, hits: [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }] })
          : Promise.resolve({ type: 'rtd:inserted', v: 1 })
      );
    });

    it('reports when no fields are defined', async () => {
      confirmDoc();
      await component.openDisplayFields();
      expect(lastMessage()).toBe('No fields are defined to the report.');
      expect(modalService.show.calls.count()).toBe(1);
    });

    it('opens with the candidates and keeps the applied key fields', async () => {
      confirmDoc();
      component['defaultFields'] = [{ FieldCode: wordFieldCode('Last_Name'), DisplayName: 'Last Name' }] as never;
      const applied = emitting('applied');
      await component.openDisplayFields();
      const candidates = lastInitialState()['candidates'] as { mergeName: string }[];
      expect(candidates.length).toBe(1);
      expect(lastInitialState()['documentName']).toBe('MY_DOC');
      applied.next([{ FieldName: 'A' }]);
      expect(component['keyFields']).toEqual([{ FieldName: 'A' }] as never);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('drops a candidate and a previously-selected field no longer in the live document', async () => {
      confirmDoc();
      component['defaultFields'] = [
        { FieldCode: wordFieldCode('Last_Name'), DisplayName: 'Last Name' },
        { FieldCode: wordFieldCode('Removed_Field'), DisplayName: 'Removed Field' },
      ] as never;
      component['keyFields'] = [{ FieldCode: wordFieldCode('Removed_Field'), DisplayName: 'Removed Field' }] as never;
      bridge.request.and.callFake((type: string, payload?: { prefix?: string }) =>
        type === 'rtd:findMergeFields'
          ? Promise.resolve({
              type: 'rtd:found',
              v: 1,
              hits: payload?.prefix === 'Removed_Field' ? [] : [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }],
            })
          : Promise.resolve({ type: 'rtd:inserted', v: 1 })
      );
      await component.openDisplayFields();
      const candidates = lastInitialState()['candidates'] as { mergeName: string }[];
      expect(candidates.map((c) => c.mergeName)).toEqual(['Last_Name']);
      expect(lastInitialState()['keyFields']).toEqual([]);
    });

    it('includes a field added this session even though defaultFields has not caught up yet', async () => {
      confirmDoc();
      addField('Last Name');
      await component.openDisplayFields();
      const candidates = lastInitialState()['candidates'] as { mergeName: string }[];
      expect(candidates.map((c) => c.mergeName)).toEqual(['Patient_Last_Name']);
    });

    it('an applied null list clears the key fields', async () => {
      confirmDoc();
      addField('Last Name');
      component['defaultFields'] = [{ FieldCode: wordFieldCode('Last_Name'), DisplayName: 'Last Name' }] as never;
      component['keyFields'] = [{ FieldName: 'A' }] as never;
      const applied = emitting('applied');
      await component.openDisplayFields();
      applied.next(null);
      expect(component['keyFields']).toEqual([]);
    });

    it('passes the read-only flag through', async () => {
      confirmDoc();
      addField('Last Name');
      component['defaultFields'] = [{ FieldCode: wordFieldCode('Last_Name'), DisplayName: 'Last Name' }] as never;
      component.readOnly.set(true);
      await component.openDisplayFields();
      expect(lastInitialState()['readOnly']).toBeTrue();
    });

    it('keeps the loaded display name when a session field shares its merge name', async () => {
      confirmDoc();
      addField('Last Name');
      component['defaultFields'] = [{ FieldCode: wordFieldCode('Patient_Last_Name'), DisplayName: 'Surname' }] as never;
      await component.openDisplayFields();
      const candidates = lastInitialState()['candidates'] as { mergeName: string; displayName: string }[];
      expect(candidates).toEqual([{ mergeName: 'Patient_Last_Name', displayName: 'Surname' }]);
    });

    it('drops field metadata with no field code', async () => {
      confirmDoc();
      component['defaultFields'] = [{}] as never;
      component['keyFields'] = [{}] as never;
      await component.openDisplayFields();
      expect(lastMessage()).toBe('No fields are defined to the report.');
    });

    it('keeps a field when the live-body search fails', async () => {
      confirmDoc();
      component['defaultFields'] = [{ FieldCode: wordFieldCode('Last_Name'), DisplayName: 'Last Name' }] as never;
      bridge.request.and.callFake((type: string) =>
        type === 'rtd:findMergeFields' ? Promise.reject(new Error('down')) : Promise.resolve({ type: 'rtd:inserted', v: 1 })
      );
      await component.openDisplayFields();
      const candidates = lastInitialState()['candidates'] as { mergeName: string }[];
      expect(candidates.map((c) => c.mergeName)).toEqual(['Last_Name']);
    });
  });

  describe('format date/time', () => {
    it('reports when there are no date or time fields', () => {
      confirmDoc();
      addField('Last Name');
      component.openFormatDateTime();
      expect(lastMessage()).toBe('No date or time fields are defined to this report.');
    });

    it('lists the date fields and keeps the applied formats', () => {
      confirmDoc();
      addField('Admit Date', SqlDataType.Date);
      const applied = emitting('applied');
      component.openFormatDateTime();
      const fields = lastInitialState()['fields'] as { dataType: number }[];
      expect(fields.length).toBe(1);
      expect(fields[0].dataType).toBe(SqlDataType.Date);
      applied.next([{ FieldName: 'F' }]);
      expect(component['defaultFields']).toEqual([{ FieldName: 'F' }] as never);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('an applied null list clears the default fields', () => {
      confirmDoc();
      addField('Admit Date', SqlDataType.DateTime);
      component['defaultFields'] = [{ FieldName: 'F' }] as never;
      const applied = emitting('applied');
      component.openFormatDateTime();
      applied.next(null);
      expect(component['defaultFields']).toEqual([]);
    });

    it('lists a date field added twice only once', () => {
      confirmDoc();
      addField('Admit Date', SqlDataType.Date);
      addField('Admit Date', SqlDataType.Date);
      emitting('applied');
      component.openFormatDateTime();
      expect((lastInitialState()['fields'] as unknown[]).length).toBe(1);
    });

    it('format date/time tolerates a dialog without an applied emitter', () => {
      confirmDoc();
      addField('Admit Date', SqlDataType.Date);
      const before = component['defaultFields'];
      component.openFormatDateTime();
      expect(component['defaultFields']).toBe(before);
    });

    it('closing the no-fields message needs no callback', () => {
      confirmDoc();
      component.openFormatDateTime();
      const ref = modalService.show.calls.mostRecent().returnValue as unknown as FakeRef;
      expect(() => ref.onHidden.next()).not.toThrow();
    });
  });

  describe('order by', () => {
    it('replaces the definition with the applied report and reloads the source trees', () => {
      confirmDoc();
      const applied = emitting('applied');
      component.openOrderBy();
      expect(lastInitialState()['sortOnly']).toBeTrue();
      const report = { ...component['theData'], Name: 'ORDERED' };
      reportingService.getDataSourceTree.calls.reset();
      applied.next(report);
      expect(component['theData']).toBe(report);
      expect(component['theForm'].dirty).toBeTrue();
    });
  });

  describe('label options', () => {
    it('does nothing when the document is read-only', fakeAsync(() => {
      component.readOnly.set(true);
      settle(component.openLabelOptions());
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('stores the chosen label and marks the definition changed', fakeAsync(() => {
      confirmDoc('Lbl', '4');
      const applied = emitting('applied');
      settle(component.openLabelOptions());
      expect(lastInitialState()['chosenLabel']).toEqual(jasmine.objectContaining({ Name: '5160' }));
      applied.next({ LabelName: 'L1' });
      flushMicrotasks();
      expect(component['extras'].ChosenLabel).toEqual({ LabelName: 'L1' } as never);
      expect(component['theForm'].dirty).toBeTrue();
    }));

    it('toasts when the label size cannot be applied', fakeAsync(() => {
      confirmDoc('Lbl', '4');
      component.documentStyle.set(DocumentStyle.WordLabels);
      bridge.request.and.rejectWith(new Error('no page'));
      const applied = emitting('applied');
      settle(component.openLabelOptions());
      applied.next({ LabelName: 'L1' });
      flushMicrotasks();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to apply the label size', 'no page');
    }));

    it('sets the page geometry for a labels document', fakeAsync(() => {
      confirmDoc('Lbl', '4');
      component.documentStyle.set(DocumentStyle.WordLabels);
      const applied = emitting('applied');
      settle(component.openLabelOptions());
      bridge.request.calls.reset();
      applied.next({ LabelName: 'L1' });
      flushMicrotasks();
      expect(bridge.request.calls.allArgs().some((a) => a[0] === 'rtd:setPage') || toast.ErrorToast.calls.count() > 0).toBeTrue();
    }));

    it('passes a null label when none is chosen and tolerates no applied emitter', fakeAsync(() => {
      confirmDoc();
      component['extras'] = { ...component['extras'], ChosenLabel: undefined };
      settle(component.openLabelOptions());
      expect(lastInitialState()['chosenLabel']).toBeNull();
      expect(component['extras'].ChosenLabel).toBeUndefined();
    }));
  });

  describe('envelope options', () => {
    it('does nothing when the document is read-only', fakeAsync(() => {
      component.readOnly.set(true);
      settle(component.openEnvelopeOptions());
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('stores the envelope size and applies the page geometry', fakeAsync(() => {
      confirmDoc('Env', '3');
      component.documentStyle.set(DocumentStyle.WordEnvelope);
      const applied = emitting('applied');
      settle(component.openEnvelopeOptions());
      expect(lastInitialState()['envelopeSize']).toBe('Size 10');
      bridge.request.calls.reset();
      applied.next({ envelopeSize: '#10', height: 4, width: 9 });
      flushMicrotasks();
      expect(component['extras'].EnvelopeSize).toBe('#10');
      expect(component['extras'].EnvelopeHeight).toBe(4);
      expect(component['extras'].EnvelopeWidth).toBe(9);
      expect(bridge.request).toHaveBeenCalledWith('rtd:setPage', jasmine.anything());
      expect(component['theForm'].dirty).toBeTrue();
    }));

    it('toasts when the envelope size cannot be applied', fakeAsync(() => {
      confirmDoc('Env', '3');
      component.documentStyle.set(DocumentStyle.WordEnvelope);
      const applied = emitting('applied');
      settle(component.openEnvelopeOptions());
      bridge.request.and.rejectWith(new Error('no page'));
      applied.next({ envelopeSize: '#10', height: 4, width: 9 });
      flushMicrotasks();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to apply the envelope size', 'no page');
    }));

    it('a non-envelope document sets no page geometry', fakeAsync(() => {
      confirmDoc('Doc');
      const applied = emitting('applied');
      settle(component.openEnvelopeOptions());
      bridge.request.calls.reset();
      applied.next({ envelopeSize: '#10', height: 4, width: 9 });
      flushMicrotasks();
      expect(bridge.request).not.toHaveBeenCalled();
    }));

    it('defaults the size, height and width when the extras carry none', fakeAsync(() => {
      confirmDoc();
      component['extras'] = { ...component['extras'], EnvelopeSize: undefined, EnvelopeHeight: undefined, EnvelopeWidth: undefined };
      settle(component.openEnvelopeOptions());
      expect(lastInitialState()['envelopeSize']).toBe('');
      expect(lastInitialState()['height']).toBe(0);
      expect(lastInitialState()['width']).toBe(0);
    }));
  });

  describe('user prompts', () => {
    it('onPromptsClicked opens the dialog when no prompts exist', fakeAsync(() => {
      component.onPromptsClicked();
      flushMicrotasks();
      expect(modalService.show).toHaveBeenCalledTimes(1);
      expect(component.activePanel()).toBeNull();
    }));

    it('onPromptsClicked opens the insert panel when prompts exist', () => {
      component.prompts.set([{ promptNumber: 1, text: 'A' }]);
      component.onPromptsClicked();
      expect(component.activePanel()).toBe('prompts');
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('does not open when the document is read-only', fakeAsync(() => {
      component.readOnly.set(true);
      settle(component.openUserPrompts());
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('saved prompts rename the merge fields then rebuild the prompt items', fakeAsync(() => {
      confirmDoc();
      const saved = emitting('saved');
      settle(component.openUserPrompts());
      saved.next({
        prompts: [{ promptNumber: 1, text: 'Name' }],
        renames: [{ oldName: 'a', newName: 'b' }],
        removedMergeNames: [],
      });
      flushMicrotasks();
      expect(bridge.request).toHaveBeenCalledWith('rtd:renameMergeField', { oldName: 'a', newName: 'b' });
      expect(component.prompts()).toEqual([{ promptNumber: 1, text: 'Name' }]);
      expect(component['theForm'].dirty).toBeTrue();
    }));

    it('a failed rename toasts but still applies the prompts', fakeAsync(() => {
      confirmDoc();
      bridge.request.and.rejectWith(new Error('rename failed'));
      const saved = emitting('saved');
      settle(component.openUserPrompts());
      saved.next({
        prompts: [{ promptNumber: 1, text: 'Name' }],
        renames: [{ oldName: 'a', newName: 'b' }],
        removedMergeNames: [],
      });
      flushMicrotasks();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to rename the prompt fields', 'rename failed');
      expect(component.prompts()).toEqual([{ promptNumber: 1, text: 'Name' }]);
    }));

    // Without this, a prompt still placed in the body refused the save instead of matching legacy's
    // `DeletePrompt` (`ReporTrack.vb:6562-6598`), which deletes the Word field directly.
    it('a cleared prompt deletes its merge field from the body instead of blocking the save', fakeAsync(() => {
      confirmDoc();
      bridge.request.and.resolveTo({ type: 'rtd:ok', v: 1 });
      const saved = emitting('saved');
      settle(component.openUserPrompts());
      saved.next({ prompts: [], renames: [], removedMergeNames: ['Prompt_2_B'] });
      flushMicrotasks();
      expect(bridge.request).toHaveBeenCalledWith('rtd:deleteMergeField', { name: 'Prompt_2_B' });
      expect(component.prompts()).toEqual([]);
    }));

    it('a failed delete toasts but still applies the prompts', fakeAsync(() => {
      confirmDoc();
      bridge.request.and.rejectWith(new Error('delete failed'));
      const saved = emitting('saved');
      settle(component.openUserPrompts());
      saved.next({ prompts: [], renames: [], removedMergeNames: ['Prompt_2_B'] });
      flushMicrotasks();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to remove the prompt field from the document', 'delete failed');
      expect(component.prompts()).toEqual([]);
    }));
  });

  describe('collectPromptAnswers', () => {
    const collect = () => component['collectPromptAnswers']();

    it('returns {} without a dialog when there are no prompts and no prompt fields', fakeAsync(() => {
      bridge.request.and.resolveTo({ type: 'rtd:found', v: 1, hits: [] });
      expect(settle(collect())).toEqual({});
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('treats a failed prompt-field search as no hits', fakeAsync(() => {
      bridge.request.and.rejectWith(new Error('x'));
      expect(settle(collect())).toEqual({});
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('warns "No Prompt Data Is Set." when prompt fields exist but no prompts are defined', fakeAsync(() => {
      bridge.request.and.resolveTo({ type: 'rtd:found', v: 1, hits: [{ subDocument: 'main', index: 0 }] });
      scripted(messageStep('OK'));
      expect(settle(collect())).toEqual({});
      expect(lastMessage()).toBe('No Prompt Data Is Set.');
    }));

    it('returns the answers when every prompt is answered', fakeAsync(() => {
      component.prompts.set([{ promptNumber: 1, text: 'A' }, { promptNumber: 2, text: 'B' }]);
      scripted(promptStep({ A: 'x', B: 'y' }));
      expect(settle(collect())).toEqual({ A: 'x', B: 'y' });
      expect(lastInitialState()['prompts']).toEqual(['A', 'B']);
    }));

    it('returns a blank answer without an unanswered-prompts confirmation', fakeAsync(() => {
      component.prompts.set([{ promptNumber: 1, text: 'A' }, { promptNumber: 2, text: 'B' }]);
      scripted(promptStep({ A: 'x', B: '  ' }));
      expect(settle(collect())).toEqual({ A: 'x', B: '  ' });
      expect(modalService.show).toHaveBeenCalledTimes(1);
    }));

    it('cancelling the prompts dialog returns null', fakeAsync(() => {
      component.prompts.set([{ promptNumber: 1, text: 'A' }]);
      scripted({ content: { save: new Subject() } });
      expect(settle(collect())).toBeNull();
    }));

    it('a null save value is treated as no answers', fakeAsync(() => {
      component.prompts.set([{ promptNumber: 1, text: 'A' }]);
      scripted(promptStep(null as never));
      expect(settle(collect())).toEqual({});
    }));
  });

  describe('protect and password loop', () => {
    it('protectDocument does nothing when the password dialog is cancelled', fakeAsync(() => {
      scripted(passwordStep(null));
      settle(component.protectDocument());
      expect(bridge.request).not.toHaveBeenCalled();
      expect(initialStateOf(0)['title']).toBe('Protect Document');
    }));

    it('protectDocument sends the password and marks the definition changed', fakeAsync(() => {
      bridge.request.and.resolveTo({ type: 'rtd:protection', v: 1, isProtected: true });
      scripted(passwordStep('secret'));
      expect(settle(component.protectDocument())).toBeTrue();
      expect(bridge.request).toHaveBeenCalledWith('rtd:protect', { password: 'secret' });
      expect(component['theForm'].dirty).toBeTrue();
      expect(component['theData'].ProtectPassword).toBe('secret');
    }));

    it('protectDocument leaves the definition untouched when the page does not protect it', fakeAsync(() => {
      bridge.request.and.resolveTo({ type: 'rtd:protection', v: 1, isProtected: false });
      scripted(passwordStep('secret'));
      expect(settle(component.protectDocument())).toBeFalse();
      expect(component['theForm'].dirty).toBeFalse();
    }));

    it('protectDocument toasts when the editor does not respond', fakeAsync(() => {
      bridge.request.and.rejectWith(new Error('timeout'));
      scripted(passwordStep('secret'));
      expect(settle(component.protectDocument())).toBeFalse();
      expect(toast.ErrorToast).toHaveBeenCalledWith('The document editor did not respond', 'timeout');
      expect(component['theForm'].dirty).toBeFalse();
    }));

    describe('unprotect before editing', () => {
      beforeEach(() => {
        bridge.isProtected.set(true);
        bridge.request.and.callFake(async (type: string, payload?: { password?: string }) =>
          type === 'rtd:unprotect'
            ? { type: 'rtd:ok', v: 1, isProtected: payload?.password !== 'good' }
            : { type: 'rtd:ok', v: 1 }
        );
      });

      it('answering No leaves the document protected', fakeAsync(() => {
        scripted(messageStep('No'));
        settle(component.openLabelOptions());
        expect(modalService.show).toHaveBeenCalledTimes(1);
        expect(bridge.request).not.toHaveBeenCalled();
      }));

      it('dismissing the prompt leaves the document protected', fakeAsync(() => {
        scripted(messageStep());
        settle(component.openLabelOptions());
        expect(modalService.show).toHaveBeenCalledTimes(1);
      }));

      it('prompts even with a stored password (legacy clears it) and the dialog opens', fakeAsync(() => {
        component['theData'] = { ...component['theData'], ProtectPassword: 'good' };
        scripted(messageStep('Yes'), passwordStep('good'), { content: { applied: new Subject() } });
        settle(component.openLabelOptions());
        expect(modalService.show).toHaveBeenCalledTimes(3);
        expect(initialStateOf(1)['title']).toBe('Password Entry');
        expect(initialStateOf(1)['errorText']).toBe('');
        expect(component['theForm'].dirty).toBeTrue();
      }));

      it('retries after a wrong password and shows the error text', fakeAsync(() => {
        scripted(messageStep('Yes'), passwordStep('bad'), passwordStep('good'), { content: { applied: new Subject() } });
        settle(component.openLabelOptions());
        expect(modalService.show).toHaveBeenCalledTimes(4);
        expect(initialStateOf(2)['errorText']).toBe('Password is not correct.');
      }));

      it('cancelling the password dialog aborts the action', fakeAsync(() => {
        scripted(messageStep('Yes'), passwordStep('bad'), passwordStep(null));
        settle(component.openLabelOptions());
        expect(modalService.show).toHaveBeenCalledTimes(3);
        expect(component['theForm'].dirty).toBeFalse();
      }));

      it('a failing unprotect request counts as a wrong password', fakeAsync(() => {
        bridge.request.and.rejectWith(new Error('x'));
        scripted(messageStep('Yes'), passwordStep('anything'), passwordStep(null));
        settle(component.openLabelOptions());
        expect(initialStateOf(2)['errorText']).toBe('Password is not correct.');
      }));

      it('Unprotect goes straight to the password (no confirm) and unprotects', fakeAsync(() => {
        scripted(passwordStep('bad'), passwordStep('good'));
        settle(component.unprotectDocument());
        expect(modalService.show).toHaveBeenCalledTimes(2);
        expect(initialStateOf(0)['title']).toBe('Password Entry');
        expect(initialStateOf(1)['errorText']).toBe('Password is not correct.');
        expect(bridge.request).toHaveBeenCalledWith('rtd:unprotect', { password: 'good' });
        expect(component['theForm'].dirty).toBeTrue();
      }));

      it('Unprotect does nothing when the document is not protected', fakeAsync(() => {
        bridge.isProtected.set(false);
        settle(component.unprotectDocument());
        expect(modalService.show).not.toHaveBeenCalled();
        expect(bridge.request).not.toHaveBeenCalled();
      }));

      it('openEnvelopeOptions shares the same guard', fakeAsync(() => {
        scripted(messageStep('No'));
        settle(component.openEnvelopeOptions());
        expect(modalService.show).toHaveBeenCalledTimes(1);
      }));
    });

    describe('saving a protected document', () => {
      beforeEach(() => {
        spyOn(component, 'afterSuccessfulSave');
        bridge.request.and.callFake(async (type: string, payload?: { password?: string }) =>
          type === 'rtd:checkProtectionPassword'
          ? { type: 'rtd:protectionPassword', v: 1, verifiable: true, valid: payload?.password === 'pw' }
          : type === 'rtd:getBody'
          ? { type: 'rtd:body', v: 1, docxBase64: 'QUJD' }
          : type === 'rtd:findMergeFields'
            ? { type: 'rtd:found', v: 1, hits: [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }] }
            : { type: 'rtd:ok', v: 1 }
        );
        confirmDoc();
        bridge.ready.set(true);
        bridge.isProtected.set(true);
        const details = detailsSection(component['theData']);
        component['theData'] = {
          ...component['theData'],
          ReportItems: [
            ...component['theData'].ReportItems,
            { OID: -9, Type: ReportItemType.SqlDataField, DisplayName: 'Last Name', ContainerReportItemOID: details.OID },
          ],
        };
      });

      it('cancelling the save password aborts the save', fakeAsync(() => {
        scripted(passwordStep(null));
        settle(component.saveForm());
        expect(initialStateOf(0)['title']).toBe('Password Entry');
        expect(editorService.save).not.toHaveBeenCalled();
      }));

      it('stores the entered password on the saved definition', fakeAsync(() => {
        scripted(passwordStep('pw'));
        settle(component.saveForm());
        const report = editorService.save.calls.mostRecent().args[0].Document.Report;
        expect(report.IsProtected).toBeTrue();
        expect(report.ProtectPassword).toBe('pw');
      }));
    });

    describe('strip toggles save at once', () => {
      let afterSave: jasmine.Spy;
      let store: DocumentOpenPasswordStore;
      const lastRequest = () => editorService.save.calls.mostRecent().args[0];
      const toastArg = (): { header: string; secondary: string } => afterSave.calls.mostRecent().args[4];

      beforeEach(() => {
        afterSave = spyOn(component, 'afterSuccessfulSave');
        store = TestBed.inject(DocumentOpenPasswordStore);
        bridge.request.and.callFake(async (type: string, payload?: { password?: string }) => {
          if (type === 'rtd:protect') {
            bridge.isProtected.set(true);
            return { type: 'rtd:protection', v: 1, isProtected: true };
          }
          if (type === 'rtd:unprotect') {
            const ok = payload?.password === 'pw';
            if (ok) {
              bridge.isProtected.set(false);
            }
            return { type: 'rtd:protection', v: 1, isProtected: !ok };
          }
          if (type === 'rtd:checkProtectionPassword') {
            return { type: 'rtd:protectionPassword', v: 1, verifiable: true, valid: payload?.password === 'pw' };
          }
          if (type === 'rtd:getBody') {
            return { type: 'rtd:body', v: 1, docxBase64: 'QUJD' };
          }
          if (type === 'rtd:findMergeFields') {
            return { type: 'rtd:found', v: 1, hits: [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }] };
          }
          return { type: 'rtd:ok', v: 1 };
        });
        confirmDoc();
        bridge.ready.set(true);
        const details = detailsSection(component['theData']);
        component['theData'] = {
          ...component['theData'],
          ReportItems: [
            ...component['theData'].ReportItems,
            { OID: -9, Type: ReportItemType.SqlDataField, DisplayName: 'Last Name', ContainerReportItemOID: details.OID },
          ],
        };
        component['theForm'].markAsPristine();
      });

      afterEach(() => store.forget(component['theData']?.Name ?? ''));

      it('Protect protects, saves with the new password without asking again, and toasts', fakeAsync(() => {
        scripted(passwordStep('pw'));
        settle(component.toggleProtection());
        expect(modalService.show).toHaveBeenCalledTimes(1);
        expect(editorService.save).toHaveBeenCalledTimes(1);
        expect(lastRequest().Document.Report.IsProtected).toBeTrue();
        expect(lastRequest().Document.Report.ProtectPassword).toBe('pw');
        expect(toastArg().header).toBe('Document Protected');
      }));

      it('Unprotect unprotects with the right password, saves, and toasts', fakeAsync(() => {
        bridge.isProtected.set(true);
        scripted(passwordStep('bad'), passwordStep('pw'));
        settle(component.toggleProtection());
        expect(initialStateOf(1)['errorText']).toBe('Password is not correct.');
        expect(editorService.save).toHaveBeenCalledTimes(1);
        expect(lastRequest().Document.Report.IsProtected).toBeFalse();
        expect(lastRequest().Document.Report.ProtectPassword).toBe('');
        expect(toastArg().header).toBe('Protection Removed');
      }));

      it('cancelling the password saves nothing', fakeAsync(() => {
        scripted(passwordStep(null));
        settle(component.toggleProtection());
        expect(editorService.save).not.toHaveBeenCalled();
      }));

      it('a Protect the page does not apply saves nothing', fakeAsync(() => {
        bridge.request.and.rejectWith(new Error('timeout'));
        scripted(passwordStep('pw'));
        settle(component.toggleProtection());
        expect(editorService.save).not.toHaveBeenCalled();
      }));

      it('asks before also saving other unsaved changes; No stops before any prompt', fakeAsync(() => {
        component['theForm'].markAsDirty();
        scripted(messageStep('No'));
        settle(component.toggleProtection());
        expect(String(lastMessage())).toContain('Protect saves the document right away');
        expect(modalService.show).toHaveBeenCalledTimes(1);
        expect(editorService.save).not.toHaveBeenCalled();
      }));

      it('Yes to saving other unsaved changes carries on', fakeAsync(() => {
        component['theForm'].markAsDirty();
        scripted(messageStep('Yes'), passwordStep('pw'));
        settle(component.toggleProtection());
        expect(editorService.save).toHaveBeenCalledTimes(1);
      }));

      it('does nothing when read-only or already saving', fakeAsync(() => {
        component.readOnly.set(true);
        settle(component.toggleProtection());
        settle(component.toggleEncryption());
        component.readOnly.set(false);
        component.saving.set(true);
        settle(component.toggleProtection());
        settle(component.toggleEncryption());
        expect(modalService.show).not.toHaveBeenCalled();
      }));

      it('Encrypt asks the new password twice and saves with EncryptionAction Encrypt', fakeAsync(() => {
        scripted(passwordStep('open'));
        settle(component.toggleEncryption());
        expect(initialStateOf(0)['title']).toBe('Encrypt Document');
        expect(initialStateOf(0)['confirm']).toBeTrue();
        expect(lastRequest().EncryptionAction).toBe('Encrypt');
        expect(lastRequest().EncryptionPassword).toBe('open');
        expect(lastRequest().EncryptionType).toBeNull();
        expect(toastArg().header).toBe('Document Encrypted');
        expect(component.isEncrypted()).toBeTrue();
        expect(store.get(component['theData'].Name ?? '')).toBe('open');
      }));

      it('cancelling the Encrypt password saves nothing', fakeAsync(() => {
        scripted(passwordStep(null));
        settle(component.toggleEncryption());
        expect(editorService.save).not.toHaveBeenCalled();
        expect(component.isEncrypted()).toBeFalse();
      }));

      it('Decrypt checks the current password, saves with EncryptionAction Decrypt and forgets it', fakeAsync(() => {
        const name = component['theData'].Name ?? '';
        component['encryptionType'] = 'Strong';
        store.set(name, 'open');
        scripted(passwordStep('bad'), passwordStep('open'));
        settle(component.toggleEncryption());
        expect(initialStateOf(0)['title']).toBe('Decrypt Document');
        expect(initialStateOf(1)['errorText']).toBe('Password is not correct.');
        expect(lastRequest().EncryptionAction).toBe('Decrypt');
        expect(lastRequest().EncryptionPassword).toBe('open');
        expect(toastArg().header).toBe('Encryption Removed');
        expect(component.isEncrypted()).toBeFalse();
        expect(store.get(name)).toBeNull();
      }));

      it('cancelling the Decrypt password keeps the template encrypted', fakeAsync(() => {
        component['encryptionType'] = 'Strong';
        scripted(passwordStep(null));
        settle(component.toggleEncryption());
        expect(editorService.save).not.toHaveBeenCalled();
        expect(component.isEncrypted()).toBeTrue();
      }));

      it('a failed save changes nothing: still plain, no password kept, nothing pending', fakeAsync(() => {
        editorService.save.and.returnValue(of({ Saved: false, Message: 'No.' } as never));
        scripted(passwordStep('open'));
        settle(component.toggleEncryption());
        expect(lastRequest().EncryptionAction).toBe('Encrypt');
        expect(component.isEncrypted()).toBeFalse();
        expect(store.get(component['theData'].Name ?? '')).toBeNull();
        editorService.save.and.returnValue(of({ Saved: true, OID: 77, ConcurrencyToken: 'tok' } as never));
        settle(component.saveForm());
        expect(lastRequest().EncryptionAction).toBeUndefined();
        // The failed toggle save's toast does not carry over to the next save.
        expect(toastArg().header).toBe('Save Success!');
      }));

      it('a plain Save afterwards shows the usual toast', fakeAsync(() => {
        scripted(passwordStep('pw'));
        settle(component.toggleProtection());
        settle(component.saveForm());
        expect(toastArg().header).toBe('Save Success!');
      }));
    });
  });

  // AB#1793332: chips must show when the body is locked (user cancelled the password prompt)
  describe('body-lock state header chips (AB#1793332)', () => {
    beforeEach(() => confirmDoc());

    describe('isEncrypted()', () => {
      // bodyLock = 'encrypted' is set when the user cancels the password; encryptionType stays null
      it('returns true when bodyLock is "encrypted" even though encryptionType is null', () => {
        component['bodyLock'].set('encrypted');
        expect(component.isEncrypted()).toBeTrue();
      });

      // bodyLock = 'unsupported' is set when the doc uses an encryption format the editor cannot open
      it('returns true when bodyLock is "unsupported"', () => {
        component['bodyLock'].set('unsupported');
        expect(component.isEncrypted()).toBeTrue();
      });

      // Plain unencrypted document: both bodyLock and encryptionType are falsy — no regression
      it('returns false when bodyLock is empty and encryptionType is null (plain document)', () => {
        component['bodyLock'].set('');
        expect(component.isEncrypted()).toBeFalse();
      });
    });

    describe('isProtectedFromMetadata()', () => {
      // Locked + IsProtected true from D1 metadata: show the chip via metadata fallback
      it('returns true when bodyLock is "encrypted" and theData.IsProtected is true', () => {
        component['bodyLock'].set('encrypted');
        component['theData'] = { ...component['theData'], IsProtected: true };
        expect(component.isProtectedFromMetadata()).toBeTrue();
      });

      // Locked but protection not set: chip must not appear
      it('returns false when bodyLock is "encrypted" but theData.IsProtected is false', () => {
        component['bodyLock'].set('encrypted');
        component['theData'] = { ...component['theData'], IsProtected: false };
        expect(component.isProtectedFromMetadata()).toBeFalse();
      });

      // Body opened successfully (bodyLock empty): fallback must not fire even if metadata says protected
      it('returns false when bodyLock is empty even if theData.IsProtected is true', () => {
        component['bodyLock'].set('');
        component['theData'] = { ...component['theData'], IsProtected: true };
        expect(component.isProtectedFromMetadata()).toBeFalse();
      });
    });
  });

  describe('function links', () => {
    const resolved = (extra: object = {}) =>
      of({ Function: fn('Letter'), PrimarySource: patientDs, ChildSource: encounterDs, Message: '', ...extra } as never);

    beforeEach(() => confirmDoc());

    it('ignores the pick when read-only', () => {
      component.readOnly.set(true);
      component.onFunctionAdded({ functionName: 'Letter', termOid: 1 });
      expect(reportingService.resolveDocumentFunction).not.toHaveBeenCalled();
    });

    it('ignores a function that is already linked', () => {
      component.functions.set([fn('Letter')]);
      component.onFunctionAdded({ functionName: 'Letter', termOid: 1 });
      expect(reportingService.resolveDocumentFunction).not.toHaveBeenCalled();
    });

    it('ignores a pick while the same function is still resolving', () => {
      reportingService.resolveDocumentFunction.and.returnValue(new Subject() as never);
      component.onFunctionAdded({ functionName: 'Letter', termOid: 1 });
      component.onFunctionAdded({ functionName: 'Letter', termOid: 1 });
      expect(reportingService.resolveDocumentFunction).toHaveBeenCalledTimes(1);
    });

    it('links the function and joins the primary and child tables to the sources', () => {
      reportingService.resolveDocumentFunction.and.returnValue(resolved());
      component.onFunctionAdded({ functionName: 'Letter', termOid: 9 });
      expect(reportingService.resolveDocumentFunction).toHaveBeenCalledWith('Letter', 9, 'MY_DOC');
      expect(component.functions()[0].ReportName).toBe('MY_DOC');
      const tables = (component['theData'].DataSources ?? []).map((d) => d.SQLTableName);
      expect(tables).toContain('Patient');
      expect(tables).toContain('Encounter');
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('shows the server message and adds nothing when no function comes back', () => {
      reportingService.resolveDocumentFunction.and.returnValue(resolved({ Function: null, Message: 'No such function.' }));
      component.onFunctionAdded({ functionName: 'Letter', termOid: 9 });
      expect(lastMessage()).toBe('No such function.');
      expect(component.functions()).toEqual([]);
    });

    it('a null result adds nothing and allows a retry', () => {
      reportingService.resolveDocumentFunction.and.returnValue(of(null as never));
      component.onFunctionAdded({ functionName: 'Letter', termOid: 9 });
      component.onFunctionAdded({ functionName: 'Letter', termOid: 9 });
      expect(reportingService.resolveDocumentFunction).toHaveBeenCalledTimes(2);
      expect(component.functions()).toEqual([]);
    });

    it('toasts and allows a retry when the link call fails', () => {
      reportingService.resolveDocumentFunction.and.returnValue(throwError(() => ({ error: 'Down' })));
      component.onFunctionAdded({ functionName: 'Letter', termOid: 9 });
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to link the function', 'Down');
      component.onFunctionAdded({ functionName: 'Letter', termOid: 9 });
      expect(reportingService.resolveDocumentFunction).toHaveBeenCalledTimes(2);
    });

    it('onFunctionRemoved is ignored when read-only and removes otherwise', () => {
      const f = fn('Letter');
      component.functions.set([f]);
      component.readOnly.set(true);
      component.onFunctionRemoved(f);
      expect(component.functions().length).toBe(1);
      component.readOnly.set(false);
      component.onFunctionRemoved(f);
      expect(component.functions()).toEqual([]);
    });

    it('onFunctionRemoved removes the primary data source when no remaining function still references it', () => {
      const f = fn('Letter', { PrimaryDataSource: 'CSQL.Patient' });
      component.functions.set([f]);
      component['addSources']([patientDs]);
      const tables = (): (string | undefined)[] => (component['theData'].DataSources ?? []).map((d) => d.SQLTableName);
      expect(tables()).toContain('Patient');
      component.onFunctionRemoved(f);
      expect(tables()).not.toContain('Patient');
    });

    it('onFunctionRemoved prunes sourceTrees for the removed primary data source', () => {
      const f = fn('Letter', { PrimaryDataSource: 'CSQL.Patient' });
      component.functions.set([f]);
      component['addSources']([patientDs]);
      component.sourceTrees.set(new Map([['CSQL.Patient', patientDs]]));
      component.onFunctionRemoved(f);
      expect(component.sourceTrees().has('CSQL.Patient')).toBeFalse();
    });

    it('onFunctionRemoved keeps a data source still referenced by another function', () => {
      const f1 = fn('Letter', { PrimaryDataSource: 'CSQL.Patient' });
      const f2 = fn('Letter2', { PrimaryDataSource: 'CSQL.Patient' });
      component.functions.set([f1, f2]);
      component['addSources']([patientDs]);
      component.onFunctionRemoved(f1);
      const tables = (component['theData'].DataSources ?? []).map((d) => d.SQLTableName);
      expect(tables).toContain('Patient');
    });

    it('onFunctionRemoved does not touch data sources when PrimaryDataSource is empty', () => {
      const f = fn('Letter');
      component.functions.set([f]);
      component['addSources']([patientDs]);
      const countBefore = (component['theData'].DataSources ?? []).length;
      component.onFunctionRemoved(f);
      expect((component['theData'].DataSources ?? []).length).toBe(countBefore);
    });

    it('shows the server message and still links a resolved function, skipping a missing child table', () => {
      reportingService.resolveDocumentFunction.and.returnValue(resolved({ Message: 'Linked with a warning.', ChildSource: null }));
      component.onFunctionAdded({ functionName: 'Letter', termOid: 9 });
      expect(lastMessage()).toBe('Linked with a warning.');
      expect(component.functions().length).toBe(1);
      expect((component['theData'].DataSources ?? []).map((d) => d.SQLTableName)).toEqual(['Patient']);
    });

    describe('onFocusChosen', () => {
      const event = () => ({ fn: fn('Focus Letter'), focusOid: 4, focusName: 'Cardiology' });

      it('adds the function with its focus', () => {
        reportingService.resolveDocumentFunction.and.returnValue(resolved({ Function: fn('Focus Letter') }));
        component.onFocusChosen(event());
        expect(reportingService.resolveDocumentFunction).toHaveBeenCalledWith('Focus Letter', 0, 'MY_DOC', 4, 'Cardiology');
        expect(component.functions()[0].FocusOID).toBe(4);
        expect(component.functions()[0].FocusName).toBe('Cardiology');
        expect(component.functions()[0].ReportName).toBe('MY_DOC');
      });

      it('replaces an already linked function instead of duplicating it', () => {
        component.functions.set([fn('Focus Letter'), fn('Other')]);
        reportingService.resolveDocumentFunction.and.returnValue(resolved({ Function: fn('Focus Letter') }));
        component.onFocusChosen(event());
        expect(component.functions().length).toBe(2);
        expect(component.functions()[0].FocusOID).toBe(4);
        expect(component.functions()[1].FunctionName).toBe('Other');
      });

      it('shows the server message and still records the focus on a null result', () => {
        reportingService.resolveDocumentFunction.and.returnValue(of({ Function: null, Message: 'Focus warning.' } as never));
        component.onFocusChosen(event());
        expect(lastMessage()).toBe('Focus warning.');
        expect(component.functions()[0].FocusName).toBe('Cardiology');
        reportingService.resolveDocumentFunction.and.returnValue(of(null as never));
        component.functions.set([]);
        component.onFocusChosen(event());
        expect(component.functions()[0].FocusOID).toBe(4);
      });

      it('toasts when the focus call fails', () => {
        reportingService.resolveDocumentFunction.and.returnValue(throwError(() => ({ error: 'Down' })));
        component.onFocusChosen(event());
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to link the focus', 'Down');
        expect(component.functions()).toEqual([]);
      });

      it('resolves a nameless function with an empty name', () => {
        reportingService.resolveDocumentFunction.and.returnValue(of(null as never));
        component.onFocusChosen({ fn: {} as ReporTrackDocumentFunction, focusOid: 4, focusName: 'Cardiology' });
        expect(reportingService.resolveDocumentFunction).toHaveBeenCalledWith('', 0, 'MY_DOC', 4, 'Cardiology');
      });
    });
  });

  describe('file structure explorer', () => {
    it('marks the traversal and opens the File Structure Explorer', () => {
      const mark = spyOrReset(component, 'markTraversal').and.stub();
      const open = spyOrReset(component['menuService'], 'openDefaultRouteFunction').and.stub();
      component.openFileStructureExplorer();
      expect(mark).toHaveBeenCalled();
      expect(open).toHaveBeenCalledWith(jasmine.objectContaining({ FunctionCode: 'FSE', ClickAction: 'openDefaultRouteFunction' }));
    });
  });

  describe('save conflict dialog', () => {
    let afterSave: jasmine.Spy;
    const conflict = (extra: object = {}) =>
      of({ Saved: false, Conflict: { Kind: 'Changed', ChangedBy: '', ChangedAt: '', HeldBy: '', CanOverwrite: false, ...extra } } as never);

    const lastRef = (): FakeRef => modalService.show.calls.mostRecent().returnValue as unknown as FakeRef;
    const choose = (value?: string): void => {
      const ref = lastRef();
      if (value !== undefined) {
        ref.content['value'] = value;
      }
      ref.onHidden.next();
    };

    beforeEach(async () => {
      afterSave = spyOn(component, 'afterSuccessfulSave');
      bridge.request.and.callFake(async (type: string) =>
        type === 'rtd:getBody'
          ? { type: 'rtd:body', v: 1, docxBase64: 'QUJD' }
          : type === 'rtd:findMergeFields'
            ? { type: 'rtd:found', v: 1, hits: [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }] }
            : { type: 'rtd:ok', v: 1 }
      );
      confirmDoc();
      bridge.ready.set(true);
      const details = detailsSection(component['theData']);
      component['theData'] = {
        ...component['theData'],
        ReportItems: [
          ...component['theData'].ReportItems,
          { OID: -9, Type: ReportItemType.SqlDataField, DisplayName: 'Last Name', ContainerReportItemOID: details.OID },
        ],
      };
    });

    it('Changed names who changed it and offers Keep editing and Save as new only', async () => {
      editorService.save.and.returnValue(conflict({ ChangedBy: 'Sam', ChangedAt: '10:00' }));
      await component.saveForm();
      expect(lastMessage()).toBe('MY_DOC was changed by Sam at 10:00 after you opened it.');
      expect(buttonValues()).toEqual(['Keep', 'SaveAs']);
      expect(component.saving()).toBeFalse();
    });

    it('Changed falls back to generic wording without who/when', async () => {
      editorService.save.and.returnValue(conflict());
      await component.saveForm();
      expect(lastMessage()).toBe('MY_DOC was changed by another user at an unknown time after you opened it.');
    });

    it('Locked shows the holder, or the default text without one', async () => {
      editorService.save.and.returnValue(conflict({ Kind: 'Locked', HeldBy: 'Pat has it.' }));
      await component.saveForm();
      expect(lastMessage()).toBe('Pat has it.\n\nMY_DOC cannot be overwritten while it is open in another session.');
      editorService.save.and.returnValue(conflict({ Kind: 'Locked' }));
      await component.saveForm();
      expect(String(lastMessage())).toContain('Record currently being processed by another user.');
    });

    it('Missing says the document no longer exists', async () => {
      editorService.save.and.returnValue(conflict({ Kind: 'Missing' }));
      await component.saveForm();
      expect(lastMessage()).toBe('MY_DOC no longer exists. It was deleted or renamed by another user.');
    });

    it('offers Overwrite only when the server allows it', async () => {
      editorService.save.and.returnValue(conflict({ CanOverwrite: true }));
      await component.saveForm();
      expect(buttonValues()).toEqual(['Keep', 'SaveAs', 'Overwrite']);
    });

    it('Keep editing resaves nothing', async () => {
      editorService.save.and.returnValue(conflict({ CanOverwrite: true }));
      await component.saveForm();
      choose('Keep');
      expect(editorService.save).toHaveBeenCalledTimes(1);
    });

    it('dismissing the dialog resaves nothing', async () => {
      editorService.save.and.returnValue(conflict({ CanOverwrite: true }));
      await component.saveForm();
      choose();
      expect(editorService.save).toHaveBeenCalledTimes(1);
      expect(component.saving()).toBeFalse();
    });

    it('Overwrite resubmits with ConflictResolution Overwrite', async () => {
      editorService.save.and.returnValues(
        conflict({ CanOverwrite: true }),
        of({ Saved: true, OID: 77, ConcurrencyToken: 'tok2' } as never)
      );
      await component.saveForm();
      choose('Overwrite');
      expect(editorService.save).toHaveBeenCalledTimes(2);
      expect(editorService.save.calls.mostRecent().args[0].ConflictResolution).toBe('Overwrite');
      expect(afterSave).toHaveBeenCalled();
    });

    it('Overwrite is ignored when the server did not allow it', async () => {
      editorService.save.and.returnValue(conflict({ CanOverwrite: false }));
      await component.saveForm();
      choose('Overwrite');
      expect(editorService.save).toHaveBeenCalledTimes(1);
    });

    it('Save as new opens the Save As flow', async () => {
      editorService.save.and.returnValue(conflict());
      await component.saveForm();
      const saveAs = spyOn(component, 'saveAs').and.resolveTo();
      choose('SaveAs');
      expect(saveAs).toHaveBeenCalled();
    });
  });
});
}

{
/** Stub for ScheduleReportComponent to avoid its deep service chain. */
@Component({ selector: 'cm-app-schedule-report', template: '', standalone: true })
class ScheduleReportStubComponent {}

/**
 * Scope: Export/Generate, document viewer, Save As, criteria, formulas, links, data-source removal and schedule handlers.
 */
describe('DocumentDefinitionEditorComponent output and editing handlers', () => {
  let component: DocumentDefinitionEditorComponent;
  let fixture: ComponentFixture<DocumentDefinitionEditorComponent>;
  let editorService: jasmine.SpyObj<DocumentDefinitionEditorService>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let bridge: {
    ready: WritableSignal<boolean>;
    isProtected: WritableSignal<boolean>;
    changes: WritableSignal<number>;
    request: jasmine.Spy;
    attach: jasmine.Spy;
    hello: jasmine.Spy;
    detach: jasmine.Spy;
  };
  let toast: { ErrorToast: jasmine.Spy; genericToast: jasmine.Spy; successToast: jasmine.Spy };
  let mockParamMap: { get: (key: string) => string | null };

  // Root singletons outlive a TestBed teardown, so spy once and reset on later tests.
  const spyOrReset = (obj: object, method: string): jasmine.Spy => {
    const existing = (obj as Record<string, jasmine.Func>)[method];
    const spy = jasmine.isSpy(existing) ? (existing as jasmine.Spy) : spyOn(obj as never, method as never);
    spy.calls.reset();
    return spy;
  };

  const modalRef = (content: Record<string, unknown> = {}) => ({
    content,
    onHidden: new Subject<void>(),
    onHide: new Subject<void>(),
  });

  /** The next modal answers `value` when it closes. */
  const answer = (value?: string) => {
    const ref = modalRef(value === undefined ? {} : { value });
    modalService.show.and.returnValue(ref as never);
    return ref;
  };

  /** The next modal exposes `emitter` under `key` on its content. */
  const emitting = <T>(key: string) => {
    const emitter = new Subject<T>();
    modalService.show.and.returnValue(modalRef({ [key]: emitter }) as never);
    return emitter;
  };

  const lastModal = (): unknown => modalService.show.calls.mostRecent().args[0];
  const lastInitialState = (): Record<string, unknown> =>
    (modalService.show.calls.mostRecent().args[1] as unknown as { initialState: Record<string, unknown> }).initialState;
  const lastMessage = (): unknown => lastInitialState()['message'];

  const patientDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };
  const encounterDs: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Encounter', DisplayName: 'Encounter' };

  const confirmDoc = (name = 'My Doc', type = '2'): void => {
    component.typeValue.set(type);
    component['theForm'].controls.Name.setValue(name);
    component.confirmName();
  };

  const addSource = (ds: ReporTrackDataSource): void => component['addSources']([ds]);

  beforeEach(async () => {
    mockParamMap = { get: () => null };

    const authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity'],
      { cmFunctions: { getEditFromView: jasmine.createSpy().and.returnValue('RPTRK') }, loggedIn: true, loggingOut: false }
    );
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({ AuthFunctionsObj: {}, WorklistFunctionsObj: {} } as never);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    patientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'clearNonPatient']);

    reportingService = jasmine.createSpyObj('ReportingService', [
      'markReportDocumentListStale',
      'getDataSourceTree',
      'getAvailableFormulas',
      'getColumnCollections',
      'getFormula',
      'primeDocumentFunctionLookup',
      'resolveDocumentFunction',
      'renameDocumentDefinition',
      'releaseReporTrackLock',
      'getDocumentDefinitionPrint',
      'getReportSqlType',
      'getFormulaForEdit',
      'deleteFormula',
      'getColumnCollectionForEdit',
      'deleteColumnCollection',
    ]);
    (reportingService as unknown as { reportDocumentListDirty: WritableSignal<boolean> }).reportDocumentListDirty = signal(false);
    reportingService.getDataSourceTree.and.returnValue(of(null));
    reportingService.getAvailableFormulas.and.returnValue(of([]));
    reportingService.getColumnCollections.and.returnValue(of([]));
    reportingService.getFormula.and.returnValue(of(null));
    reportingService.primeDocumentFunctionLookup.and.returnValue(of(true));
    reportingService.releaseReporTrackLock.and.returnValue(of(true));

    editorService = jasmine.createSpyObj('DocumentDefinitionEditorService', ['load', 'body', 'wordFields', 'save', 'isNameUnique']);
    editorService.isNameUnique.and.returnValue(of(true));
    editorService.body.and.returnValue(of({ DocxBase64: 'QQ==' } as never));
    editorService.wordFields.and.returnValue(of({ KeyFields: [], DefaultFields: [] } as never));
    editorService.load.and.returnValue(of(null));
    editorService.save.and.returnValue(of({ Saved: true, OID: 77, ConcurrencyToken: 'tok' } as never));

    bridge = {
      ready: signal(false),
      isProtected: signal(false),
      changes: signal(0),
      request: jasmine.createSpy('request').and.resolveTo({ type: 'rtd:inserted', v: 1 }),
      attach: jasmine.createSpy('attach'),
      hello: jasmine.createSpy('hello'),
      detach: jasmine.createSpy('detach'),
    };

    const router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '/reporting/document-definition-editor/RPTRK',
    });

    const coreService = jasmine.createSpyObj(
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

    const openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getOpenItems', 'setItemIsDirty', 'handleDirtyStatus', 'getStoredData', 'saveDataToSessionStorage',
        'setItemDescription', 'removeItem', 'getItem', 'getItemIndexByProp', 'getItemList',
        'getItemProp', 'getPreviousAvailablePill', 'getTraversalIndex', 'registerItem', 'selectItem',
        'setItemKey', 'setItemName', 'setItemRoute', 'markTraversal', 'cameFromWorklist',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, loadAction: null }
    );
    openItemsService.getItem.and.returnValue({ componentKey: 'RPTRK|DOC|NEW', name: '', route: '' } as never);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);
    openItemsService.getTraversalIndex.and.returnValue(-1);

    const accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);
    const loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });
    const toastService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError', 'successToast', 'ErrorToast', 'genericToast']);
    const sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      ['setCommentSidebarStatus', 'setDocumentSidebarStatus', 'getCommentSidebarStatus', 'getDocumentSidebarStatus', 'setDocumentDetails', 'setScheduleSidebarStatus'],
      { showCommentSidebar: new BehaviorSubject(false), scheduleCloseRequest$: new Subject() }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

    const documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    await TestBed.configureTestingModule({
      imports: [DocumentDefinitionEditorComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: mockParamMap }, url: new Subject() } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']) },
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show'], { onHide: new Subject(), onHidden: new Subject() }) },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']) },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']) },
        { provide: FieldRulesService, useValue: null },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: DocumentDefinitionEditorService, useValue: editorService },
        { provide: ReportDefinitionEditorService, useValue: jasmine.createSpyObj('ReportDefinitionEditorService', ['isNameUnique']) },
        { provide: ReportingService, useValue: reportingService },
        { provide: MenuService, useValue: jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']) },
        { provide: DocumentService, useValue: documentService },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
    })
      .overrideComponent(DocumentDefinitionEditorComponent, {
        remove: { imports: [ScheduleReportComponent], providers: [RichEditBridge] },
        add: { imports: [ScheduleReportStubComponent], providers: [{ provide: RichEditBridge, useValue: bridge }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DocumentDefinitionEditorComponent);
    component = fixture.componentInstance;

    // Module-level providers win over TestBed-level ones for these tokens, so spy on the instances the component resolved.
    modalService = component['modalService'] as jasmine.SpyObj<BsModalService>;
    spyOrReset(modalService, 'show').and.callFake(() => modalRef() as never);

    const accessLog = component['accesslogService'] as jasmine.SpyObj<AccessLogService>;
    spyOrReset(accessLog, 'setAccessLogAction').and.callFake(
      (action: unknown, _id: unknown, log: object) => ({ ...(log ?? {}), Action: action }) as never
    );
    spyOrReset(accessLog, 'addAuditLog').and.returnValue(of(null));

    const realToast = component['toastService'];
    toast = {
      ErrorToast: spyOrReset(realToast, 'ErrorToast').and.stub(),
      genericToast: spyOrReset(realToast, 'genericToast').and.stub(),
      successToast: spyOrReset(realToast, 'successToast').and.stub(),
    };

    // Empty route name -> startNewDocument; only the name gate renders.
    fixture.detectChanges();
  });

  // ---- Helpers shared by the suites below

  const settle = (): void => {
    flushMicrotasks();
    flush();
  };

  const addDetailField = (name = 'Last Name'): void => {
    const details = detailsSection(component['theData']);
    component['theData'] = {
      ...component['theData'],
      ReportItems: [
        ...component['theData'].ReportItems,
        { OID: -9, Type: ReportItemType.SqlDataField, DisplayName: name, ContainerReportItemOID: details.OID },
      ],
    };
    component.markDefinitionChanged();
  };

  const dataParam = (oid: number, name: string, extra: Partial<ReporTrackReportParameter> = {}): ReporTrackReportParameter => ({
    OID: oid,
    ParameterType: 'Data',
    DisplayName: name,
    DataSourceFields: ['CSQL.Patient.LASTNAME'],
    ...extra,
  });

  const setParams = (list: ReporTrackReportParameter[]): void => {
    component['theData'] = { ...component['theData'], Parameters: list };
    component.markDefinitionChanged();
  };

  const params = (): ReporTrackReportParameter[] => component['theData'].Parameters ?? [];

  const names = (): (string | undefined)[] => params().map((p) => p.DisplayName);

  /** A confirmed document with one source, optionally a Details field and one record-selection criterion. */
  const prepare = (opts: { field?: boolean; criteria?: boolean } = {}): void => {
    confirmDoc();
    addSource(patientDs);
    if (opts.field !== false) {
      addDetailField();
    }
    if (opts.criteria !== false) {
      setParams([dataParam(-1, 'Age')]);
    }
    component['theData'] = { ...component['theData'], OID: 1 }; // Saved — Schedule now enables.
    modalService.show.calls.reset();
  };

  describe('Export / Generate menu selection', () => {
    it('Export closes the menu and generates a Pdf for "pdf"', () => {
      const generate = spyOn(component, 'requestGenerate').and.resolveTo();
      component.exportMenuOpen.set(true);
      component.onExportSelected(new CustomEvent('x', { detail: 'pdf' }));
      expect(component.exportMenuOpen()).toBeFalse();
      expect(generate).toHaveBeenCalledWith('Pdf');
    });

    it('Export generates a Word for any other key', () => {
      const generate = spyOn(component, 'requestGenerate').and.resolveTo();
      component.onExportSelected(new CustomEvent('x', { detail: 'word' }));
      expect(generate).toHaveBeenCalledWith('Word');
    });

    it('Generate "definition" prints the definition and does not generate', () => {
      const generate = spyOn(component, 'requestGenerate').and.resolveTo();
      const print = spyOn(component, 'printDefinition');
      component.generateMenuOpen.set(true);
      component.onGenerateSelected(new CustomEvent('x', { detail: 'definition' }));
      expect(component.generateMenuOpen()).toBeFalse();
      expect(print).toHaveBeenCalled();
      expect(generate).not.toHaveBeenCalled();
    });

    it('Generate any other key generates a View', () => {
      const generate = spyOn(component, 'requestGenerate').and.resolveTo();
      const print = spyOn(component, 'printDefinition');
      component.onGenerateSelected(new CustomEvent('x', { detail: 'generate' }));
      expect(generate).toHaveBeenCalledWith('View');
      expect(print).not.toHaveBeenCalled();
    });
  });

  describe('requestGenerate and the document viewer', () => {
    let openSpy: jasmine.Spy;
    let storageSet: jasmine.Spy;

    const viewerParams = (): URLSearchParams => new URLSearchParams(String(openSpy.calls.mostRecent().args[0]).split('?')[1]);
    const viewerRequest = (): Record<string, unknown> => {
      const call = storageSet.calls.allArgs().find((a) => String(a[0]).startsWith('document-definition-generate-'));
      return (JSON.parse(String(call?.[1])) as { request: Record<string, unknown> }).request;
    };

    beforeEach(() => {
      openSpy = spyOn(window, 'open').and.returnValue(null);
      storageSet = spyOn(Storage.prototype, 'setItem').and.callThrough();
      // `bridge.ready` stays false in this describe, so `findMergeFields` is never reached through the
      // live-sync field guard — but `collectPromptAnswers` DOES call it directly (unconditionally, to check
      // for `Prompt_*` fields), so it must NOT get a fake hit here, or it shows an unexpected "No Prompt
      // Data Is Set" modal none of these tests answer.
      bridge.request.and.callFake((type: string) =>
        Promise.resolve(type === 'rtd:getBody' ? { type: 'rtd:body', v: 1, docxBase64: 'QUJD' } : { type: 'rtd:ok', v: 1 })
      );
    });

    afterEach(() => {
      storageSet.calls.allArgs().forEach((a) => {
        if (String(a[0]).startsWith('document-definition-generate-')) {
          localStorage.removeItem(String(a[0]));
        }
      });
    });

    it('does nothing while output is disabled (unconfirmed document)', fakeAsync(() => {
      void component.requestGenerate('View');
      settle();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(openSpy).not.toHaveBeenCalled();
    }));

    // AB#1787845 — Export ▾ outputs need `RTKE`; Generate ▾ (`View`) runs under the form's own code.
    it('refuses a Word export without export permission', fakeAsync(() => {
      prepare();
      component.canExport.set(false);
      void component.requestGenerate('Word');
      settle();
      expect(openSpy).not.toHaveBeenCalled();
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('refuses a Pdf export without export permission', fakeAsync(() => {
      prepare();
      component.canExport.set(false);
      void component.requestGenerate('Pdf');
      settle();
      expect(openSpy).not.toHaveBeenCalled();
    }));

    it('still generates a View without export permission', fakeAsync(() => {
      prepare();
      component.canExport.set(false);
      void component.requestGenerate('View');
      settle();
      expect(openSpy).toHaveBeenCalledTimes(1);
      expect(viewerRequest()['OutputKind']).toBe('View');
    }));

    it('refuses a document with no field', fakeAsync(() => {
      prepare({ field: false });
      void component.requestGenerate('View');
      settle();
      expect(lastMessage()).toBe('The document must contain at least one field.  Operation aborted.');
      expect(openSpy).not.toHaveBeenCalled();
    }));

    it('names the listing in the no-field refusal', fakeAsync(() => {
      prepare({ field: false });
      component.documentStyle.set(DocumentStyle.WordListing);
      void component.requestGenerate('Word');
      settle();
      expect(lastMessage()).toBe('The listing must contain at least one field.  Operation aborted.');
    }));

    it('refuses to generate when the bridge prunes the only field as deleted from the editor', fakeAsync(() => {
      prepare(); // theData.ReportItems has 'Last Name' (SqlDataField)
      bridge.ready.set(true);
      bridge.request.and.callFake((type: string) =>
        Promise.resolve(
          type === 'rtd:findMergeFields' ? { type: 'rtd:ok', v: 1, hits: [] }
          : type === 'rtd:getBody' ? { type: 'rtd:body', v: 1, docxBase64: 'QUJD' }
          : { type: 'rtd:ok', v: 1 }
        )
      );
      void component.requestGenerate('View');
      settle();
      expect(lastMessage()).toBe('The document must contain at least one field.  Operation aborted.');
      expect(openSpy).not.toHaveBeenCalled();
    }));

    it('warns when there are no criteria; Cancel abandons the generate', fakeAsync(() => {
      prepare({ criteria: false });
      const ref = answer('Cancel');
      void component.requestGenerate('View');
      settle();
      expect(lastMessage()).toEqual(jasmine.stringContaining('no record selection criteria'));
      ref.onHidden.next();
      settle();
      expect(openSpy).not.toHaveBeenCalled();
      expect(component.activePanel()).not.toBe('recordSelection');
    }));

    it('"Record selection" opens that panel and abandons the generate', fakeAsync(() => {
      prepare({ criteria: false });
      const ref = answer('Criteria');
      void component.requestGenerate('View');
      settle();
      ref.onHidden.next();
      settle();
      expect(component.activePanel()).toBe('recordSelection');
      expect(openSpy).not.toHaveBeenCalled();
    }));

    it('"Record selection" leaves the panel alone when it is already open', fakeAsync(() => {
      prepare({ criteria: false });
      component.activePanel.set('recordSelection');
      const ref = answer('Criteria');
      void component.requestGenerate('View');
      settle();
      ref.onHidden.next();
      settle();
      expect(component.activePanel()).toBe('recordSelection');
      expect(openSpy).not.toHaveBeenCalled();
    }));

    it('"Generate anyway" continues to the viewer', fakeAsync(() => {
      prepare({ criteria: false });
      const ref = answer('Go');
      void component.requestGenerate('View');
      settle();
      ref.onHidden.next();
      settle();
      expect(openSpy).toHaveBeenCalledTimes(1);
    }));

    it('a dismissed no-criteria warning abandons the generate', fakeAsync(() => {
      prepare({ criteria: false });
      const ref = modalRef();
      modalService.show.and.returnValue(ref as never);
      void component.requestGenerate('View');
      settle();
      ref.onHidden.next();
      settle();
      expect(openSpy).not.toHaveBeenCalled();
    }));

    it('opens the viewer with the request stored under the storage key', fakeAsync(() => {
      prepare();
      void component.requestGenerate('View');
      settle();
      expect(openSpy).toHaveBeenCalledTimes(1);
      expect(openSpy.calls.mostRecent().args[1]).toBe('_blank');
      expect(String(openSpy.calls.mostRecent().args[0])).toContain('#/document-viewer?');
      const p = viewerParams();
      expect(p.get('name')).toBe('MY_DOC');
      expect(p.get('kind')).toBe('definition');
      expect(p.get('type')).toBe('ReporTrack Document');
      expect(p.get('functionCode')).toBe(component.functionCode);
      expect(p.get('outputOption')).toBe('');
      expect(p.get('storageKey')).toMatch(/^document-definition-generate-MY_DOC-\d+$/);
      const request = viewerRequest();
      expect(request['OutputKind']).toBe('View');
      expect(request['BodyDocxBase64']).toBe('QUJD');
      expect(request['UserPrompts']).toEqual({});
      expect('FunctionCode' in request).toBeFalse();
    }));

    it('sends the current (unsaved) display fields as KeyFields', fakeAsync(() => {
      prepare();
      const fields = [{ FieldCode: ' MERGEFIELD LAST_NAME ', DisplayName: 'Last Name', DocumentListVisible: true }];
      component['keyFields'] = fields as never;
      void component.requestGenerate('View');
      settle();
      expect(viewerRequest()['KeyFields']).toEqual(fields);
    }));

    it('sends an empty KeyFields list when no display fields are set', fakeAsync(() => {
      prepare();
      component['keyFields'] = undefined as never;
      void component.requestGenerate('View');
      settle();
      expect(viewerRequest()['KeyFields']).toEqual([]);
    }));

    [
      { kind: 'Pdf' as const, option: 'pdf' },
      { kind: 'Word' as const, option: 'word' },
    ].forEach(({ kind, option }) => {
      it(`maps ${kind} to outputOption=${option}`, fakeAsync(() => {
        prepare();
        void component.requestGenerate(kind);
        settle();
        expect(viewerParams().get('outputOption')).toBe(option);
        expect(viewerRequest()['OutputKind']).toBe(kind);
      }));
    });

    it('reports an unreadable body and does not open the viewer', fakeAsync(() => {
      prepare();
      bridge.request.and.callFake(() => Promise.resolve({ type: 'rtd:body', v: 1 }));
      void component.requestGenerate('View');
      settle();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to read the document body', 'The document editor returned no body.');
      expect(openSpy).not.toHaveBeenCalled();
    }));

    it('passes the signed-in user and session to the viewer', fakeAsync(() => {
      prepare();
      spyOrReset(component['authenticationService'], 'getUser').and.returnValue({ OID: 12, SessionID: 34 } as never);
      void component.requestGenerate('View');
      settle();
      expect(viewerParams().get('userId')).toBe('12');
      expect(viewerParams().get('sessionID')).toBe('34');
    }));

    it('names an unknown style a document in the no-field refusal', fakeAsync(() => {
      prepare({ field: false });
      component.documentStyle.set(99 as never);
      void component.requestGenerate('View');
      settle();
      expect(lastMessage()).toBe('The document must contain at least one field.  Operation aborted.');
    }));

    describe('episodes dialog', () => {
      const episodes = (): { emitter: Subject<DocumentEpisodesChoice>; ref: ReturnType<typeof modalRef> } => {
        const emitter = new Subject<DocumentEpisodesChoice>();
        const ref = modalRef({ confirmed: emitter });
        modalService.show.and.returnValue(ref as never);
        return { emitter, ref };
      };

      beforeEach(() => {
        prepare();
        component.functions.set([{ FunctionName: 'Letter', FunctionCode: 'ABC' }] as never);
      });

      it('OK sends the function, patients and record-selection flag', fakeAsync(() => {
        const { emitter, ref } = episodes();
        void component.requestGenerate('View');
        settle();
        expect(lastInitialState()['functionList']).toEqual([{ key: 'ABC', text: 'Letter' }]);
        expect(lastInitialState()['title']).toBe('ReporTrack Document - MY_DOC');
        expect(lastInitialState()['initialSnapshot']).toEqual({ documentFunction: 'ABC' });
        emitter.next({ functionCode: 'ABC', useRecordSelection: false, selectedPatients: [], selectionCriteria: [] });
        ref.onHidden.next();
        settle();
        const request = viewerRequest();
        expect(request['FunctionCode']).toBe('ABC');
        expect(request['UseRecordSelection']).toBeFalse();
        expect(request['SelectedPatients']).toEqual([]);
        expect('SelectionCriteria' in request).toBeFalse();
      }));

      it('opens the dialog so an outside click cannot close it (AB#1786124)', fakeAsync(() => {
        episodes();
        void component.requestGenerate('View');
        settle();
        expect(lastModal()).toBe(DocumentEpisodesModalComponent);
        const options = modalService.show.calls.mostRecent().args[1] as {
          ignoreBackdropClick?: boolean;
          keyboard?: boolean;
          class?: string;
        };
        expect(options.ignoreBackdropClick).toBeTrue();
        expect(options.keyboard).toBeTrue();
        expect(options.class).toBe('modal-dialog-centered dde-document-episodes-dialog');
      }));

      it('keeps the chosen episodes until OK, since only Close or OK ends the dialog (AB#1786124)', fakeAsync(() => {
        const { emitter, ref } = episodes();
        void component.requestGenerate('View');
        settle();
        expect(openSpy).not.toHaveBeenCalled();
        emitter.next({
          functionCode: 'ABC',
          useRecordSelection: false,
          selectedPatients: [{ PatientOID: 1, EncounterOID: 2, EpisodeOID: 0 }],
          selectionCriteria: [],
        });
        ref.onHidden.next();
        settle();
        expect(viewerRequest()['SelectedPatients']).toEqual([{ PatientOID: 1, EncounterOID: 2, EpisodeOID: 0 }]);
      }));

      it('OK with record-selection answers sends the criteria', fakeAsync(() => {
        const { emitter, ref } = episodes();
        void component.requestGenerate('View');
        settle();
        emitter.next({ functionCode: 'ABC', useRecordSelection: true, selectedPatients: [], selectionCriteria: [dataParam(-1, 'Age')] });
        ref.onHidden.next();
        settle();
        const request = viewerRequest();
        expect(request['UseRecordSelection']).toBeTrue();
        expect((request['SelectionCriteria'] as unknown[]).length).toBe(1);
      }));

      it('Close abandons the generate', fakeAsync(() => {
        const { ref } = episodes();
        void component.requestGenerate('View');
        settle();
        ref.onHidden.next();
        settle();
        expect(openSpy).not.toHaveBeenCalled();
        expect(bridge.request).not.toHaveBeenCalled();
      }));

      it('falls back to the function code as the label when the name is blank', fakeAsync(() => {
        component.functions.set([{ FunctionName: '', FunctionCode: 'ABC' }] as never);
        episodes();
        void component.requestGenerate('View');
        settle();
        expect(lastInitialState()['functionList']).toEqual([{ key: 'ABC', text: 'ABC' }]);
      }));

      it('asks nothing for a Seeker letter function', fakeAsync(() => {
        component.functions.set([{ FunctionName: 'Roster', FunctionCode: 'PCR' }] as never);
        void component.requestGenerate('View');
        settle();
        expect(modalService.show).not.toHaveBeenCalled();
        expect(openSpy).toHaveBeenCalledTimes(1);
        expect('FunctionCode' in viewerRequest()).toBeFalse();
      }));

      it('asks nothing when the first function has no code', fakeAsync(() => {
        component.functions.set([{ FunctionName: 'Blank' }] as never);
        void component.requestGenerate('View');
        settle();
        expect(modalService.show).not.toHaveBeenCalled();
        expect(openSpy).toHaveBeenCalledTimes(1);
      }));

      it('titles the dialog with the friendly name', fakeAsync(() => {
        component['theData'] = { ...component['theData'], FriendlyName: 'Welcome Letter' };
        episodes();
        void component.requestGenerate('View');
        settle();
        expect(lastInitialState()['title']).toBe('ReporTrack Document - Welcome Letter');
      }));

      it('a dialog without a confirmed emitter abandons the generate', fakeAsync(() => {
        const ref = modalRef();
        modalService.show.and.returnValue(ref as never);
        void component.requestGenerate('View');
        settle();
        ref.onHidden.next();
        settle();
        expect(openSpy).not.toHaveBeenCalled();
      }));
    });

    describe('run-time criteria dialog', () => {
      const runtime = (): { emitter: Subject<ReporTrackReportParameter[]>; ref: ReturnType<typeof modalRef> } => {
        const emitter = new Subject<ReporTrackReportParameter[]>();
        const ref = modalRef({ confirmed: emitter });
        modalService.show.and.returnValue(ref as never);
        return { emitter, ref };
      };

      beforeEach(() => {
        prepare({ criteria: false });
        setParams([dataParam(-1, 'Age', { PromptForValues: true })]);
        modalService.show.calls.reset();
      });

      it('Run sends the answers as the record selection', fakeAsync(() => {
        const { emitter, ref } = runtime();
        void component.requestGenerate('View');
        settle();
        expect(lastInitialState()['name']).toBe('MY_DOC');
        expect((lastInitialState()['parameters'] as unknown[]).length).toBe(1);
        emitter.next([dataParam(-1, 'Age')]);
        ref.onHidden.next();
        settle();
        const request = viewerRequest();
        expect(request['FunctionCode']).toBe('');
        expect(request['UseRecordSelection']).toBeTrue();
        expect((request['SelectionCriteria'] as unknown[]).length).toBe(1);
      }));

      it('Cancel abandons the generate', fakeAsync(() => {
        const { ref } = runtime();
        void component.requestGenerate('View');
        settle();
        ref.onHidden.next();
        settle();
        expect(openSpy).not.toHaveBeenCalled();
      }));

      it('names the prompt after the friendly name; no confirmed emitter abandons', fakeAsync(() => {
        component['theData'] = { ...component['theData'], FriendlyName: 'Friendly' };
        const ref = modalRef();
        modalService.show.and.returnValue(ref as never);
        void component.requestGenerate('View');
        settle();
        expect(lastInitialState()['name']).toBe('Friendly');
        ref.onHidden.next();
        settle();
        expect(openSpy).not.toHaveBeenCalled();
      }));
    });

    describe('prompt answers', () => {
      beforeEach(() => {
        prepare();
        component.prompts.set([{ promptNumber: 1, text: 'Name' }]);
      });

      it('sends the answers entered in the prompts dialog', fakeAsync(() => {
        const save = new Subject<Record<string, string>>();
        const ref = modalRef({ save });
        modalService.show.and.returnValue(ref as never);
        void component.requestGenerate('View');
        settle();
        expect(lastInitialState()['prompts']).toEqual(['Name']);
        expect(lastInitialState()['title']).toBe('Insert Text');
        save.next({ Name: 'Bob' });
        ref.onHidden.next();
        settle();
        expect(viewerRequest()['UserPrompts']).toEqual({ Name: 'Bob' });
      }));

      it('leaving a prompt unanswered sends blank answers without a confirmation', fakeAsync(() => {
        const save = new Subject<Record<string, string>>();
        const ref = modalRef({ save });
        modalService.show.and.returnValue(ref as never);
        void component.requestGenerate('View');
        settle();
        save.next({ Name: '  ' });
        ref.onHidden.next();
        settle();
        expect(modalService.show).toHaveBeenCalledTimes(1);
        expect(viewerRequest()['UserPrompts']).toEqual({ Name: '  ' });
      }));

      it('cancelling the prompts dialog abandons the generate', fakeAsync(() => {
        const ref = modalRef({ save: new Subject() });
        modalService.show.and.returnValue(ref as never);
        void component.requestGenerate('View');
        settle();
        ref.onHidden.next();
        settle();
        expect(openSpy).not.toHaveBeenCalled();
      }));

      it('a saved dialog with an empty payload counts as answered with no values', fakeAsync(() => {
        const save = new Subject<Record<string, string>>();
        const ref = modalRef({ save });
        modalService.show.and.returnValue(ref as never);
        void component.requestGenerate('View');
        settle();
        save.next(null as never);
        ref.onHidden.next();
        settle();
        expect(viewerRequest()['UserPrompts']).toEqual({});
      }));
    });

    describe('no prompts defined but Prompt_ fields present', () => {
      beforeEach(() => prepare());

      it('says so before generating', fakeAsync(() => {
        bridge.request.and.callFake((type: string) =>
          Promise.resolve(
            type === 'rtd:findMergeFields'
              ? { type: 'rtd:hits', v: 1, hits: [{}] }
              : type === 'rtd:getBody'
                ? { type: 'rtd:body', v: 1, docxBase64: 'QUJD' }
                : { type: 'rtd:ok', v: 1 }
          )
        );
        const ref = answer('OK');
        void component.requestGenerate('View');
        settle();
        expect(lastMessage()).toBe('No Prompt Data Is Set.');
        ref.onHidden.next();
        settle();
        expect(openSpy).toHaveBeenCalledTimes(1);
      }));

      it('treats a failed merge-field search as no hits', fakeAsync(() => {
        bridge.request.and.callFake((type: string) =>
          type === 'rtd:findMergeFields'
            ? Promise.reject(new Error('down'))
            : Promise.resolve({ type: 'rtd:body', v: 1, docxBase64: 'QUJD' })
        );
        void component.requestGenerate('View');
        settle();
        expect(modalService.show).not.toHaveBeenCalled();
        expect(openSpy).toHaveBeenCalledTimes(1);
      }));
    });
  });

  describe('printDefinition', () => {
    it('does nothing for an unconfirmed document', () => {
      component.printDefinition();
      expect(reportingService.getDocumentDefinitionPrint).not.toHaveBeenCalled();
    });

    it('shows the field guard popup and hides the spinner when the document has no fields', fakeAsync(() => {
      confirmDoc();
      reportingService.getDocumentDefinitionPrint.and.returnValue(of({ Content: '', FileName: '', Message: '' }));
      component.printDefinition();
      flushMicrotasks();
      expect(reportingService.getDocumentDefinitionPrint).not.toHaveBeenCalled();
      expect(lastMessage()).toContain('must contain at least one field');
    }));

    it('asks the server for the definition in the style mode', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      reportingService.getDocumentDefinitionPrint.and.returnValue(of({ Content: '', FileName: '', Message: '' }));
      component.printDefinition();
      flushMicrotasks();
      expect(reportingService.getDocumentDefinitionPrint).toHaveBeenCalledWith(
        jasmine.objectContaining({ Report: jasmine.objectContaining({ Name: 'MY_DOC' }) }),
        DEFINITION_MODE[DocumentStyle.WordDocument]
      );
    }));

    it('excludes a field deleted from the editor from the definition payload', fakeAsync(() => {
      prepare(); // theData.ReportItems has 'Last Name' (SqlDataField)
      addDetailField('First Name'); // second field — bridge keeps this one, prunes 'Last Name'
      bridge.ready.set(true);
      bridge.request.and.callFake((type: string, args: { prefix?: string }) =>
        Promise.resolve(
          type === 'rtd:findMergeFields'
            ? { type: 'rtd:ok', v: 1, hits: (args as { prefix: string }).prefix === 'First_Name' ? [{}] : [] }
            : { type: 'rtd:ok', v: 1 }
        )
      );
      reportingService.getDocumentDefinitionPrint.and.returnValue(of({ Content: '', FileName: '', Message: '' }));
      component.printDefinition();
      flushMicrotasks();
      const sentDoc = reportingService.getDocumentDefinitionPrint.calls.mostRecent().args[0] as { Report: { ReportItems?: { Type: number; DisplayName?: string }[] } };
      const sentItems = sentDoc.Report?.ReportItems ?? [];
      expect(sentItems.some((i) => i.Type === ReportItemType.SqlDataField && i.DisplayName === 'Last Name')).toBeFalse();
      expect(sentItems.some((i) => i.Type === ReportItemType.SqlDataField && i.DisplayName === 'First Name')).toBeTrue();
    }));

    it('shows the server message when nothing came back', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      reportingService.getDocumentDefinitionPrint.and.returnValue(of({ Content: '', FileName: '', Message: 'Nothing to print.' }));
      component.printDefinition();
      flushMicrotasks();
      expect(lastMessage()).toBe('Nothing to print.');
    }));

    it('falls back to "No Data" for a null result', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      reportingService.getDocumentDefinitionPrint.and.returnValue(of(null as never));
      component.printDefinition();
      flushMicrotasks();
      expect(lastMessage()).toBe('No Data');
    }));

    it('downloads a file when content is returned', () => {
      confirmDoc();
      addDetailField();
      spyOn(HTMLAnchorElement.prototype, 'click').and.stub();
      spyOn(HTMLAnchorElement.prototype, 'dispatchEvent').and.returnValue(true);
      modalService.show.calls.reset();
      reportingService.getDocumentDefinitionPrint.and.returnValue(of({ Content: 'QQ==', FileName: 'Def.docx', Message: '' }));
      component.printDefinition();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(toast.ErrorToast).not.toHaveBeenCalled();
    });

    it('toasts the server text on failure', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      reportingService.getDocumentDefinitionPrint.and.returnValue(throwError(() => ({ error: 'Boom.' })));
      component.printDefinition();
      flushMicrotasks();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to produce the definition', 'Boom.');
    }));

    it('toasts an empty detail when the failure has no text', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      reportingService.getDocumentDefinitionPrint.and.returnValue(throwError(() => new Error('x')));
      component.printDefinition();
      flushMicrotasks();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to produce the definition', '');
    }));

    it('falls back to a default file name when the server sends none', () => {
      confirmDoc();
      addDetailField();
      spyOn(HTMLAnchorElement.prototype, 'click').and.stub();
      spyOn(HTMLAnchorElement.prototype, 'dispatchEvent').and.returnValue(true);
      modalService.show.calls.reset();
      reportingService.getDocumentDefinitionPrint.and.returnValue(of({ Content: 'QQ==', FileName: '', Message: '' }));
      component.printDefinition();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(toast.ErrorToast).not.toHaveBeenCalled();
    });
  });

  describe('schedule panel', () => {
    it('scheduleHasPrompts is true only when a criterion asks for values at runtime', () => {
      expect(component.scheduleHasPrompts()).toBeFalse();
      component.scheduleDefinition.set({ Name: 'X' } as never);
      expect(component.scheduleHasPrompts()).toBeFalse();
      component.scheduleDefinition.set({ Name: 'X', Parameters: [{ PromptForValues: false }] } as never);
      expect(component.scheduleHasPrompts()).toBeFalse();
      component.scheduleDefinition.set({ Name: 'X', Parameters: [{ PromptForValues: false }, { PromptForValues: true }] } as never);
      expect(component.scheduleHasPrompts()).toBeTrue();
    });

    it('does not open while output is disabled', async () => {
      await component.openSchedule();
      expect(component.activePanel()).toBeNull();
      expect(component.scheduleDefinition()).toBeNull();
    });

    it('does not open before the document has been saved', async () => {
      confirmDoc();
      addSource(patientDs);
      addDetailField();
      setParams([dataParam(-1, 'Age')]);
      await component.openSchedule();
      expect(component.activePanel()).not.toBe('schedule');
      expect(component.scheduleDefinition()).toBeNull();
    });

    it('opens with the current report and document payload', async () => {
      prepare();
      await component.openSchedule();
      expect(component.activePanel()).toBe('schedule');
      expect(component.scheduleDefinition()?.Name).toBe('MY_DOC');
      expect(component.scheduleDocuments().length).toBe(1);
      expect(component.scheduleDocuments()[0].Report?.Name).toBe('MY_DOC');
    });

    // Without this guard, a document with no fields scheduled fine and ran on every cycle, silently
    // producing an empty rendered document (same field guard as `requestGenerate`).
    it('refuses to open for a document with no field', async () => {
      prepare({ field: false });
      await component.openSchedule();
      expect(component.activePanel()).not.toBe('schedule');
      expect(component.scheduleDefinition()).toBeNull();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to schedule', 'The document must contain at least one field.  Operation aborted.');
    });

    it('passes the linked functions in the document payload', async () => {
      prepare();
      component.functions.set([{ FunctionName: 'Letter', FunctionCode: 'ABC' }] as never);
      await component.openSchedule();
      expect(component.scheduleDocuments()[0].Functions?.length).toBe(1);
    });

    it('a second click closes the panel and clears the definition', async () => {
      prepare();
      await component.openSchedule();
      await component.openSchedule();
      expect(component.activePanel()).toBeNull();
      expect(component.scheduleDefinition()).toBeNull();
    });

    it('builds the function choices from code, falling back to the name', () => {
      component.functions.set([{ FunctionName: 'Letter', FunctionCode: 'ABC' }, { FunctionName: 'NoCode' }] as never);
      expect(component.scheduleFunctionList()).toEqual([
        { key: 'ABC', text: 'Letter' },
        { key: 'NoCode', text: 'NoCode' },
      ]);
    });
  });

  describe('saveAs', () => {
    let afterSave: jasmine.Spy;
    let logAdd: jasmine.Spy;

    beforeEach(() => {
      afterSave = spyOn(component, 'afterSuccessfulSave');
      logAdd = spyOn(component, 'accessLogAdd');
      spyOrReset(component['location'], 'replaceState').and.stub();
      bridge.request.and.callFake((type: string) =>
        Promise.resolve(type === 'rtd:getBody'
          ? { type: 'rtd:body', v: 1, docxBase64: 'QUJD' }
          : type === 'rtd:findMergeFields'
            ? { type: 'rtd:found', v: 1, hits: [{ subDocument: 'body', count: 1, excerpt: '', index: 0 }] }
            : { type: 'rtd:ok', v: 1 })
      );
      bridge.ready.set(true);
    });

    const named = (): { emitter: Subject<string>; ref: ReturnType<typeof modalRef> } => {
      const emitter = new Subject<string>();
      const ref = modalRef({ named: emitter });
      modalService.show.and.returnValue(ref as never);
      return { emitter, ref };
    };

    it('does nothing when read-only', fakeAsync(() => {
      confirmDoc();
      component.readOnly.set(true);
      modalService.show.calls.reset();
      void component.saveAs();
      settle();
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('does nothing while a save is in flight', fakeAsync(() => {
      confirmDoc();
      component.saving.set(true);
      modalService.show.calls.reset();
      void component.saveAs();
      settle();
      expect(modalService.show).not.toHaveBeenCalled();
    }));

    it('opens the Save As dialog and saves nothing when it is cancelled', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      named();
      void component.saveAs();
      settle();
      expect(lastInitialState()['currentName']).toBe('MY_DOC');
      expect(lastInitialState()['caption']).toBe('Save Document As');
      expect(lastInitialState()['nameLabel']).toBe('Document Name');
      expect(editorService.save).not.toHaveBeenCalled();
    }));

    it('AB#1786237: centers the Save Document As dialog in the viewport', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      named();
      void component.saveAs();
      settle();
      expect((modalService.show.calls.mostRecent().args[1] as { class: string }).class).toBe(
        'modal-dialog-centered report-definition-save-as-dialog'
      );
    }));

    it('AB#1785311: opens Save Document As without the >20-character view warning', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      named();
      void component.saveAs();
      settle();
      expect(lastInitialState()['viewNameWarning']).toBeFalse();
    }));

    it('saves a copy under the new name as a fresh Create', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      component['theData'] = { ...component['theData'], OID: 41 };
      component['concurrencyToken'] = 'old-token';
      component['keyFields'] = [{ ReportName: 'MY_DOC_KEYFIELDS' }] as never;
      component['defaultFields'] = [{ ReportName: 'MY_DOC_DEFAULTFIELDS' }] as never;
      const { emitter } = named();
      void component.saveAs();
      settle();
      emitter.next('COPY_DOC');
      settle();
      const request = editorService.save.calls.mostRecent().args[0];
      expect(request.Document.Report.Name).toBe('COPY_DOC');
      expect(request.Document.Report.OID).toBe(0);
      expect(request.OldOid).toBe(0);
      expect(request.SaveAsFromOid).toBe(41);
      expect(request.ConcurrencyToken).toBeNull();
      expect(request.KeyFields[0].ReportName).toBe('COPY_DOC_KEYFIELDS');
      expect(request.DefaultFields[0].ReportName).toBe('COPY_DOC_DEFAULTFIELDS');
      expect(logAdd.calls.mostRecent().args[0]).toBe(AccessLogAction.Create);
      expect(afterSave).toHaveBeenCalledWith(true, true, false, null, {
        header: 'Save Success!',
        secondary: 'Document Definition Saved Successfully',
      });
    }));

    it('warns that title data is not carried over and saves once the warning closes', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      component['theForm'].controls['FriendlyName'].setValue('My Title');
      const emitter = new Subject<string>();
      const saveAsRef = modalRef({ named: emitter });
      const warnRef = modalRef({ value: 'OK' });
      modalService.show.and.returnValues(saveAsRef as never, warnRef as never);
      void component.saveAs();
      settle();
      emitter.next('COPY_DOC');
      settle();
      expect(lastMessage()).toEqual(jasmine.stringContaining('was not saved to COPY_DOC.'));
      expect(editorService.save).not.toHaveBeenCalled();
      warnRef.onHidden.next();
      settle();
      expect(editorService.save).toHaveBeenCalledTimes(1);
      expect(editorService.save.calls.mostRecent().args[0].Document.Report.FriendlyName).toBe('');
    }));

    it('clears the surfaced tracer and title after the copy is saved', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      component['theForm'].controls['Tracer'].setValue('TR');
      const emitter = new Subject<string>();
      const saveAsRef = modalRef({ named: emitter });
      const warnRef = modalRef({ value: 'OK' });
      modalService.show.and.returnValues(saveAsRef as never, warnRef as never);
      void component.saveAs();
      settle();
      emitter.next('COPY_DOC');
      settle();
      warnRef.onHidden.next();
      settle();
      expect(component['theForm'].controls['Tracer'].value).toBe('');
      expect(component['theForm'].controls['FriendlyName'].value).toBe('');
    }));

    it('tolerates a Save As dialog that exposes no named emitter', fakeAsync(() => {
      confirmDoc();
      addDetailField();
      modalService.show.and.returnValue(modalRef() as never);
      void component.saveAs();
      settle();
      expect(modalService.show).toHaveBeenCalledTimes(1);
      expect(editorService.save).not.toHaveBeenCalled();
    }));
  });

  describe('onRemoveDataSource', () => {
    beforeEach(() => {
      confirmDoc();
      addSource(patientDs);
      addSource(encounterDs);
      modalService.show.calls.reset();
    });

    const sourceCount = (): number => component['theData'].DataSources?.length ?? 0;

    it('ignores an index with no source', () => {
      component.onRemoveDataSource(5);
      expect(sourceCount()).toBe(2);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('ignores the click when read-only', () => {
      component.readOnly.set(true);
      component.onRemoveDataSource(1);
      expect(sourceCount()).toBe(2);
    });

    it('keeps a table that a linked function owns', () => {
      component.functions.set([{ FunctionName: 'Letter', PrimaryDataSource: 'CSQL.Patient' }] as never);
      component.onRemoveDataSource(0);
      expect(sourceCount()).toBe(2);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('blocks removal while a child table is still listed', () => {
      component.sourceTrees.set(new Map([['CSQL.Patient', { ...patientDs, ChildDataSources: [encounterDs] }]]));
      component.onRemoveDataSource(0);
      expect(String(lastMessage())).toMatch(/^Remove the following table\(s\) first:/);
      expect(String(lastMessage())).toContain('Encounter\n');
      expect(sourceCount()).toBe(2);
    });

    it('blocks removal while a criterion uses the table', () => {
      setParams([dataParam(-1, 'Last Name')]);
      component.onRemoveDataSource(0);
      expect(String(lastMessage())).toContain('Selected data source in use.');
      expect(String(lastMessage())).toContain('Selection Criteria---Last Name');
      expect(sourceCount()).toBe(2);
    });

    it('blocks removal while a Details field uses the table', () => {
      addDetailField('Last Name');
      component['theData'] = {
        ...component['theData'],
        ReportItems: component['theData'].ReportItems.map((i) =>
          i.DisplayName === 'Last Name' ? { ...i, SourceData: ['CSQL.Patient.LASTNAME'] } : i
        ),
      };
      component.onRemoveDataSource(0);
      expect(String(lastMessage())).toContain(`Fields${'\n'}---Last Name`);
      expect(sourceCount()).toBe(2);
    });

    it('resolves a formula criterion through its formula sources and blocks', () => {
      reportingService.getFormula.and.returnValue(of({ DataSources: ['CSQL.Patient'] } as never));
      setParams([dataParam(-2, 'Age', { FormulaOID: 9, DataSourceFields: [] })]);
      component.onRemoveDataSource(0);
      expect(reportingService.getFormula).toHaveBeenCalledWith(9);
      expect(String(lastMessage())).toContain('Selected data source in use.');
      modalService.show.calls.reset();
      component.onRemoveDataSource(0);
      expect(reportingService.getFormula).toHaveBeenCalledTimes(1);
      expect(String(lastMessage())).toContain('Selected data source in use.');
    });

    it('treats an unreadable formula as having no sources and removes the table', () => {
      reportingService.getFormula.and.returnValue(throwError(() => new Error('gone')));
      setParams([dataParam(-2, 'Age', { FormulaOID: 9, DataSourceFields: [] })]);
      component.onRemoveDataSource(0);
      expect(sourceCount()).toBe(1);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('removes an unused table, marks the form dirty and refreshes the rail list', () => {
      component['theForm'].markAsPristine();
      component.onRemoveDataSource(1);
      expect(sourceCount()).toBe(1);
      expect(component.sources().length).toBe(1);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('drops the links that touch the removed table', () => {
      component['theData'] = {
        ...component['theData'],
        LinkInfo: [{ SQLTableFrom: 'Patient', SQLTableTo: 'Encounter' }] as never,
      };
      component.onRemoveDataSource(1);
      expect(component['theData'].LinkInfo?.length).toBe(0);
    });

    it('prunes sourceTrees after a successful removal', () => {
      component.sourceTrees.set(new Map([['CSQL.Patient', patientDs], ['CSQL.Encounter', encounterDs]]));
      component.onRemoveDataSource(1); // remove Encounter (index 1)
      expect(component.sourceTrees().has('CSQL.Encounter')).toBeFalse();
      expect(component.sourceTrees().has('CSQL.Patient')).toBeTrue();
    });

    it('does not prune sourceTrees when removal is blocked', () => {
      component.sourceTrees.set(new Map([['CSQL.Patient', { ...patientDs, ChildDataSources: [encounterDs] }]]));
      component.sourceTrees.set(new Map([
        ['CSQL.Patient', { ...patientDs, ChildDataSources: [encounterDs] }],
        ['CSQL.Encounter', encounterDs],
      ]));
      component.onRemoveDataSource(0); // blocked: Encounter child still listed
      expect(component.sourceTrees().has('CSQL.Patient')).toBeTrue();
    });

    it('clears a Details field from the blocker check when it has been deleted from the live document', fakeAsync(() => {
      addDetailField('Last Name');
      component['theData'] = {
        ...component['theData'],
        ReportItems: component['theData'].ReportItems.map((i) =>
          i.DisplayName === 'Last Name' ? { ...i, SourceData: ['CSQL.Patient.LASTNAME'] } : i
        ),
      };
      // First attempt is blocked because the field is still "in" theData.ReportItems
      component.onRemoveDataSource(0);
      expect(String(lastMessage())).toContain('Fields');
      modalService.show.calls.reset();

      // User deleted the merge field from the DevExpress editor; bridge now reports it gone
      bridge.ready.set(true);
      bridge.request.and.callFake(async (type: string) =>
        type === 'rtd:findMergeFields' ? { hits: [] } : { type: 'rtd:ok', v: 1 }
      );
      component.onRemoveDataSource(0);
      flushMicrotasks();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(sourceCount()).toBe(1);
    }));

    it('onJoinToggled marks the form dirty, and does nothing when read-only', () => {
      component['theForm'].markAsPristine();
      component.onJoinToggled(1);
      expect(component['theForm'].dirty).toBeTrue();
      component['theForm'].markAsPristine();
      component.readOnly.set(true);
      component.onJoinToggled(0);
      expect(component['theForm'].dirty).toBeFalse();
    });
  });

  describe('openLinks result', () => {
    beforeEach(() => {
      confirmDoc();
      addSource(patientDs);
      addSource(encounterDs);
      modalService.show.calls.reset();
    });

    it('passes the current links, preserve flag and read-only state to the dialog', () => {
      component['theData'] = { ...component['theData'], LinkInfo: [{ SQLTableFrom: 'Patient' }] as never, PreserveManualLinking: true };
      component.readOnly.set(true);
      emitting('applied');
      component.openLinks();
      expect(lastInitialState()['initialPreserve']).toBeTrue();
      expect((lastInitialState()['initialLinks'] as unknown[]).length).toBe(1);
      expect(lastInitialState()['readOnly']).toBeTrue();
      expect((lastInitialState()['sources'] as unknown[]).length).toBe(2);
    });

    it('stores the applied links and preserve flag and marks the form dirty', () => {
      component['theForm'].markAsPristine();
      const applied = emitting<{ links: unknown[]; preserveManualLinking: boolean }>('applied');
      component.openLinks();
      applied.next({ links: [{ SQLTableFrom: 'Patient', SQLTableTo: 'Encounter' }], preserveManualLinking: true });
      expect(component['theData'].LinkInfo?.length).toBe(1);
      expect(component['theData'].PreserveManualLinking).toBeTrue();
      expect(component.linkCount()).toBe(1);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('tolerates a dialog that exposes no applied emitter', () => {
      modalService.show.and.returnValue(modalRef() as never);
      expect(() => component.openLinks()).not.toThrow();
    });

    it('opens with no links and preserve off when the document has none', () => {
      component['theData'] = { ...component['theData'], LinkInfo: undefined, PreserveManualLinking: undefined };
      emitting('applied');
      component.openLinks();
      expect(lastInitialState()['initialLinks']).toEqual([]);
      expect(lastInitialState()['initialPreserve']).toBeFalse();
    });
  });

  describe('record-selection handlers', () => {
    beforeEach(() => {
      confirmDoc();
      addSource(patientDs);
      modalService.show.calls.reset();
      reportingService.getAvailableFormulas.calls.reset();
    });

    const criterionRef = () => {
      const saved = new Subject<unknown>();
      modalService.show.and.returnValue(modalRef({ saved }) as never);
      return saved;
    };

    it('onAddCondition opens the criterion dialog for the container and kind', () => {
      setParams([dataParam(-1, 'A', { LogicalJoin: 'OR' })]);
      criterionRef();
      component.onAddCondition({ kind: null, containerOid: 0 });
      expect(reportingService.getAvailableFormulas).toHaveBeenCalledWith(['CSQL.Patient'], true);
      const state = lastInitialState();
      expect(state['parameter']).toBeNull();
      expect(state['containerOid']).toBe(0);
      expect(state['kind']).toBeNull();
      expect(state['logicalJoin']).toBe('OR');
      expect(state['readOnly']).toBeFalse();
      expect(typeof state['tempOid']).toBe('number');
    });

    it('passes read-only through to the dialog', () => {
      component.readOnly.set(true);
      criterionRef();
      component.onAddCondition({ kind: null, containerOid: 0 });
      expect(lastInitialState()['readOnly']).toBeTrue();
    });

    it('does not fetch formulas when the document has no sources', () => {
      component['theData'] = { ...component['theData'], DataSources: [] };
      criterionRef();
      component.openCriterion(null);
      expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
      expect(lastInitialState()['formulas']).toEqual([]);
    });

    it('still opens the dialog with no formulas when the formula fetch fails', () => {
      reportingService.getAvailableFormulas.and.returnValue(throwError(() => new Error('down')));
      criterionRef();
      component.openCriterion(null);
      expect(lastInitialState()['formulas']).toEqual([]);
    });

    it('a saved new criterion is appended and its source path joins the sources', () => {
      const saved = criterionRef();
      component['theForm'].markAsPristine();
      component.onAddCondition({ kind: null, containerOid: 0 });
      saved.next({ parameter: dataParam(-5, 'Age'), sourcePath: [encounterDs] });
      expect(names()).toEqual(['Age']);
      expect(component['theData'].DataSources?.map((d) => d.SQLTableName)).toEqual(['Patient', 'Encounter']);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('a saved criterion without a source path still lands in the list', () => {
      const saved = criterionRef();
      component.openCriterion(null);
      saved.next({ parameter: dataParam(-5, 'Age') });
      expect(names()).toEqual(['Age']);
      expect(component['theData'].DataSources?.length).toBe(1);
    });

    it('editing replaces the original criterion in place', () => {
      setParams([dataParam(-1, 'A'), dataParam(-2, 'B')]);
      const original = params()[0];
      const saved = criterionRef();
      component.onEditCriterion(original);
      expect(lastInitialState()['parameter']).toBe(original);
      saved.next({ parameter: { ...original, DisplayName: 'A2' }, sourcePath: [] });
      expect(names()).toContain('A2');
      expect(names()).not.toContain('A');
      expect(names()).toContain('B');
      expect(params().length).toBe(2);
    });

    it('editing an indicator criterion opens the indicator dialog and upserts the result', () => {
      const indicator = dataParam(-3, 'Ind', { ParameterType: 'Indicator', DataSourceFields: [] });
      setParams([indicator]);
      const saved = new Subject<ReporTrackReportParameter>();
      modalService.show.and.returnValue(modalRef({ saved }) as never);
      component.onEditCriterion(params()[0]);
      expect(lastInitialState()['parameter']).toBe(params()[0]);
      expect(lastInitialState()['containerOid']).toBe(0);
      expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
      saved.next({ ...indicator, DisplayName: 'Ind2' });
      expect(names()).toEqual(['Ind2']);
    });

    it('openIndicator with no parameter appends a new indicator', () => {
      const saved = new Subject<ReporTrackReportParameter>();
      modalService.show.and.returnValue(modalRef({ saved }) as never);
      component.openIndicator();
      expect(lastInitialState()['parameter']).toBeNull();
      saved.next(dataParam(-4, 'NewInd', { ParameterType: 'Indicator' }));
      expect(names()).toEqual(['NewInd']);
    });

    it('onEditCriterion on a data criterion keeps its container', () => {
      setParams([dataParam(-1, 'A', { ContainerParameterOID: 0 })]);
      criterionRef();
      component.onEditCriterion(params()[0]);
      expect(lastInitialState()['containerOid']).toBe(0);
    });

    it('onEditCriterion defaults a data criterion with no container to the top level', () => {
      setParams([dataParam(-1, 'A')]);
      criterionRef();
      component.onEditCriterion(params()[0]);
      expect(lastInitialState()['containerOid']).toBe(0);
    });

    it('onAddGroup appends a numbered group', () => {
      setParams([dataParam(-1, 'A')]);
      component.onAddGroup(0);
      expect(names()).toContain('New Parameter Group 1');
      expect(params().find((p) => p.DisplayName === 'New Parameter Group 1')?.ParameterType).toBe('ParameterGroup');
    });

    it('onLevelJoinChanged applies the join to every sibling at the level', () => {
      setParams([dataParam(-1, 'A', { LogicalJoin: 'AND' }), dataParam(-2, 'B', { LogicalJoin: 'AND' })]);
      component.onLevelJoinChanged({ containerOid: 0, join: 'OR' });
      expect(params().every((p) => p.LogicalJoin === 'OR')).toBeTrue();
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('onRemoveCriterion removes just that criterion', () => {
      setParams([dataParam(-1, 'A'), dataParam(-2, 'B')]);
      component.onRemoveCriterion(params()[0]);
      expect(names()).toEqual(['B']);
    });

    it('onUngroup dissolves the group and lifts its members', () => {
      setParams([
        { OID: 10, ParameterType: 'ParameterGroup', DisplayName: 'G', ContainerParameterOID: 0, LogicalJoin: 'AND' },
        dataParam(-1, 'A', { ContainerParameterOID: 10 }),
      ]);
      component.onUngroup(params()[0]);
      expect(names()).toEqual(['A']);
      expect(params()[0].ContainerParameterOID).toBe(0);
    });

    it('onRenameGroup renames only that group', () => {
      setParams([
        { OID: 10, ParameterType: 'ParameterGroup', DisplayName: 'G', ContainerParameterOID: 0 },
        dataParam(-1, 'A', { ContainerParameterOID: 10 }),
      ]);
      component.onRenameGroup({ group: params()[0], name: 'Renamed' });
      expect(names()).toEqual(['Renamed', 'A']);
    });

    it('onMoveCriterion rewrites the list and marks the form dirty', () => {
      setParams([
        { OID: 10, ParameterType: 'ParameterGroup', DisplayName: 'G', ContainerParameterOID: 0 },
        dataParam(-1, 'A', { ContainerParameterOID: 10 }),
        dataParam(-2, 'B', { ContainerParameterOID: 0 }),
      ]);
      component['theForm'].markAsPristine();
      component.onMoveCriterion({ parameter: params()[2], containerOid: 10, before: null });
      expect(params().length).toBe(3);
      expect(component['theForm'].dirty).toBeTrue();
    });

    it('nextTempOid hands out distinct negative ids', () => {
      const first = component.nextTempOid();
      const second = component.nextTempOid();
      expect(first).toBeLessThan(0);
      expect(second).toBeLessThan(first);
    });
  });

  describe('formula library, builder and delete', () => {
    beforeEach(() => {
      confirmDoc();
      addSource(patientDs);
      modalService.show.calls.reset();
      reportingService.getAvailableFormulas.calls.reset();
      reportingService.getReportSqlType.and.returnValue(of('S' as never));
      reportingService.getFormulaForEdit.and.returnValue(of({ OID: 3, LockID: 5 } as never));
      reportingService.deleteFormula.and.returnValue(of(true as never));
    });

    const builderRef = () => {
      const saved = new Subject<number>();
      modalService.show.and.returnValue(modalRef({ saved }) as never);
      return saved;
    };

    describe('loadFormulaLibrary', () => {
      it('clears the list when there are no sources', () => {
        component.libraryFormulas.set([{ OID: 1 }] as never);
        component['theData'] = { ...component['theData'], DataSources: [] };
        component.loadFormulaLibrary();
        expect(component.libraryFormulas()).toEqual([]);
        expect(reportingService.getAvailableFormulas).not.toHaveBeenCalled();
      });

      it('loads once, then serves the cache unless forced', () => {
        reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1 }] as never));
        component.loadFormulaLibrary();
        expect(component.libraryFormulas().length).toBe(1);
        expect(component.libraryLoading()).toBeFalse();
        component.loadFormulaLibrary();
        expect(reportingService.getAvailableFormulas).toHaveBeenCalledTimes(1);
        component.loadFormulaLibrary(true);
        expect(reportingService.getAvailableFormulas).toHaveBeenCalledTimes(2);
      });

      it('treats a null reply as an empty list', () => {
        reportingService.getAvailableFormulas.and.returnValue(of(null as never));
        component.loadFormulaLibrary(true);
        expect(component.libraryFormulas()).toEqual([]);
      });

      it('treats a null collections reply as an empty list', () => {
        reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1 }] as never));
        reportingService.getColumnCollections.and.returnValue(of(null as never));
        component.loadFormulaLibrary(true);
        expect(component.libraryCollections()).toEqual([]);
      });

      it('loads column collections for the document sources alongside the formulas', () => {
        reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1, DisplayName: 'Age' }] as never));
        reportingService.getColumnCollections.and.returnValue(of([{ CollectionOID: 2 }] as never));
        component.loadFormulaLibrary();
        expect(reportingService.getColumnCollections).toHaveBeenCalledWith(['CSQL.Patient']);
        expect(component.libraryFormulas().length).toBe(1);
        expect(component.libraryCollections().length).toBe(1);
      });

      it('keeps the formulas when only the collections call fails', () => {
        reportingService.getAvailableFormulas.and.returnValue(of([{ OID: 1 }] as never));
        reportingService.getColumnCollections.and.returnValue(throwError(() => new Error('boom')));
        component.loadFormulaLibrary();
        expect(component.libraryFormulas().length).toBe(1);
        expect(component.libraryCollections()).toEqual([]);
      });

      it('toasts and empties the list on failure', () => {
        component.libraryFormulas.set([{ OID: 1 }] as never);
        reportingService.getAvailableFormulas.and.returnValue(throwError(() => ({ error: 'No formulas.' })));
        component.loadFormulaLibrary(true);
        expect(component.libraryFormulas()).toEqual([]);
        expect(component.libraryLoading()).toBeFalse();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to load formulas', 'No formulas.');
      });
    });

    describe('openFormulaBuilder', () => {
      it('does nothing when read-only', () => {
        component.readOnly.set(true);
        component.openFormulaBuilder(null);
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('opens a blank builder with the report SQL type and source flag', () => {
        builderRef();
        component.openFormulaBuilder(null);
        const state = lastInitialState();
        expect(state['formula']).toBeNull();
        expect(state['grouped']).toBeFalse();
        expect(state['reportSqlType']).toBe('S');
        expect(state['reportHasSources']).toBeTrue();
        expect(reportingService.getFormulaForEdit).not.toHaveBeenCalled();
      });

      it('uses an empty SQL type when the server returns none', () => {
        reportingService.getReportSqlType.and.returnValue(of(null as never));
        builderRef();
        component.openFormulaBuilder(null);
        expect(lastInitialState()['reportSqlType']).toBe('');
      });

      it('flags a document with no sources to the builder', () => {
        component['theData'] = { ...component['theData'], DataSources: [] };
        builderRef();
        component.openFormulaBuilder(null);
        expect(lastInitialState()['reportHasSources']).toBeFalse();
      });

      it('a saved formula drops its cached sources and force-reloads the library', () => {
        const reload = spyOn(component, 'loadFormulaLibrary');
        component['formulaSources'].set(7, ['CSQL.Patient']);
        const saved = builderRef();
        component.openFormulaBuilder(null);
        saved.next(7);
        expect(component['formulaSources'].has(7)).toBeFalse();
        expect(reload).toHaveBeenCalledWith(true);
        expect(toast.successToast).toHaveBeenCalledWith('Save Success!', 'Formula Saved Successfully');
      });

      it('opens an existing formula with the locked copy', () => {
        builderRef();
        component.openFormulaBuilder({ OID: 3, DisplayName: 'Age' });
        expect(reportingService.getFormulaForEdit).toHaveBeenCalledWith(3);
        expect((lastInitialState()['formula'] as { LockID: number }).LockID).toBe(5);
      });

      it('looks up OID 0 for a formula with no OID', () => {
        builderRef();
        component.openFormulaBuilder({ DisplayName: 'Age' });
        expect(reportingService.getFormulaForEdit).toHaveBeenCalledWith(0);
      });

      it('refuses a formula locked by someone else and shows the lock text', () => {
        reportingService.getFormulaForEdit.and.returnValue(of({ OID: 3, LockID: 1, LockMessage: 'Locked by Sam.' } as never));
        component.openFormulaBuilder({ OID: 3 });
        expect(lastMessage()).toBe(`${FORMULA_LOCKED_MESSAGE}\nLocked by Sam.`);
      });

      it('refuses with the bare message when no lock text is given', () => {
        reportingService.getFormulaForEdit.and.returnValue(of({ OID: 3 } as never));
        component.openFormulaBuilder({ OID: 3 });
        expect(lastMessage()).toBe(FORMULA_LOCKED_MESSAGE);
      });

      it('refuses when the formula cannot be fetched', () => {
        reportingService.getFormulaForEdit.and.returnValue(of(null as never));
        component.openFormulaBuilder({ OID: 3 });
        expect(lastMessage()).toBe(FORMULA_LOCKED_MESSAGE);
      });

      it('toasts when the fetch fails', () => {
        reportingService.getFormulaForEdit.and.returnValue(throwError(() => ({ error: 'Offline.' })));
        component.openFormulaBuilder({ OID: 3 });
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to open the formula', 'Offline.');
        expect(modalService.show).not.toHaveBeenCalled();
      });
    });

    describe('onDeleteFormula', () => {
      it('ignores a read-only document and a formula with no OID', () => {
        component.readOnly.set(true);
        component.onDeleteFormula({ OID: 3, DisplayName: 'Age' });
        component.readOnly.set(false);
        component.onDeleteFormula({ DisplayName: 'Age' });
        component.onDeleteFormula(null as never);
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('confirms with the formula name; Cancel deletes nothing', () => {
        const ref = answer('Cancel');
        component.onDeleteFormula({ OID: 3, DisplayName: 'Age' });
        expect(lastMessage()).toBe('Age will be deleted.');
        ref.onHidden.next();
        expect(reportingService.deleteFormula).not.toHaveBeenCalled();
      });

      it('a dismissed confirmation deletes nothing', () => {
        const ref = modalRef();
        modalService.show.and.returnValue(ref as never);
        component.onDeleteFormula({ OID: 3 });
        expect(lastMessage()).toBe(' will be deleted.');
        ref.onHidden.next();
        expect(reportingService.deleteFormula).not.toHaveBeenCalled();
      });

      it('OK deletes, forgets cached sources and force-reloads the library', () => {
        const reload = spyOn(component, 'loadFormulaLibrary');
        component['formulaSources'].set(3, ['CSQL.Patient']);
        const ref = answer('OK');
        component.onDeleteFormula({ OID: 3, DisplayName: 'Age' });
        ref.onHidden.next();
        expect(reportingService.deleteFormula).toHaveBeenCalledWith(3);
        expect(component['formulaSources'].has(3)).toBeFalse();
        expect(reload).toHaveBeenCalledWith(true);
      });

      it('shows the failure message when the server refuses the delete', () => {
        reportingService.deleteFormula.and.returnValue(of(false as never));
        const reload = spyOn(component, 'loadFormulaLibrary');
        const ref = answer('OK');
        component.onDeleteFormula({ OID: 3, DisplayName: 'Age' });
        ref.onHidden.next();
        expect(lastMessage()).toBe(FORMULA_DELETE_FAILED_MESSAGE);
        expect(reload).not.toHaveBeenCalled();
      });

      it('shows the failure message when the delete call errors', () => {
        reportingService.deleteFormula.and.returnValue(throwError(() => new Error('500')));
        const ref = answer('OK');
        component.onDeleteFormula({ OID: 3, DisplayName: 'Age' });
        ref.onHidden.next();
        expect(lastMessage()).toBe(FORMULA_DELETE_FAILED_MESSAGE);
      });
    });

    describe('column collections', () => {
      it('onCreateCollection opens the collection dialog and reloads on save', () => {
        const load = spyOn(component, 'loadFormulaLibrary');
        const saved = emitting<number>('saved');
        component.onCreateCollection();
        expect(lastModal()).toBe(CollectionModalComponent);
        saved.next(1);
        expect(load).toHaveBeenCalledWith(true);
        expect(toast.successToast).toHaveBeenCalledWith('Save Success!', 'Collection Saved Successfully');
      });

      it('onCreateCollection is a no-op when read-only', () => {
        component.readOnly.set(true);
        component.onCreateCollection();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('onEditCollection loads with the lock and opens the dialog', () => {
        reportingService.getColumnCollectionForEdit.and.returnValue(of({ CollectionOID: 2 } as never));
        component.onEditCollection({ CollectionOID: 2 });
        expect(reportingService.getColumnCollectionForEdit).toHaveBeenCalledWith(2);
        expect(lastModal()).toBe(CollectionModalComponent);
      });

      it('onEditCollection is a no-op without an OID', () => {
        component.onEditCollection({});
        expect(reportingService.getColumnCollectionForEdit).not.toHaveBeenCalled();
      });

      it('onEditCollection reports a failed load', () => {
        reportingService.getColumnCollectionForEdit.and.returnValue(throwError(() => ({ error: 'boom' })));
        component.onEditCollection({ CollectionOID: 2 });
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to open the collection', 'boom');
      });

      it('onDeleteCollection is a no-op without an OID', () => {
        component.onDeleteCollection({});
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('onDeleteCollection deletes on OK and reloads', () => {
        const load = spyOn(component, 'loadFormulaLibrary');
        reportingService.deleteColumnCollection.and.returnValue(of(true as never));
        const ref = answer('OK');
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ref.onHidden.next();
        expect(reportingService.deleteColumnCollection).toHaveBeenCalledWith(2);
        expect(load).toHaveBeenCalledWith(true);
      });

      it('onDeleteCollection does nothing on Cancel', () => {
        const ref = answer('Cancel');
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ref.onHidden.next();
        expect(reportingService.deleteColumnCollection).not.toHaveBeenCalled();
      });

      it('onDeleteCollection reports a refused delete', () => {
        reportingService.deleteColumnCollection.and.returnValue(of(false as never));
        const ref = answer('OK');
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ref.onHidden.next();
        expect(lastMessage()).toBe('C_COL could not be deleted.');
      });

      it('onDeleteCollection reports a failed delete', () => {
        reportingService.deleteColumnCollection.and.returnValue(throwError(() => ({ error: 'boom' })));
        const ref = answer('OK');
        component.onDeleteCollection({ CollectionOID: 2, CollectionName: 'C_COL' });
        ref.onHidden.next();
        expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to delete the collection', 'boom');
      });

      it('onCreateCollection opens a blank dialog with an empty SQL type when the server returns none', () => {
        reportingService.getReportSqlType.and.returnValue(of(null as never));
        emitting<number>('saved');
        component.onCreateCollection();
        const state = lastInitialState();
        expect([state['collection'], state['summary'], state['reportSqlType']]).toEqual([null, null, '']);
      });

      it('onEditCollection opens with no locked copy and an empty SQL type when both come back null', () => {
        reportingService.getColumnCollectionForEdit.and.returnValue(of(null as never));
        reportingService.getReportSqlType.and.returnValue(of(null as never));
        const summary = { CollectionOID: 2 };
        component.onEditCollection(summary);
        const state = lastInitialState();
        expect(state['collection']).toBeNull();
        expect(state['summary']).toBe(summary);
        expect(state['reportSqlType']).toBe('');
      });

      it('onEditCollection and onDeleteCollection are no-ops when read-only', () => {
        component.readOnly.set(true);
        component.onEditCollection({ CollectionOID: 2 });
        component.onDeleteCollection({ CollectionOID: 2 });
        expect(reportingService.getColumnCollectionForEdit).not.toHaveBeenCalled();
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('onDeleteCollection names a nameless collection as empty when refused', () => {
        reportingService.deleteColumnCollection.and.returnValue(of(false as never));
        const ref = answer('OK');
        component.onDeleteCollection({ CollectionOID: 2 });
        ref.onHidden.next();
        expect(lastMessage()).toBe(' could not be deleted.');
      });
    });
  });
});
}
