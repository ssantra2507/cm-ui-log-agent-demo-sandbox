import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { catchError, debounceTime, distinctUntilChanged, map, of, Subject, switchMap } from 'rxjs';

import {
  AccessLogAction,
  CPMSMapper,
  CPMSMapperGroup,
  CPMSMapperGroupStandardTerm,
  Dictionary,
  DictTerm,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Dictionaries } from 'src/cm-core/classes/dictionaries';
import { ModalResponseButton } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FormHeaderComponent, FormFooterComponent } from 'src/cm-core/layout/public_api';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CpmsService } from 'src/cm-services/core/cpms.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';

import { MappingTreeComponent } from './mapping-tree/mapping-tree.component';
import { TermListComponent } from './term-list/term-list.component';
import { CpmsMappingStorageEntity, CpmsTreeGroupVM, toDisplayTitleCase } from './cpms-mapping.model';
import { CpmsMappingTestIds } from './cpms-mapping.testids';

/**
 * Comparative Database Dictionary / CPMS Mapping (function code CDBM). Facility-wide singleton: the
 * whole mapping table loads/saves by SessionID only (no patient/encounter/episode, no record OID).
 *
 * A two-pane, tab-less System-Management form. Extends ModuleComponent for pill lifecycle, record
 * lock surfacing (setInquiryMode → showRecordLockedOnLoadMessage, CF-024), Modify audit (D-16) and
 * dirty tracking — but, being patient-less, it does its own init (mirroring the non-patient
 * form-definition ModuleComponent) rather than calling the patient-centric beforeOnInit().
 */
