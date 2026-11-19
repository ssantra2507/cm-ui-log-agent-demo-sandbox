import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  HostListener,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { catchError, forkJoin, map, Observable, of, Subject, switchMap, take, tap } from 'rxjs';
import {
  AccessLog,
  AccessLogAction,
  CommentTemplate,
  Dictionary,
  DictTerm,
  HCMService,
  IndicatorProfileService,
  MidasFunctions,
  QMService,
} from 'projects/cm-midas-api';
import { Dictionaries, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService, DictionaryService, OpenitemsService } from 'src/cm-services/public-api';
import { LockingService } from 'src/cm-services/core/locking.service';
import {
  CommentTemplatePromptRow,
  CommentTemplateSaveRequest,
  CommentTemplateSidebarDetails,
  SidebarCommentsService,
} from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AccessLogRowsService, accessLogPillScope } from 'src/cm-services/core/accesslog-rows.service';
import { PillEntity } from 'src/cm-model/core';
import { HelpService } from 'src/cm-help/service/help.service';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';

/** Configuration for a comment/review template module (HCM, QM, Blood) */
export interface TemplateModuleConfig {
  /** Dictionary containing the template definitions */
  dictionary: DictionaryEnum;
  /** Page title */
  title: string;
  /** Which API service to use for get/set operations */
  apiService: 'hcm' | 'qm' | 'blood';
  /** Function code for permissions */
  functionCode: MidasFunctions;
  /** Configuration for the multi-select section (Functions/Services/none) */
  multiSelectConfig?: {
    /** Type of multi-select: 'functions' for HCM, 'services' for QM, 'none' for Blood */
    type: 'functions' | 'services' | 'none';
    /** Label for the multi-select section and grid column */
    label?: string;
    /** Dictionary enum for the multi-select lookup */
    dictionary?: DictionaryEnum;
    /** Column header for the grid (defaults to label if not provided) */
    gridColumnHeader?: string;
    /** Whether to show "All" checkbox (QM only) */
    allowAll?: boolean;
  };
}

export interface CommentsTemplateDefinitionStorageEntity extends PillEntity {
  Title: string;
  // AB#1749793: Store panel state for restoration after navigation
  panelOpen?: boolean;
  panelMode?: PanelMode;
  editingOID?: number | null;
  // AB#1749793 (reopen fix): Store the actual template data so unsaved edits are preserved
  templateName?: string;
  templateCode?: string;
  templateFunctions?: DictTerm[];
  templatePrompts?: { Comments: string; Lines: string }[];
  allServices?: boolean;
  // AB#1783095: Store grid search/sort so they survive a pill switch, same as the panel state above
  search?: string;
  sortAscending?: boolean;
  // AB#1789377: A Save was already attempted against the restored data above and failed validation,
  // so the drawer's inline messages should re-show on restore instead of only after a fresh Save click
  showValidationErrors?: boolean;
}

/** A row of the templates grid. Detail fields stay empty until the row's page is fetched. */
interface TemplateRow {
  OID: number;
  /** Name with any deactivation marker stripped — what the grid and the panel display. */
  Name: string;
  Code: string;
  Deactivated: boolean;
  Functions: DictTerm[];
  Prompts: { Comments: string; Lines: string }[];
  LockID?: number;
  /**
   * The record HCMCmtTemplDefnGet last returned, kept whole so a save can resend the fields this
   * screen never edits (Type, App, the service list) instead of blanking them out.
   */
  Detail?: CommentTemplate;
  /** True once HCMCmtTemplDefnGet has filled Functions/Prompts for this row. */
  detailLoaded: boolean;
}

type PanelMode = 'new' | 'edit';

/** A code ready to save, and whether auto-assign reserved it in the dictionary to produce it. */
interface ResolvedCode {
  code: string;
  reserved: boolean;
}

/** Dictionary lookup is unpaged — high enough to cover every template in a tenant. */
const TEMPLATE_MAX_TO_RETURN = 10000;

/** Rows shown per page. Applicable areas are fetched one request per row, so the page bounds the fan-out. */
const PAGE_SIZE = 10;

/** Applicable-area pills rendered inline before the rest collapse into a "+N more" callout. */
const MAX_VISIBLE_AREAS = 3;

/** Suffix the API uses to mark a template as deactivated. */
const DEACTIVATED_SUFFIX = '@';