@Component({
  selector: 'cm-app-cpms-mapping',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    MappingTreeComponent,
    TermListComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './cpms-mapping.component.html',
  styleUrl: './cpms-mapping.component.scss',
})
export class CpmsMappingComponent extends ModuleComponent<CPMSMapper, CpmsMappingStorageEntity> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = CpmsMappingTestIds;

  // Form-specific services via inject() (the base's ~20 services are wired through the constructor
  // super() call, which is structural and unavoidable — mirroring the form-definition ModuleComponent).
  private readonly cpms = inject(CpmsService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly destroyRef = inject(DestroyRef);

  readonly helpTopic = 'ComparativeDataBaseDictionaryMap_CPMSMapping';

  /** The whole facility graph — this.theData points at the same object; mutated in place on toggle. */
  readonly graph = signal<CPMSMapper | null>(null);
  /** Selected tree node, held as the live model OBJECTS (never a node index — the search filter would
   * break index coupling; legacy's SelectedNode.Index fragility). */
  readonly selected = signal<{ group: CPMSMapperGroup; term: CPMSMapperGroupStandardTerm } | null>(null);
  /** Expanded group indices in the loaded graph's Groups[] — the baseline toggle state, honoured
   * only while no filter is active. */
  readonly expandedGroups = signal<Set<number>>(new Set<number>());
  /** Client-side tree filter text (D-4). */
  readonly treeFilter = signal('');
  /** Explicit expand/collapse toggles made WHILE a filter is active, keyed by group index. Applied on
   * top of the filter's auto-expand-all default so a user can still collapse a matched group without
   * losing the auto-expand behaviour. Reset whenever the filter text changes (AB#1748437). */
  readonly filterExpandOverrides = signal<Map<number, boolean>>(new Map<number, boolean>());
  /** Right-pane facility-dictionary rows for the selected term's group. */
  readonly facilityTerms = signal<DictTerm[]>([]);
  /** Right-pane server search text (D-5) — drives the search box's [value] so a programmatic reset
   * (term/group switch) actually clears the displayed text, not just the query it fires. */
  readonly facilityFilter = signal('');
  /** Bumped on every in-place mutation so OnPush/computed re-evaluate the mutated graph. */
  private readonly mutationVersion = signal(0);

  /** Debounced right-pane server search (D-5). */
  private readonly facilitySearch$ = new Subject<string>();
  /** Selection- and search-driven dictionary loads, switch-mapped to avoid races. */
  private readonly loadTerms$ = new Subject<{ dictNum: Dictionary; search: string }>();

  /** Left-pane tree view model — derived, recompute-on-read (badges have no payload field). */
  readonly treeGroups = computed<CpmsTreeGroupVM[]>(() => {
    this.mutationVersion();
    const filter = this.treeFilter().toLowerCase().trim();
    const g = this.graph();
    if (!g?.Groups) {
      return [];
    }
    const vms = g.Groups.map((group, index) => {
      const terms = (group.StandardTerms ?? []).map((st) => ({
        term: st,
        name: st.Term?.Name ?? '',
        linkCount: st.MappedTerms?.length ?? 0,
      }));
      return {
        group,
        index,
        name: toDisplayTitleCase(group.DictName ?? ''),
        mappedCount: terms.filter((t) => t.linkCount > 0).length,
        totalCount: terms.length,
        terms,
      };
    });
    if (!filter) {
      return vms;
    }
    return vms
      .map((vm) => {
        if (vm.name.toLowerCase().includes(filter)) {
          return vm; // group matches — keep all its terms
        }
        return { ...vm, terms: vm.terms.filter((t) => t.name.toLowerCase().includes(filter)) };
      })
      .filter((vm) => vm.name.toLowerCase().includes(filter) || vm.terms.length > 0);
  });

  /** When a filter is active, every surviving group defaults to expanded, with the user's own
   * in-search toggles (`filterExpandOverrides`) applied on top so collapse/expand still works while
   * searching (This used to ignore the toggle entirely). Otherwise honour the plain
   * toggle set. */
  readonly effectiveExpanded = computed<Set<number>>(() => {
    if (this.treeFilter().trim()) {
      const expanded = new Set(this.treeGroups().map((vm) => vm.index));
      this.filterExpandOverrides().forEach((overrideExpanded, index) => {
        if (overrideExpanded) {
          expanded.add(index);
        } else {
          expanded.delete(index);
        }
      });
      return expanded;
    }
    return this.expandedGroups();
  });

  readonly selectedGroupName = computed(() => toDisplayTitleCase(this.selected()?.group?.DictName ?? ''));
  // Unlike DictName, the standard term's Name isn't stored ALL CAPS — it's already the mixed case
  // the tree shows (CpmsTreeTermVM.name reads the same field verbatim). Title-casing it here would
  // re-capitalize words the tree left lowercase (e.g. "from", "or"), so it's shown as-is.
  readonly selectedTermName = computed(() => this.selected()?.term?.Term?.Name ?? '');
  readonly showEmptyState = computed(() => this.selected() === null);
  readonly linkedOIDs = computed<Set<number>>(() => {
    this.mutationVersion();
    const term = this.selected()?.term;
    // Coerce to Number: MappedTerms come from getCPMSMapping while the facility rows come from
    // getDictionary/parseDictionary — the two endpoints can disagree on OID type (string vs number),
    // and the child's Set.has lookup is strict ===. Without this, initially-linked rows never match.
    return new Set((term?.MappedTerms ?? []).map((m) => Number(m.OID)));
  });
  readonly linkedCount = computed(() => this.linkedOIDs().size);

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: UntypedFormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    toastService: ToastNotificationService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.ComparativeDatabaseDictionary,
      helpService,
      toastService
    );
    this.formName = 'Comparative Database Dictionary';
  }

  /** Empty reactive form — the form has no fields to validate; it exists only for the base's dirty
   * tracking / disable() and is marked dirty explicitly when a link toggles. */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({});
  }

  /** No tabs / no validated fields, so no tab references. */
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }

  protected cleanUpForm(): void {
    // Nothing to reset — the graph is discarded with the component.
  }

  /** Arrow function (not a method) so `this` is bound when passed directly to addEventListener/
   * removeEventListener — a plain method reference would lose its `this` and removeEventListener
   * would fail to find it (different function identity) even after the correct bind. Reuses the same
   * cleanupPage the Cancel/Save & Close paths already call, rather than calling removeLock directly. */
  private readonly releaseLockOnUnload = (): void => {
    if (this.theData?.LockID > 0) {
      this.cleanupPage(this.theData.LockID);
    }
  };

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    // Clear any patient context carried over from a prior page so the patient banner doesn't appear.
    this.patientService.clearPatient();

    // This screen's lock is FeatureLevel.System (care-management-functions.ts) — one global lock for
    // the whole facility, held for as long as any session has this pill open. cleanupPage releases it
    // on Cancel/Save & Close, but a browser refresh/tab-close runs no Angular cleanup at all, so the
    // lock is never released and every later open (this user or another) sees a false "Locked" modal.
    // beforeunload calls the same cleanupPage the Cancel/Save & Close paths already use — no new
    // release logic. Best-effort only: browsers can drop an in-flight request on unload, so this fixes
    // the common case (refresh, closing the tab normally) but not a hard crash — that gap needs a
    // server-side lock TTL.
    window.addEventListener('beforeunload', this.releaseLockOnUnload);
    this.destroyRef.onDestroy(() => window.removeEventListener('beforeunload', this.releaseLockOnUnload));

    // Selection/search dictionary loads, switch-mapped so a late response can't overwrite a newer one.
    this.loadTerms$
      .pipe(
        switchMap(({ dictNum, search }) =>
          dictNum
            ? this.dictionaryService
                // The typed query goes in `Input`; `SearchColumn` selects the column(s) to match on
                // ('Both' = Code + Description, the two columns the term list shows). Passing the query
                // text as `SearchColumn` (its former value) sent a bogus column name, so the server
                // never filtered and the right-pane search failed to scope the list.
                .getDictionary(
                  dictNum,
                  {
                    ShowDeactivatedTerms: true,
                    Input: search ?? '?',
                    SearchColumn: '',
                    PageSize: 500,
                    FunctionCode: this.functionCode,
                    MaxToReturn: 10000,
                    DisplayFields: 'DefaultValue',
                    Filter: 'DefaultValue',
                    Fetch: 'DefaultValue',
                    IndexExactMatch: 'DefaultValue',
                    SearchIndices: 'DefaultValue',
                  },
                  true
                )
                .pipe(
                  map((res) => Dictionaries.parseDictionary(res)),
                  catchError(() => of([] as DictTerm[]))
                )
            : of([] as DictTerm[])
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((terms) => this.facilityTerms.set(terms));

    // Right-pane search (D-5), debounced, re-queries the selected group's dictionary.
    this.facilitySearch$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((search) => {
        const group = this.selected()?.group;
        if (group?.DictNum) {
          this.loadTerms$.next({ dictNum: group.DictNum, search });
        }
      });

    this.initializePageTracking();

    if (!this.theData) {
      this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      this.loadMapping();
    } else {
      // Restored from pill storage — no load needed, so ensure spinner is hidden and change detection runs
      this.spinner?.hide();
      this.cd?.detectChanges();
    }
  }

  /** Non-patient pill/lock/audit init — mirrors form-definition, skipping beforeOnInit's patient fetch. */
  protected initializePageTracking(): void {
    const componentKey = this.moduleFunction.GetPillKey(
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID
    );
    const routeArr = this.moduleFunction.GetRouteParams(
      this.moduleFunction.DefaultRoute,
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID
    );
    const pillParams = {
      Name: 'Comparative DB Dictionary',
      Description: '',
      Route: routeArr.join('/'),
      componentKey,
    };

    const fromStorage = this.getOrInitializePill(pillParams);
    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.isDirty = stored.isDirty;
        this.invalidTabAndFields = stored.invalidTabAndFields ?? this.invalidTabAndFields;
        this.assignDataFromStorage(stored);
      }
    }

    this.updateMyFooter({ componentKey });

    // CF-005: closing the pill "✕" runs the same close path as Cancel.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  private loadMapping(): void {
    this.cpms
      .getMapping()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (g) => {
          this.theData = g ?? ({ Groups: [] } as CPMSMapper);
          this.graph.set(this.theData);
          // Announce lock contention the way legacy does — the base's setInquiryMode surfaces the
          // payload's LockMessage via showRecordLockedOnLoadMessage (CF-024). LockID 0 + a message =
          // contention; a successful load returns a positive LockID and stays editable.
          // footerName is passed explicitly: this facility-wide singleton has no separate view/edit
          // function code (CMFunctionsTree.ComparativeDatabaseDictionary sets only IDEdit), so the
          // base's default footerName lookup (via getFavoriteListDataForItem(IDView)) would resolve
          // to null and throw on forced inquiry. Suffix mirrors the base's own fallback so the pill
          // still communicates read-only on lock contention.
          const lockedForRead = this.theData?.LockID === 0 && !this.route.snapshot.paramMap.get('ItemIndex');
          this.setInquiryMode(
            this.theData,
            this.moduleFunction?.IDView,
            this.moduleFunction?.IDEdit,
            this.theForm,
            lockedForRead ? this.formName + ' - Read-Only' : this.formName
          );
          this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
          this.theForm.markAsPristine();
          this.spinner?.hide();
          this.cd?.detectChanges();
        },
        error: () => {
          this.spinner?.hide();
          this.toastService.ErrorToast('Unable to load', 'The CPMS mapping could not be loaded.');
        },
      });
  }

  /** Selecting a group node clears the right pane to its empty state (matches legacy). */
  onGroupSelected(): void {
    this.selected.set(null);
    this.facilityTerms.set([]);
    this.facilityFilter.set('');
  }

  onToggleExpand(index: number): void {
    if (this.treeFilter().trim()) {
      // While filtering, toggles go into the override map on top of the auto-expand default —
      // writing into expandedGroups here would be discarded by effectiveExpanded (AB#1748437).
      const isCurrentlyExpanded = this.effectiveExpanded().has(index);
      this.filterExpandOverrides.update((overrides) => {
        const next = new Map(overrides);
        next.set(index, !isCurrentlyExpanded);
        return next;
      });
      return;
    }
    this.expandedGroups.update((set) => {
      const next = new Set(set);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  /** Term selection re-resolves the lookup dictionary EVERY time (legacy CPMSMapping.vb:475 — CF-015). */
  onTermSelected(event: { group: CPMSMapperGroup; term: CPMSMapperGroupStandardTerm }): void {
    this.selected.set(event);
    // A term switch is a new search context — reset the visible search text, not just the query
    // (previously only the query reset, leaving stale text next to a now-unfiltered list).
    this.facilityFilter.set('');
    if (event.group?.DictNum) {
      this.loadTerms$.next({ dictNum: event.group.DictNum, search: '' });
    } else {
      this.facilityTerms.set([]);
    }
  }

  /** Toggles the link ON THE LOADED GRAPH so edits to other terms survive by construction (legacy
   * accumulates in mobj across node switches). Rebuilding Groups from view state would lose every
   * untouched term's mappings plus DictName/DictNum/Term — see the round-trip contract. */
  toggleLink(row: DictTerm): void {
    if (this.isInquiryMode) {
      return; // CF-014, third mechanism: the row-click handler is not a form control.
    }
    const term = this.selected()?.term;
    if (!term) {
      return;
    }
    term.MappedTerms = term.MappedTerms ?? [];
    // Coerce to Number: MappedTerms OIDs (from getCPMSMapping) and the facility dictionary row's OID
    // (from getDictionary/parseDictionary) can disagree on type (string vs number) — a strict === here
    // silently misses the match on unlink and pushes a duplicate entry instead of removing it.
    const i = term.MappedTerms.findIndex((t) => Number(t.OID) === Number(row.OID));
    if (i >= 0) {
      term.MappedTerms.splice(i, 1);
    } else {
      // Legacy writes only Name + OID (CPMSMapping.vb:436-437); Code is display-only. We echo Code too,
      // which legacy leaves empty — harmless (the reverse-direction finding, deep-compare row 5).
      term.MappedTerms.push({ OID: row.OID, Name: row.Name, Code: row.Code });
    }
    this.theForm.markAsDirty();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
    this.mutationVersion.update((v) => v + 1);
  }

  onDictionarySearch(event: Event): void {
    this.treeFilter.set(this.symplValue(event));
    // A changed query is a new search context — any in-search collapse/expand toggles from the
    // previous query no longer apply.
    this.filterExpandOverrides.set(new Map<number, boolean>());
  }

  onFacilitySearch(event: Event): void {
    const value = this.symplValue(event);
    this.facilityFilter.set(value);
    this.facilitySearch$.next(value);
  }

  /** Footer save output: true = save & close, false = save, null = split-button option (unused here). */
  onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  public saveForm(saveAndClose: boolean = false): void {
    if (this.isInquiryMode || this.saveClicked) {
      return;
    }
    // D-12 (legacy-exact, user-confirmed): the advisory fires on EVERY save attempt, BEFORE the set
    // call, regardless of whether anything changed. Legacy: CPMSMapping.vb:397-398.
    const buttons: ModalResponseButton[] = [
      { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ];
    const sub = this.openMessage(
      'Midas',
      'Notify Midas+ Clinical Decision Support Services, if you made changes to your CPMS Mapping Terms.',
      MessageIcon.warning,
      buttons
    )?.subscribe(() => {
      sub?.unsubscribe();
      this.persistMapping(saveAndClose);
    });
  }

  private persistMapping(saveAndClose: boolean): void {
    this.saveClicked = true;
    this.cpms
      .setMapping(this.theData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.saveClicked = false;
          // D-15: inspect the setter's Integer (legacy discards it, CPMSMapping.vb:404). Documented
          // success is "1"; treat any positive value as success and 0/negative as a failure to
          // surface — never a false success (CF-027). See Open questions: exact failure code is
          // Cache-side and needs a live confirmation.
          if (result > 0) {
            this.theForm.markAsPristine();
            this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
            // Modify audit (D-16), success toast (4th arg null ⇒ CF-004), and on Save & close
            // cleanupPage(LockID) + navigate back (blockRedirection = !saveAndClose).
            this.afterSuccessfulSave(false, !saveAndClose, false, null);
          } else {
            this.toastService.ErrorToast('Unable to save', 'The CPMS mapping could not be saved. Please try again.');
          }
        },
        error: () => {
          this.saveClicked = false;
          this.toastService.ErrorToast('Unable to save', 'The CPMS mapping could not be saved. Please try again.');
        },
      });
  }

  protected getDataToStore(): CpmsMappingStorageEntity {
    const sel = this.selected();
    const groups = this.graph()?.Groups ?? [];
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      isDirty: this.theForm.dirty,
      accessLogID: this.AccessLogID,
      invalidTabAndFields: this.invalidTabAndFields,
      selectedGroupIndex: sel ? groups.indexOf(sel.group) : -1,
      selectedTermIndex: sel ? (sel.group.StandardTerms ?? []).indexOf(sel.term) : -1,
      expandedGroups: Array.from(this.expandedGroups()),
      treeFilter: this.treeFilter(),
      filterExpandOverrides: Array.from(this.filterExpandOverrides().entries()),
    };
  }

  protected assignDataFromStorage(stored: CpmsMappingStorageEntity): void {
    if (!stored?.theData) {
      return;
    }
    this.theData = stored.theData;
    this.graph.set(this.theData);
    this.expandedGroups.set(new Set(stored.expandedGroups ?? []));
    // Restore together, not just expandedGroups — a filter and its in-search toggles are one
    // unit (effectiveExpanded reads both), so restoring only one half strands the other against
    // a mismatched filter state (AB#1748437 follow-up: chevron/content divergence on pill restore).
    this.treeFilter.set(stored.treeFilter ?? '');
    this.filterExpandOverrides.set(new Map(stored.filterExpandOverrides ?? []));

    const groups = this.theData.Groups ?? [];
    const gi = stored.selectedGroupIndex ?? -1;
    const ti = stored.selectedTermIndex ?? -1;
    if (gi >= 0 && groups[gi]) {
      const group = groups[gi];
      const term = (group.StandardTerms ?? [])[ti];
      if (term) {
        this.selected.set({ group, term });
        if (group.DictNum) {
          this.loadTerms$.next({ dictNum: group.DictNum, search: '' });
        }
      }
    }

    // Re-derive read-only from the effective function code; the lock message (if any) was already
    // surfaced on the original load, so a restore must not re-prompt.
    if (this.functionCode === this.moduleFunction?.IDView) {
      this.isInquiryMode = true;
      this.theForm.disable();
    }
  }

  private symplValue(event: Event): string {
    return (event as CustomEvent<string>)?.detail ?? '';
  }

  /** Opens the Help documentation for CPMS Mapping. */
  loadHelpDocument(): void {
    if ((this.helpTopic?.length ?? 0) > 0) {
      this.helpService?.navigatetoHelpDoc(this.helpTopic);
    }
  }

  /** Override: Modern web flow with Cancel/Open as Read-Only options.
   * Shows: "The record is open in entry mode by <user> and cannot be edited."
   * @param formdata the loaded form data carrying LockID/LockMessage
   */
  protected override showRecordLockedOnLoadMessage(formdata: CPMSMapper): void {
    const lockMessage = `${formdata?.LockMessage} Function will be converted to Inquiry Mode.`;
    if (!lockMessage) {
      return;
    }

    const buttons: ModalResponseButton[] = [
      { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      {
        text: 'Open as Read-Only',
        value: 'oaro',
        buttonType: MessageButtonType.primary,
        action: MessageAction.save,
      },
    ];

    const lockedSubscription = this.openMessage(
      'Record is Locked',
      lockMessage,
      MessageIcon.warning,
      buttons
    )?.subscribe(() => {
      lockedSubscription?.unsubscribe();
      if (this.messageRef?.content?.value !== 'oaro') {
        // 'Cancel' navigates away from the locked record and closes the pill
        this.leavePage(this.theData, this.accessLog);
      }
    });
  }
}