@Component({
  selector: 'cm-comments-template-definition',
  templateUrl: './comments-template-definition.component.html',
  styleUrls: ['./comments-template-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentsTemplateDefinitionComponent
  extends OpenComponent<CommentsTemplateDefinitionStorageEntity>
  implements OnInit, OnDestroy
{
  /** Module configuration read from route data */
  config!: TemplateModuleConfig;

  title = 'Comments Template Definition';
  functionCode: MidasFunctions;

  readonly pageSize = PAGE_SIZE;
  readonly maxVisibleAreas = MAX_VISIBLE_AREAS;

  readonly templates = signal<TemplateRow[]>([]);
  readonly search = signal('');
  readonly sortAscending = signal(true);
  readonly currentPage = signal(1);
  readonly statusFilter = signal<'All' | 'Active' | 'Deactivated'>('All');

  /** OID whose "+N more" callout is expanded, or null when every callout is closed. */
  readonly overflowOID = signal<number | null>(null);

  readonly panelOpen = signal(false);
  readonly panelMode = signal<PanelMode>('new');
  readonly editingOID = signal<number | null>(null);

  /** Track if the sidebar form has unsaved changes */
  private isDirty = signal(false);

  /** Store the initial template state when panel opens to detect actual changes */
  private initialTemplateState: CommentTemplateSidebarDetails | null = null;

  /** Emits when save completes successfully - used for save-then-navigate flows */
  private saveCompleted$ = new Subject<void>();

  readonly filteredTemplates = computed(() => {
    const term = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    // Search against the raw name (preserving any `@` characters in the actual name) so users can
    // find templates that legitimately contain `@` in their names. Only strip markers for sorting.
    let matches = term
      ? this.templates().filter(
          (row) =>
            row.Name.toLowerCase().includes(term) ||
            (row.Code ?? '').toLowerCase().includes(term)
        )
      : this.templates();

    // Apply status filter
    if (status !== 'All') {
      matches = matches.filter((row) => (status === 'Active' ? !row.Deactivated : row.Deactivated));
    }

    const direction = this.sortAscending() ? 1 : -1;
    return [...matches].sort(
      (a, b) => this.stripDeactivationMarker(a.Name).localeCompare(this.stripDeactivationMarker(b.Name)) * direction
    );
  });

  readonly totalCount = computed(() => this.filteredTemplates().length);

  readonly pagedTemplates = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredTemplates().slice(start, start + this.pageSize);
  });

  private readonly hcmApiService = inject(HCMService);
  private readonly qmApiService = inject(QMService);
  private readonly indicatorProfileService = inject(IndicatorProfileService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly helpService = inject(HelpService);
  private readonly route = inject(ActivatedRoute);
  private readonly ngZone = inject(NgZone);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly sidebarCommentsService = inject(SidebarCommentsService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly lockingService = inject(LockingService);

  /** True while the drawer is open, so reopening it does not re-announce the status. */
  private sidebarEnabled = false;

  /** Areas and content the drawer last handed over, read back while that save is in flight. */
  private pendingFunctions: DictTerm[] = [];
  private pendingPrompts: CommentTemplatePromptRow[] = [];
  private pendingAllServices: boolean = false;

  /**
   * What the open drawer is editing, written only when the panel is opened. `editingOID` cannot be
   * used for this: the sidebar status subscription closes the panel — clearing that signal — on any
   * `false` the status stream carries, which would turn an in-flight edit into an insert.
   */
  private panelTarget: { oid: number | null; isNew: boolean } | null = null;

  /** LockID the open drawer's row holds, so it can be released on every exit path. */
  private editLockID: number | null = null;

  /**
   * Code CodeAutoAssign reserved for the template in the drawer, sitting in the Code field unsaved.
   * Held because a reserved code is already in the dictionary: the save has to know not to check it
   * for duplicates — it would collide with itself — and an abandoned drawer has to hand it back.
   */
  private assignedCode = '';

  /**
   * AB#1749793: Flag to restore panel after templates load (when returning from navigation with edit panel open).
   */
  private restorePanelAfterLoad = false;

  /**
   * AB#1749793 (pill-switching fix): Cache the last known sidebar details locally.
   * This ensures we can save data even if the sidebar service clears its BehaviorSubject
   * before ngOnDestroy fires (which can happen during pill switching).
   */
  private lastKnownTemplateData: CommentTemplateSidebarDetails | null = null;

  /** Access log for audit trail */
  private accessLog: AccessLog = GetDefaultAccessLog();

  /** AB#1778958: the rows this page has written, kept open until the pill closes */
  private readonly accessLogRows = inject(AccessLogRowsService);

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private accessLogService: AccessLogService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    // Read configuration from route data
    this.config = this.route.snapshot.data.templateConfig as TemplateModuleConfig;
    if (!this.config) {
      throw new Error('TemplateModuleConfig not found in route data. Check routing configuration.');
    }

    // Set title and function code from config
    this.title = this.config.title;
    this.functionCode = this.config.functionCode;

    this.registerForTemplateSidebar();

    // Use the actual current route path instead of a computed one to ensure each template type
    // (HCM, QM, Blood) gets its own unique pill and session storage
    const currentRoute = this.router.url.split('?')[0]; // Remove query params if any
    const pillKey = `${this.functionCode}|0`; // Unique key per template type

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: '',
      Route: currentRoute,
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      this.title = storedData?.Title ?? this.title;
      // AB#1783095: Restore grid search/sort regardless of panel state
      this.search.set(storedData?.search ?? '');
      this.sortAscending.set(storedData?.sortAscending ?? true);
      // AB#1749793: Restore panel state if it was open when user navigated away
      if (storedData?.panelOpen) {
        this.panelOpen.set(true);
        this.panelMode.set(storedData.panelMode ?? 'new');
        this.editingOID.set(storedData.editingOID ?? null);
        this.panelTarget = { oid: storedData.editingOID ?? null, isNew: storedData.panelMode === 'new' };

        // AB#1749793 (reopen fix): Restore the user's entered data, not an empty structure
        // This preserves unsaved edits for both new templates and edited templates
        const restoredName = storedData.templateName ?? '';
        const restoredCode = storedData.templateCode ?? '';
        const restoredFunctions = storedData.templateFunctions ?? [];
        const restoredPrompts = storedData.templatePrompts ?? [{ Comments: '', Lines: '' }];

        const showMulti = this.config.multiSelectConfig?.type !== 'none';
        if (storedData.panelMode === 'new') {
          // For new template, restore the user's entered data
          this.pushToSidebar({
            mode: 'new',
            name: restoredName,
            code: restoredCode,
            functions: restoredFunctions,
            prompts: restoredPrompts,
            showMultiSelect: showMulti,
            multiSelectLabel: showMulti ? (this.config.multiSelectConfig?.label || 'Areas where available') : undefined,
            allServices: false,
            // AB#1789377: Restore the "Save already failed" flag so the drawer re-shows the same
            // inline messages instead of losing them on this pill remount.
            showValidationErrors: storedData.showValidationErrors,
          });
        } else if (storedData.editingOID != null) {
          // For edit mode, also restore from stored data instead of re-fetching
          // This preserves unsaved edits the user made before navigating away
          this.pushToSidebar({
            mode: 'edit',
            name: restoredName,
            code: restoredCode,
            functions: restoredFunctions,
            prompts: restoredPrompts,
            showMultiSelect: showMulti,
            multiSelectLabel: showMulti ? (this.config.multiSelectConfig?.label || 'Areas where available') : undefined,
            allServices: storedData.allServices ?? false,
            // AB#1789377: same restore as the new-template branch above.
            showValidationErrors: storedData.showValidationErrors,
          });
          // Don't set restorePanelAfterLoad - we already have the data
        }
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    this.loadTemplates();
  }

  override ngOnDestroy(): void {
    // Leaving the screen with a code reserved and unsaved burns the number, so hand it back. Subscribed
    // outside SubSink on purpose: sinking it would have super() cancel the request on the way out.
    if (this.assignedCode) {
      const dictionaryId = this.getDictionaryId(this.config.dictionary);
      this.dictionaryService.cancelAutoAssignCode(dictionaryId, this.assignedCode).subscribe();
      this.assignedCode = '';
    }
    // Release any held lock here too, since this can fire on exit paths that skip closePanel().
    if (this.editLockID) {
      this.lockingService.removeLock(this.editLockID);
      this.editLockID = null;
    }
    // AB#1749793: Save current state (including panel state) so it persists across navigation.
    // DO NOT call closePanel() here - that would clear the state we just saved.
    this.saveDataToSessionStorage();
    // Just close the sidebar UI, but keep the service state and panel signals intact
    this.sidebarCommentsService.setCommentTemplateSidebarStatus(false);
    super.ngOnDestroy();
  }

  // AB#1749793: Save state on browser close/refresh
  @HostListener('window:pagehide')
  pagehideHandler(): void {
    this.saveDataToSessionStorage();
  }

  /** Tracks the drawer's open state and applies whatever it hands back on save. */
  private registerForTemplateSidebar(): void {
    this.subSink.sink = this.sidebarCommentsService.getCommentTemplateSidebarStatus().subscribe((status) => {
      // AB#1749793 (pill-switching fix): When sidebar closes (status goes false), save data FIRST
      // This happens during pill switching and ensures we capture data before anything is cleared
      if (status === false && this.sidebarEnabled === true && this.panelOpen()) {
        // Sidebar is closing - save current state immediately before anything else
        this.saveDataToSessionStorage();
      }

      this.sidebarEnabled = status;
      // AB#1749793: Don't call closePanel() on sidebar hide - preserves state across navigation.
      // closePanel() is only called on explicit user actions (Cancel, Save, or screen unmount in ngOnDestroy).
      if (status === false) {
        this.cdr.markForCheck();
      }
    });

    // AB#1749793 (pill-switching fix): Cache sidebar data locally and save immediately
    // This ensures we have a copy even if the service clears its BehaviorSubject before we save
    this.subSink.sink = this.sidebarCommentsService.getCommentTemplateDetails().subscribe((details) => {
      if (details && this.panelOpen()) {
        // Cache the data locally so we have it even if the service clears it later
        this.lastKnownTemplateData = details;
        // Update dirty flag when sidebar details change
        this.updatePillDirtyFlag();
        // Save immediately so data is persisted before any unexpected navigation/pill-switching
        this.saveDataToSessionStorage();
      }
    });

    this.subSink.sink = this.sidebarCommentsService.commentTemplateSave$.subscribe((request) => {
      this.savePanel(request);
    });

    this.subSink.sink = this.sidebarCommentsService.commentTemplateCodeRequest$.subscribe(() => {
      this.assignCodeForNewTemplate();
    });

    this.subSink.sink = this.sidebarCommentsService.commentTemplateCloseRequest$.subscribe(() => {
      this.handleCloseRequest();
    });
  }

  /**
   * Fills the drawer's Code field for a template that was named with the code left blank, with the
   * code CodeAutoAssign reserves in the dictionary. Also refreshes the function's SmartMenu count,
   * which is what the legacy screen does at this point in the flow.
   *
   * Answers the drawer either way. A blank tells it no code was assigned, which re-arms the request
   * and leaves the field for the user to type into — `resolveCode` still assigns one at save time, so
   * a failure here costs nothing but the convenience. Said out loud rather than swallowed: an empty
   * box that was meant to fill itself reads as the screen being broken.
   */
  private assignCodeForNewTemplate(): void {
    this.updateSmartMenuCount();

    this.subSink.sink = this.dictionaryService
      .getAutoAssignCode(Dictionary.HCMCommentsTemplates531)
      .pipe(
        catchError((error: { error?: { Error?: string }; message?: string }) => {
          this.toastService.ErrorToast(
            'Unable to assign a code',
            this.serverMessage(error) ?? 'Enter a code, or leave it blank to have one assigned on save.'
          );
          return of('');
        })
      )
      .subscribe((code: string) => {
        const assigned = code?.trim() ?? '';
        // Release whatever an earlier blur reserved and never used, so only one code is ever held.
        if (this.assignedCode && this.assignedCode !== assigned) {
          this.releaseCode(this.assignedCode);
        }
        this.assignedCode = assigned;
        this.sidebarCommentsService.setCommentTemplateCode(assigned);
      });
  }

  /**
   * Updates the open function's SmartMenu count. Incidental to naming a template — nothing on this
   * screen reads the count back — so a failure is logged rather than put in front of the user.
   */
  private updateSmartMenuCount(): void {
    if (!this.functionCode) {
      return;
    }
    this.subSink.sink = this.indicatorProfileService
      .smartMenuUpdateCount(this.functionCode)
      .pipe(catchError(() => of(null)))
      .subscribe();
  }

  cancelForm(): void {
    if (this.isDirty()) {
      this.confirmDiscardChanges(() => {
        this.closePanel();
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
      });
    } else {
      // Close the panel (and release its lock) even with nothing dirty to confirm.
      this.closePanel();
      this.purgeSelf();
      this.router.navigate([this.getReturnRoute()]);
    }
  }

  /** Handles close request from sidebar (Cancel button or X click) */
  private handleCloseRequest(): void {
    if (this.isDirty()) {
      this.confirmDiscardChanges(() => {
        this.closePanel();
      });
    } else {
      this.closePanel();
    }
  }

  loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('');
  }

  // ── Grid ────────────────────────────────────────────────────────────────────

  onSearchChange(value: string): void {
    this.ngZone.run(() => {
      this.search.set(value ?? '');
      this.currentPage.set(1);
      this.overflowOID.set(null);
      this.loadVisibleDetails();
    });
  }

  onStatusFilterChange(status: 'All' | 'Active' | 'Deactivated'): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
    this.overflowOID.set(null);
    this.loadVisibleDetails();
  }

  /** Paging away leaves the edited row off screen, so the drawer closes with the page change. */
  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    if (this.isDirty()) {
      this.confirmDiscardChanges(() => {
        this.ngZone.run(() => {
          this.currentPage.set(detail.page ?? detail.current ?? 1);
          this.overflowOID.set(null);
          this.closePanel();
          this.loadVisibleDetails();
        });
      });
    } else {
      this.ngZone.run(() => {
        this.currentPage.set(detail.page ?? detail.current ?? 1);
        this.overflowOID.set(null);
        this.closePanel();
        this.loadVisibleDetails();
      });
    }
  }

  toggleSort(): void {
    // An empty grid shows no sort affordance, so there is nothing to re-sort or re-fetch.
    if (this.totalCount() === 0) {
      return;
    }
    this.sortAscending.update((ascending) => !ascending);
    this.currentPage.set(1);
    this.overflowOID.set(null);
    this.loadVisibleDetails();
  }

  visibleAreas(row: TemplateRow): DictTerm[] {
    return row.Functions.slice(0, this.maxVisibleAreas);
  }

  overflowAreas(row: TemplateRow): DictTerm[] {
    return row.Functions.slice(this.maxVisibleAreas);
  }

  toggleOverflow(row: TemplateRow, event: Event): void {
    event.stopPropagation();
    this.overflowOID.update((oid) => (oid === row.OID ? null : row.OID));
  }

  /**
   * Closes the "+N more" callout on any click that is not the toggle itself — the toggle stops
   * propagation, so a click that reaches the document is by definition a click elsewhere.
   */
  @HostListener('document:click')
  closeOverflow(): void {
    if (this.overflowOID() !== null) {
      this.overflowOID.set(null);
    }
  }

  /** Grid name for a row — `Name` is the API's own value, `@` and all, shown exactly as stored. */
  displayName(row: TemplateRow): string {
    return row.Name;
  }

  // ── Side panel ──────────────────────────────────────────────────────────────

  openNewPanel(): void {
    this.panelMode.set('new');
    this.editingOID.set(null);
    this.panelOpen.set(true);
    this.isDirty.set(false);
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    const showMulti = this.config.multiSelectConfig?.type !== 'none';
    const newTemplateState = {
      mode: 'new' as const,
      name: '',
      code: '',
      functions: [],
      prompts: [{ Comments: '', Lines: '' }],
      showMultiSelect: showMulti,
      multiSelectLabel: showMulti ? (this.config.multiSelectConfig?.label || 'Areas where available') : undefined,
      allServices: false,
    };
    this.initialTemplateState = newTemplateState as CommentTemplateSidebarDetails;
    this.panelTarget = { oid: null, isNew: true };
    // A new template has no record to lock.
    this.editLockID = null;
    this.pushToSidebar(newTemplateState);
    // AB#1749793: Save panel state immediately so it persists across navigation
    this.saveDataToSessionStorage();
  }

  /** Opens the drawer for a row, fetching its detail first when the grid has only the summary. */
  openEditPanel(row: TemplateRow): void {
    // Check if there are unsaved changes before opening a different template
    if (this.isDirty() && this.editingOID() !== row.OID) {
      this.confirmDiscardChanges(() => {
        this.proceedToOpenPanel(row);
      });
      return;
    }
    this.proceedToOpenPanel(row);
  }

  /** Actually opens the edit panel after dirty check passes */
  private proceedToOpenPanel(row: TemplateRow): void {
    this.subSink.sink = this.ensureDetail(row).subscribe((detailed) => {
      if (!detailed) {
        return;
      }
      // No lock and a message means someone else holds the record. Show modal with option to open
      // as read-only.
      const lockMessage = detailed.Detail?.LockMessage?.trim();
      if (lockMessage) {
        // AB#1749709: Show modal with Cancel and Open as Read-Only options
        this.showLockedTemplateModal(lockMessage, detailed);
        return;
      }
      this.panelMode.set('edit');
      this.editingOID.set(detailed.OID);
      this.panelOpen.set(true);
      this.isDirty.set(false);
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
      // A previous row's lock may still be tracked here if the panel switched rows directly —
      // openEditPanel() skips closePanel() when nothing was dirty. Release it before overwriting,
      // or switching rows without saving/closing leaks a lock per row switched through.
      if (this.editLockID) {
        this.lockingService.removeLock(this.editLockID);
      }
      // The fetch above took the lock for this row — track it so it can be released on exit.
      this.editLockID = detailed.LockID ?? null;
      const showMulti = this.config.multiSelectConfig?.type !== 'none';
      const editTemplateState = {
        mode: 'edit' as const,
        name: detailed.Name,
        code: detailed.Code,
        functions: [...detailed.Functions],
        prompts: detailed.Prompts.map((prompt) => ({ ...prompt })),
        showMultiSelect: showMulti,
        multiSelectLabel: showMulti ? (this.config.multiSelectConfig?.label || 'Areas where available') : undefined,
        allServices: detailed.Detail?.AllServices ?? false,
      };
      this.initialTemplateState = editTemplateState as CommentTemplateSidebarDetails;
      this.panelTarget = { oid: detailed.OID, isNew: false };
      this.pushToSidebar(editTemplateState);
      // AB#1749793: Save panel state immediately so it persists across navigation
      this.saveDataToSessionStorage();
      this.cdr.markForCheck();
    });
  }

  /**
   * Shows a modal when a template is locked by another user.
   * Provides options to Cancel or Open as Read-Only.
   * AB#1749709: Lock handling with read-only option
   */
  private showLockedTemplateModal(lockMessage: string, detailed: TemplateRow): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Record is Locked',
        message: lockMessage,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          {
            text: 'Open as Read-Only',
            value: 'oaro',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );

    const messageRef = this.modalService.show(MessageComponent, modalOptions);

    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      if (messageRef.content.formclosed && messageRef.content.value === 'oaro') {
        // User chose to open as read-only. Release whatever lock the previous row's edit panel
        // was holding — read-only mode never takes a lock, so there's nothing to track in its place.
        if (this.editLockID) {
          this.lockingService.removeLock(this.editLockID);
        }
        this.editLockID = null;
        this.panelMode.set('edit'); // Set to edit first (will be overridden by readonly mode in drawer)
        this.editingOID.set(detailed.OID);
        this.panelOpen.set(true);
        this.panelTarget = { oid: detailed.OID, isNew: false };
        const showMulti = this.config.multiSelectConfig?.type !== 'none';
        const readonlyTemplateState = {
          mode: 'readonly' as const,
          name: detailed.Name,
          code: detailed.Code,
          functions: [...detailed.Functions],
          prompts: detailed.Prompts.map((prompt): CommentTemplatePromptRow => ({ ...prompt })),
          showMultiSelect: showMulti,
          multiSelectLabel: showMulti ? (this.config.multiSelectConfig?.label || 'Areas where available') : undefined,
          allServices: detailed.Detail?.AllServices ?? false,
        };
        // Baseline for updatePillDirtyFlag() — without this it compares against whatever
        // initialTemplateState was left over from a prior panel, marking a read-only open dirty.
        this.initialTemplateState = readonlyTemplateState as CommentTemplateSidebarDetails;
        this.pushToSidebar(readonlyTemplateState);
        // AB#1749793: Save panel state immediately so it persists across navigation
        this.saveDataToSessionStorage();
        this.cdr.markForCheck();
      }
      // If Cancel was clicked or modal dismissed, do nothing (drawer stays closed)
    });
  }

  /** Forces the sidebar container open, then hands the drawer the template to edit. */
  private pushToSidebar(details: CommentTemplateSidebarDetails): void {
    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    // Details before status. The drawer holds them in a replaying subject, so a status flip re-reads
    // whatever is in there — publishing the template first means that read can only ever see this
    // template rather than the one the drawer was last opened for.
    this.sidebarCommentsService.setCommentTemplateDetails(details);
    if (!this.sidebarEnabled) {
      this.sidebarCommentsService.setCommentTemplateSidebarStatus(true);
    }
  }

  closePanel(): void {
    this.panelOpen.set(false);
    this.editingOID.set(null);
    this.panelTarget = null;
    this.isDirty.set(false);
    // Clear dirty flag from pill
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    // Release the lock the open row holds.
    if (this.editLockID) {
      this.lockingService.removeLock(this.editLockID);
      this.editLockID = null;
    }
    // The drawer is going away with a reserved code still in it, so hand the number back. A save that
    // used it clears `assignedCode` first, which is what stops this releasing a code now in use.
    this.releaseCode(this.assignedCode);
    this.assignedCode = '';
    // Drop the published template as well as the status, so nothing is left for the next open to
    // replay. Unguarded: the drawer can be showing a template even when this screen thinks it is not.
    this.sidebarCommentsService.setCommentTemplateDetails(null);
    this.sidebarCommentsService.setCommentTemplateSidebarStatus(false);
    // AB#1749793 (pill-switching fix): Clear the cached data when explicitly closing
    this.lastKnownTemplateData = null;
    // AB#1749793: Save the cleared panel state so it doesn't reopen on return
    this.saveDataToSessionStorage();
  }

  /** Update the pill's dirty flag based on sidebar form changes */
  private updatePillDirtyFlag(): void {
    // Only mark as dirty if there are actual changes from the initial state
    if (this.lastKnownTemplateData && this.panelOpen() && this.initialTemplateState) {
      const hasChanges = JSON.stringify(this.lastKnownTemplateData) !== JSON.stringify(this.initialTemplateState);
      this.isDirty.set(hasChanges);
      this.openItemsService.setItemIsDirty(this.footerItemIndex, hasChanges);
    }
  }

  /** Validates, resolves the code, checks it for duplicates and persists what the drawer sent. */
  private savePanel(edited: CommentTemplateSaveRequest): void {
    // Fall back to the panel signals if the target was cleared while the drawer stayed open, so a
    // save can never be dropped on the floor without the user being told why.
    const target = this.panelTarget ?? { oid: this.editingOID(), isNew: this.panelMode() === 'new' };
    const name = edited.name?.trim();
    if (!name) {
      this.toastService.ErrorToast('Unable to save the template', 'Enter a template name before saving.');
      return;
    }
    // AB#1744284: Validate that at least one applicable area/service is selected, but only when multi-select is enabled
    // Blood templates have no multi-select, so this validation doesn't apply
    // QM templates can use "All Services" checkbox OR select specific services
    const requiresMultiSelect = this.config.multiSelectConfig?.type !== 'none';
    const hasAllServices = edited.allServices === true;
    const hasSpecificSelections = edited.functions && edited.functions.length > 0;

    if (requiresMultiSelect && !hasAllServices && !hasSpecificSelections) {
      const label = this.config.multiSelectConfig?.label || 'applicable area';
      this.toastService.ErrorToast(
        'Unable to save the template',
        `You must either select "All Services" or choose at least one ${label.toLowerCase()} before data can be saved.`
      );
      return;
    }
    const { oid, isNew } = target;
    this.pendingFunctions = edited.functions;
    this.pendingPrompts = edited.prompts.filter((prompt) => !!prompt.Comments?.trim());
    this.pendingAllServices = edited.allServices ?? false;

    // Holds an auto-assigned code while its save is in flight. Generating one reserves it in the
    // dictionary, so a save that never lands has to hand it back or the number is burnt.
    let reservedCode = '';

    const fail = (message?: string): Observable<boolean> => {
      // Released, so it is no longer reserved — forget it, or a retry would skip the duplicate check
      // on a code that is now free for anyone to take.
      if (reservedCode && reservedCode === this.assignedCode) {
        this.assignedCode = '';
      }
      this.releaseCode(reservedCode);
      reservedCode = '';
      this.toastService.ErrorToast('Unable to save the template', message ?? 'Please try again.');
      return of(false);
    };

    this.subSink.sink = this.resolveCode(edited.code)
      .pipe(
        switchMap((resolved) => {
          reservedCode = resolved.reserved ? resolved.code : '';
          return this.checkDuplicateCode(resolved, oid).pipe(
            switchMap((duplicateMessage: string) => {
              // The name is persisted exactly as the user left it — `@` wherever they put it, however
              // many times — rather than normalized to a single trailing marker. Only the row-level
              // Activate/Deactivate toggle (`changeActivation`) rewrites the marker itself.
              return duplicateMessage
                ? fail(duplicateMessage)
                : this.persist(oid, name, resolved.code).pipe(
                    tap((savedOID: number) => {
                      // The code is in use now, so neither the failure path nor closePanel may release it.
                      reservedCode = '';
                      this.assignedCode = '';
                      this.isDirty.set(false);
                      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
                      // Add audit log entry for the save
                      this.addAuditLog(isNew ? AccessLogAction.Create : AccessLogAction.Modify, savedOID);
                      this.toastService.genericToast(
                        isNew ? 'Template created' : 'Template saved',
                        isNew ? `"${name}" has been created.` : `"${name}" has been updated.`,
                        'success'
                      );
                      this.saveCompleted$.next();
                      this.closePanel();
                    }),
                    map(() => true)
            );
        })
        );
      }),
        catchError((error: { error?: { Error?: string }; message?: string }) => fail(this.serverMessage(error)))
      )
      .subscribe(() => this.cdr.markForCheck());
  }

  /**
   * Asks the API whether a code is already taken. Only a code the user typed is worth checking:
   * auto-assign reserves its code in the dictionary as it generates it, so checking that code would
   * always report a duplicate of itself and abort the save. An unchanged code is skipped for the same
   * reason — the only record it can collide with is the one being saved.
   */
  private checkDuplicateCode(resolved: ResolvedCode, oid: number | null): Observable<string> {
    const unchanged = oid != null && this.templates().find((row) => row.OID === oid)?.Code === resolved.code;
    if (resolved.reserved || unchanged) {
      return of('');
    }
    return this.hcmApiService
      .codeCheckDuplicate(Dictionary.HCMCommentsTemplates531, resolved.code, oid ?? undefined)
      .pipe(map((conflict: string) => (conflict?.trim() ? this.duplicateCodeMessage(resolved.code, conflict) : '')));
  }

  /**
   * CodeCheckDuplicate answers with the name of the template already holding the code and nothing
   * else, which on its own reads like an unrelated template name being blamed for the save. Says
   * what the clash actually is and how to get past it.
   */
  private duplicateCodeMessage(code: string, conflictName: string): string {
    const owner = this.stripDeactivationMarker(conflictName);
    return (
      `Code "${code}" is already used by the template "${owner}". ` +
      'Enter a different code, or clear the Code field to have one assigned.'
    );
  }

  /** Pulls the server's own wording out of a failed call, falling back to the client-side message. */
  private serverMessage(error: { error?: { Error?: string }; message?: string }): string | undefined {
    return error?.error?.Error?.trim() || error?.message;
  }

  /** Hands an unused auto-assigned code back to the dictionary so the number is not burnt. */
  private releaseCode(code: string): void {
    if (!code) {
      return;
    }
    this.subSink.sink = this.dictionaryService
      .cancelAutoAssignCode(Dictionary.HCMCommentsTemplates531, code)
      .subscribe();
  }

  // ── Activation ──────────────────────────────────────────────────────────────

  /**
   * Handles click on the Status toggle switch. Only shows confirmation modal when deactivating;
   * activation happens immediately.
   */
  toggleStatus(row: TemplateRow, event: Event): void {
    event.stopPropagation();
    const deactivating = !row.Deactivated;

    if (deactivating) {
      // Show confirmation modal when deactivating
      this.confirmActivationChange(row, event);
    } else {
      // Activate immediately without confirmation
      this.subSink.sink = this.changeActivation(row, false).subscribe(() => this.cdr.markForCheck());
    }
  }

  /**
   * Confirms and then flips the row's activation marker. This is the row action the prototype
   * shows as Delete — the comment-template API exposes no delete, so deactivation stands in for it.
   */
  confirmActivationChange(row: TemplateRow, event: Event): void {
    event.stopPropagation();
    const deactivating = !row.Deactivated;
    const cleanName = this.stripDeactivationMarker(row.Name);
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: deactivating ? 'Deactivate Template' : 'Activate Template',
        message: deactivating
          ? `Are you sure you want to deactivate "${cleanName}"? It will no longer be offered when entering comments.`
          : `Are you sure you want to activate "${cleanName}"? It will be offered again when entering comments.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: deactivating ? 'Deactivate' : 'Activate',
            value: 'Confirm',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService.show(MessageComponent, modalOptions);

    this.subSink.sink = this.modalService.onHidden
      .pipe(
        take(1),
        switchMap(() => (modalRef.content?.value === 'Confirm' ? this.changeActivation(row, deactivating) : of(false)))
      )
      .subscribe(() => this.cdr.markForCheck());
  }

  /**
   * Rewrites the row's name with or without the deactivation marker. The full record has to be
   * resent, so the detail is fetched first — otherwise the save would blank out areas and content.
   */
  private changeActivation(row: TemplateRow, deactivating: boolean): Observable<boolean> {
    return this.ensureDetail(row).pipe(
      switchMap((detailed) => {
        if (!detailed) {
          return of(false);
        }
        // The toggle always normalizes: Deactivate sets exactly one trailing `@` on the clean name,
        // Activate clears every `@` the sidebar (or a prior toggle) may have left anywhere in it.
        const cleanName = this.stripDeactivationMarker(detailed.Name);
        const name = deactivating ? `${cleanName}${DEACTIVATED_SUFFIX}` : cleanName;
        return this.persist(detailed.OID, name, detailed.Code, detailed).pipe(
          tap((savedOID: number) => {
            // Add audit log entry for the activation/deactivation change
            this.addAuditLog(AccessLogAction.Modify, savedOID);
            this.toastService.genericToast(
              deactivating ? 'Template deactivated' : 'Template activated',
              deactivating ? `"${cleanName}" has been deactivated.` : `"${cleanName}" is now active.`,
              'success'
            );
            if (this.editingOID() === detailed.OID) {
              this.closePanel();
            }
          }),
          map(() => true)
        );
      }),
      catchError((error: { error?: { Error?: string }; message?: string }) => {
        this.toastService.ErrorToast(
          deactivating ? 'Unable to deactivate the template' : 'Unable to activate the template',
          this.serverMessage(error) ?? 'Please try again.'
        );
        return of(false);
      })
    );
  }

  /**
   * Shows a confirmation modal when the user attempts to navigate away with unsaved changes.
   * @param onConfirm Callback to execute if the user chooses to discard changes or after successful save
   */
  private confirmDiscardChanges(onConfirm: () => void): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'Would you like to save your changes before closing this page?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          {
            text: 'Save Changes',
            value: 'Save',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService.show(MessageComponent, modalOptions);

    this.subSink.sink = this.modalService.onHidden
      .pipe(
        take(1),
        tap(() => {
          if (modalRef.content?.value === 'Discard') {
            onConfirm();
          } else if (modalRef.content?.value === 'Save') {
            // Get current form data from sidebar and save it
            const details = this.sidebarCommentsService.commentTemplateDetails.value || this.lastKnownTemplateData;
            if (details) {
              const saveRequest: CommentTemplateSaveRequest = {
                name: details.name ?? '',
                code: details.code ?? '',
                functions: details.functions ?? [],
                prompts: details.prompts ?? [],
                allServices: details.allServices ?? false,
              };
              // Save and wait for completion before proceeding
              this.subSink.sink = this.saveCompleted$.pipe(take(1)).subscribe(() => {
                onConfirm();
              });
              this.savePanel(saveRequest);
            } else {
              // No details to save, just close
              onConfirm();
            }
          }
        })
      )
      .subscribe();
  }

  // ── Persistence ─────────────────────────────────────────────────────────────

  /**
   * Sends the template and reloads the grid so the rows always reflect what the server holds.
   * `source` supplies the areas and content when saving outside the drawer (activation changes).
   */
  private persist(oid: number | null, name: string, code: string, source?: TemplateRow): Observable<number> {
    const row = source ?? (oid != null ? this.templates().find((candidate) => candidate.OID === oid) : undefined);
    const functions = source ? source.Functions : this.pendingFunctions;
    const prompts = source ? source.Prompts : this.pendingPrompts;
    const allServices = source ? (source.Detail?.AllServices ?? false) : this.pendingAllServices;

    // Spread the record the server last handed back so the fields this screen never edits — Type, App
    // survive the round trip instead of being dropped from the save. LockMessage is dropped: it describes
    // the state of the read, and echoing it back on a write means nothing.
    // Properties set AFTER the spread override what the server returned with our edited values.
    const request: CommentTemplate = {
      ...(row?.Detail ?? {}),
      LockMessage: undefined,
      OID: oid ?? undefined,
      LockID: row?.LockID ?? row?.Detail?.LockID,
      Name: name,
      Code: code,
      AllServices: allServices,
      // Set both Functions and Services to the same list - the API will use the appropriate one based on template type
      Functions: functions.map((fn) => ({ CTFunction: fn })),
      Services: functions.map((fn) => ({ Service: fn })),
      Prompts: prompts,
    };

    // Reload with the saved row's cached detail dropped, so the grid re-reads the areas and content
    // it just changed instead of redisplaying what was on screen before the save.
    return this.setTemplate(request)
      .pipe(tap((savedOID: number) => this.loadTemplates(savedOID ?? oid ?? undefined)));
  }

  /**
   * Uses the typed code, or has the dictionary reserve the next one when the field was left blank.
   * `reserved` marks the second case, where the code already exists in the dictionary.
   */
  private resolveCode(typedCode: string): Observable<ResolvedCode> {
    const typed = typedCode?.trim();
    if (typed) {
      // A code this screen put in the field is already reserved in the dictionary, so it is `reserved`
      // even though it arrives back looking typed. Calling it typed would send it to CodeCheckDuplicate,
      // which would find the reservation and report the code as a duplicate of itself.
      return of({ code: typed, reserved: typed === this.assignedCode });
    }
    // Convert DictionaryEnum to Dictionary for the API call
    const dictionaryId = this.getDictionaryId(this.config.dictionary);
    return this.dictionaryService
      .getAutoAssignCode(dictionaryId)
      .pipe(map((code: string) => ({ code, reserved: true })));
  }

  /**
   * A name carries the deactivation marker if `@` shows up anywhere, not only as a trailing
   * suffix — a user can type or leave one mid-name, and that still has to read as deactivated.
   */
  private hasDeactivationMarker(name: string): boolean {
    return name.includes(DEACTIVATED_SUFFIX);
  }

  /** Strips every `@` from the name, wherever it appears, collapsing the whitespace it leaves behind. */
  private stripDeactivationMarker(name: string): string {
    return name.split(DEACTIVATED_SUFFIX).join('').replace(/\s{2,}/g, ' ').trim();
  }

  /** Adds an audit log entry for template save actions */
  private addAuditLog(action: AccessLogAction, oid: number | null): void {
    this.accessLog.Action = action;
    this.accessLog.OID = oid ?? 0;
    this.accessLog.FunctionCode = this.functionCode;
    this.accessLog.DataSaved = true;
    // AB#1778958: its own entry row in the pill's rows, open until the pill closes (OpenitemsService closes them all
    // then, sharing the close time as Date/Time Out) - never an exit against the record OID
    this.accessLog.EntryLog = true;
    const scope = this.footerItemIndex >= 0 ? accessLogPillScope(this.footerItemIndex) : null;
    this.accessLogRows.openRow(scope, { ...this.accessLog }).subscribe({ error: () => undefined });
  }

  // ── Loading ─────────────────────────────────────────────────────────────────

  /**
   * Reads every template name/code from the dictionary, then fills in the visible page's detail.
   * @param staleOID row whose cached detail must be discarded so it is re-read from the server.
   */
  private loadTemplates(staleOID?: number): void {
    const dictionaryId = this.getDictionaryId(this.config.dictionary);
    this.subSink.sink = this.dictionaryService
      .getDictionary(
        dictionaryId,
        { MaxToReturn: TEMPLATE_MAX_TO_RETURN, ShowDeactivatedTerms: true },
        false
      )
      .pipe(
        map((results) => Dictionaries.parseDictionary(results)),
        catchError(() => {
          this.toastService.ErrorToast('Failed to load templates', 'Please try again.');
          return of([] as DictTerm[]);
        })
      )
      .subscribe((terms) => {
        const detailByOID = new Map(this.templates().map((row) => [row.OID, row]));
        if (staleOID != null) {
          detailByOID.delete(Number(staleOID));
        }
        this.templates.set(
          terms
            .filter((term) => term?.OID != null)
            .map((term) => this.toRow(term, detailByOID.get(Number(term.OID))))
        );
        this.clampPage();
        this.loadVisibleDetails();

        // AB#1749793: Restore panel after templates load if returning from navigation with edit panel open
        if (this.restorePanelAfterLoad && this.editingOID() != null) {
          this.restorePanelAfterLoad = false;
          const row = this.templates().find((r) => r.OID === this.editingOID());
          if (row) {
            // Re-open the edit panel which will fetch details and push to sidebar
            this.openEditPanel(row);
          }
        }

        this.cdr.markForCheck();
      });
  }

  /**
   * Builds a grid row from a dictionary term, carrying over detail already fetched for that OID so
   * a save does not blank out the areas of rows the user has already seen.
   */
  private toRow(term: DictTerm, previous?: TemplateRow): TemplateRow {
    const rawName = term.Name ?? '';
    // `Name` keeps the API's own value untouched — whatever `@` pattern the server is holding is
    // exactly what the grid shows. `Deactivated` only needs to know one is present, not where.
    const deactivated = this.hasDeactivationMarker(rawName);
    return {
      OID: Number(term.OID),
      Name: rawName,
      Code: term.Code ?? '',
      Deactivated: deactivated,
      Functions: previous?.Functions ?? [],
      Prompts: previous?.Prompts ?? [],
      LockID: previous?.LockID,
      Detail: previous?.Detail,
      detailLoaded: previous?.detailLoaded ?? false,
    };
  }

  /** Fetches areas and content for the rows on screen, one request per row that has none yet. */
  private loadVisibleDetails(): void {
    const pending = this.pagedTemplates().filter((row) => !row.detailLoaded);
    if (!pending.length) {
      return;
    }
    this.subSink.sink = forkJoin(pending.map((row) => this.fetchDetail(row.OID))).subscribe((details) => {
      this.mergeDetails(details);
      // The preview fetch only needs to read the data for display — nobody is editing, so hand
      // the lock straight back instead of leaving it held.
      details.forEach((detail) => {
        if (detail?.LockID) {
          this.lockingService.removeLock(detail.LockID);
        }
      });
      this.cdr.markForCheck();
    });
  }

  /**
   * Resolves a row with areas and content, always fetching fresh — a cached preview's lock may
   * already have been handed back, so reusing it here would open the row believing it holds a
   * lock it doesn't.
   */
  private ensureDetail(row: TemplateRow): Observable<TemplateRow | null> {
    return this.fetchDetail(row.OID).pipe(
      map((detail) => {
        if (!detail) {
          return null;
        }
        this.mergeDetails([detail]);
        return this.templates().find((candidate) => candidate.OID === row.OID) ?? null;
      })
    );
  }

  private fetchDetail(oid: number): Observable<CommentTemplate | null> {
    return this.getTemplate(oid).pipe(
      catchError(() => {
        this.toastService.ErrorToast('Failed to load template', 'Please try again.');
        return of(null);
      })
    );
  }

  private mergeDetails(details: (CommentTemplate | null)[]): void {
    const byOID = new Map<number, CommentTemplate>();
    details.forEach((detail) => {
      if (detail?.OID != null) {
        byOID.set(Number(detail.OID), detail);
      }
    });
    if (!byOID.size) {
      return;
    }
    this.templates.update((rows) =>
      rows.map((row) => {
        const detail = byOID.get(row.OID);
        if (!detail) {
          return row;
        }
        // For QM templates, Services array is populated; for HCM templates, Functions array is populated
        const functionsFromFunctions = (detail.Functions ?? [])
          .map((fn) => fn?.CTFunction)
          .filter((fn): fn is DictTerm => fn?.OID != null);
        const functionsFromServices = (detail.Services ?? [])
          .map((svc) => svc?.Service)
          .filter((svc): svc is DictTerm => svc?.OID != null);
        // Use whichever array has data
        const functions = functionsFromServices.length > 0 ? functionsFromServices : functionsFromFunctions;

        return {
          ...row,
          Code: detail.Code ?? row.Code,
          LockID: detail.LockID,
          Functions: functions,
          Prompts: (detail.Prompts ?? []).map((prompt) => ({
            Comments: prompt?.Comments ?? '',
            Lines: prompt?.Lines ?? '',
          })),
          Detail: detail,
          detailLoaded: true,
        };
      })
    );
  }

  /** Keeps the paginator on a page that still has rows after a reload or a filter change. */
  private clampPage(): void {
    const lastPage = Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
    if (this.currentPage() > lastPage) {
      this.currentPage.set(lastPage);
    }
  }

  protected getDataToStore(): CommentsTemplateDefinitionStorageEntity {
    // AB#1749793: Store panel state for restoration after navigation
    const entity: CommentsTemplateDefinitionStorageEntity = {
      Title: this.title,
      panelOpen: this.panelOpen(),
      panelMode: this.panelMode(),
      editingOID: this.editingOID(),
      // AB#1783095: Grid search/sort survive a pill switch, independent of panel state
      search: this.search(),
      sortAscending: this.sortAscending(),
    };

    // AB#1749793 (reopen fix): Capture the user's entered template data so it's not lost on navigation
    if (this.panelOpen()) {
      // AB#1749793 (pill-switching fix): Try service first, fall back to cached data
      // During pill switching, the service might clear before we save, so the cache ensures we don't lose data
      const currentDetails = this.sidebarCommentsService.commentTemplateDetails.value || this.lastKnownTemplateData;
      if (currentDetails) {
        entity.templateName = currentDetails.name;
        entity.templateCode = currentDetails.code;
        entity.templateFunctions = currentDetails.functions;
        entity.templatePrompts = currentDetails.prompts;
        entity.allServices = currentDetails.allServices;
        // AB#1789377: Carry the drawer's "already attempted and invalid" flag through the same
        // round trip, so the inline messages reappear on restore instead of only after a fresh Save.
        entity.showValidationErrors = currentDetails.showValidationErrors;
      }
    }

    return entity;
  }

  // ── Config-driven API helpers ───────────────────────────────────────────────

  /**
   * Converts DictionaryEnum to Dictionary for API calls that need the legacy enum.
   */
  private getDictionaryId(dictionaryEnum: DictionaryEnum): Dictionary {
    switch (dictionaryEnum) {
      case DictionaryEnum.HCMCommentsTemplates:
        return Dictionary.HCMCommentsTemplates531;
      case DictionaryEnum.QMReviewTemplates:
        return Dictionary.QMReviewTemplates178;
      case DictionaryEnum.BloodReviewTemplates:
        return Dictionary.BloodReviewTemplates538;
      default:
        throw new Error(`Unsupported dictionary: ${dictionaryEnum}`);
    }
  }

  /**
   * Fetches a comment template by OID using the appropriate API based on config.
   */
  private getTemplate(oid: number): Observable<CommentTemplate> {
    switch (this.config.apiService) {
      case 'hcm':
        return this.hcmApiService.hCMCmtTemplDefnGet(oid);
      case 'qm':
        return this.qmApiService.getCommentTemplate(oid);
      case 'blood':
        return this.qmApiService.getBloodCommentTemplate(oid);
    }
  }

  /**
   * Saves a comment template using the appropriate API based on config.
   */
  private setTemplate(template: CommentTemplate): Observable<number> {
    switch (this.config.apiService) {
      case 'hcm':
        return this.hcmApiService.hCMCmtTemplDefnSet(template);
      case 'qm':
        return this.qmApiService.setCommentTemplate(template);
      case 'blood':
        return this.qmApiService.setBloodCommentTemplate(template);
    }
  }
}
