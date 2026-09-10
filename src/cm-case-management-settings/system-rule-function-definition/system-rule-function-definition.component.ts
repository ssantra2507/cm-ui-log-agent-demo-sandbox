import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { catchError, forkJoin, map, Observable, of, switchMap, take } from 'rxjs';
import { SubSink } from 'subsink';
import {
  DictTerm,
  FunctionListFavorites,
  FunctionListItem,
  HCMService,
  MidasFunctions,
  SmarTrackWorklistFromRulesToFavorites,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Worklist rule codes backing the two rule columns of the grid. */
export type SystemRuleCode = 'URE' | 'URSE';

/** A single rule column rendered in the facility grid. */
interface SystemRuleColumn {
  code: SystemRuleCode;
  label: string;
}

/** Enablement state of one facility across every system rule. */
type FacilityRuleState = Record<SystemRuleCode, boolean>;

/**
 * Grid state handed to the page for session storage, and read back from it. Restoring the pending
 * edits lets an unsaved checkbox change survive a pill switch or browser refresh, the way the form on
 * every other settings screen already does.
 */
export interface SystemRuleFunctionDefinitionGridStorage {
  filterText?: string;
  currentPage?: number;
  pendingState?: Record<number, FacilityRuleState>;
}

/** A facility row of the grid. */
interface FacilityRow {
  OID: number;
  Name: string;
  Code: string;
}

/** Shape of a facility term returned by the Facility dictionary lookup. */
interface FacilityDictItem {
  OID?: number;
  DisplayValue?: string;
  Code?: string;
}

/**
 * A rule function as MIDAS reads it. The generated `FunctionListItem` renames the item's function to
 * `_Function` — a name that would not bind on the wire — so the key is spelled out here instead.
 */
type SysRuleFunctionItem = Omit<FunctionListItem, '_Function'> & { Function?: DictTerm };

/**
 * The rules read as MIDAS answers it. A read that hands a record out for editing locks it and returns
 * the lock, which the generated response model does not declare — so it is read off the payload.
 */
type SysRuleFunctionsResponse = SmarTrackWorklistFromRulesToFavorites & { LockID?: number; LockMessage?: string };

/** The entry function a rule enrols a facility in. */
interface RuleEntryFunction {
  /** MIDAS function number, as the legacy payload sends it. */
  oid: number;
  code: MidasFunctions;
  name: string;
}

/**
 * Function each rule puts on the facilities it is enabled for: checking Concurrent review enrols the
 * facility in Concurrent Review Entry, Support services in Support Services Entry. MIDAS reads the
 * function off the item, so an enabled facility with no function would be saved with nothing to open.
 */
const RULE_ENTRY_FUNCTIONS: Record<SystemRuleCode, RuleEntryFunction> = {
  URE: { oid: 116, code: MidasFunctions.URE, name: 'Concurrent Review Entry' },
  URSE: { oid: 464, code: MidasFunctions.URSE, name: 'Support Services Entry' },
};

/** Facility dictionary is loaded unpaged — high enough to cover every facility in a tenant. */
const FACILITY_MAX_TO_RETURN = 10000;

/** Rows shown per page of the facility grid. */
const PAGE_SIZE = 10;

@Component({
  selector: 'cm-system-rule-function-definition',
  templateUrl: './system-rule-function-definition.component.html',
  styleUrls: ['./system-rule-function-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SystemRuleFunctionDefinitionComponent implements OnInit, OnDestroy {
  readonly ruleColumns: SystemRuleColumn[] = [
    { code: 'URE', label: 'Concurrent review' },
    { code: 'URSE', label: 'Support services' },
  ];

  readonly pageSize = PAGE_SIZE;

  /**
   * A lock the read took, handed to the page so it can register it on the pill. The footer releases a
   * pill's lock when it is closed, which reaches this screen even when it is not the page on display.
   */
  readonly lockAcquired = output<number>();

  /** Every facility available to the tenant, sorted by name. */
  readonly facilities = signal<FacilityRow[]>([]);

  /** Enablement state as persisted on the server. A `true` here can never be turned off. */
  readonly savedState = signal<Record<number, FacilityRuleState>>({});

  /** Enablement state as edited in the grid, not yet persisted. */
  readonly pendingState = signal<Record<number, FacilityRuleState>>({});

  readonly filterText = signal('');

  readonly currentPage = signal(1);

  readonly filteredFacilities = computed(() => {
    const term = this.filterText().trim().toLowerCase();
    return term ? this.facilities().filter((facility) => facility.Name.toLowerCase().includes(term)) : this.facilities();
  });

  readonly totalCount = computed(() => this.filteredFacilities().length);

  readonly pagedFacilities = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredFacilities().slice(start, start + this.pageSize);
  });

  /** True while any checkbox differs from what the server holds. */
  readonly isDirty = computed(() => {
    const saved = this.savedState();
    const pending = this.pendingState();
    return this.facilities().some((facility) =>
      this.ruleColumns.some(
        (column) => (pending[facility.OID]?.[column.code] ?? false) !== (saved[facility.OID]?.[column.code] ?? false)
      )
    );
  });

  /**
   * Grid state read back from session storage, held until the facilities/rules load it restores onto
   * has actually come back - applying it any earlier would have nothing loaded yet to merge onto.
   */
  private restoreState: SystemRuleFunctionDefinitionGridStorage | null = null;

  private readonly subSink = new SubSink();

  /** Locks the reads took, at most one per rule. Given back when this screen or its pill goes away. */
  private lockIDs: number[] = [];

  /** Rule functions already configured per rule and facility, preserved untouched on save. */
  private readonly ruleItems = new Map<string, SysRuleFunctionItem[]>();

  private readonly hcmApiService = inject(HCMService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly lockingService = inject(LockingService);
  private readonly ngZone = inject(NgZone);

  ngOnInit(): void {
    this.loadFacilitiesAndRules();
  }

  ngOnDestroy(): void {
    // Navigating away or closing the pill destroys this screen, so this is the last chance to unlock.
    this.releaseLocks();
    this.subSink.unsubscribe();
  }

  /** A saved-enabled rule is locked — the grid renders a badge instead of a checkbox. */
  isEnabled(facilityOID: number, rule: SystemRuleCode): boolean {
    return this.savedState()[facilityOID]?.[rule] === true;
  }

  isChecked(facilityOID: number, rule: SystemRuleCode): boolean {
    return this.pendingState()[facilityOID]?.[rule] === true;
  }

  toggle(facilityOID: number, rule: SystemRuleCode): void {
    if (this.isEnabled(facilityOID, rule)) {
      return;
    }
    this.pendingState.update((state) => ({
      ...state,
      [facilityOID]: { ...state[facilityOID], [rule]: !state[facilityOID]?.[rule] },
    }));
  }

  onFilterChange(value: string): void {
    this.ngZone.run(() => {
      this.filterText.set(value ?? '');
      this.currentPage.set(1);
    });
  }

  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    this.ngZone.run(() => this.currentPage.set(detail.page ?? detail.current ?? 1));
  }

  /** Discards pending edits and returns the grid to its persisted state. */
  onCancel(): void {
    this.pendingState.set({ ...this.savedState() });
    this.filterText.set('');
    this.currentPage.set(1);
  }

  /** Grid state for the page to hand to session storage when the pill is left. */
  getDataToStore(): SystemRuleFunctionDefinitionGridStorage {
    return {
      filterText: this.filterText(),
      currentPage: this.currentPage(),
      pendingState: this.pendingState(),
    };
  }

  /**
   * Hands the grid back its filter, page, and any unsaved checkbox edits from before the pill was left.
   * The facilities/rules read is still in flight when the page restores this on a fresh pill, so the
   * state is only kept here until that read comes back - `loadFacilitiesAndRules` applies it once there
   * is a freshly loaded grid to merge it onto.
   */
  assignDataFromStorage(state: SystemRuleFunctionDefinitionGridStorage | undefined): void {
    if (!state) {
      return;
    }
    this.restoreState = state;
    if (this.facilities().length) {
      this.applyRestoreState();
    }
  }

  /**
   * Merges a restored edit onto the freshly loaded saved state rather than overwriting it outright, so
   * a rule enabled by someone else in the meantime still wins, and a facility no longer in the grid is
   * simply dropped.
   */
  private applyRestoreState(): void {
    const state = this.restoreState;
    this.restoreState = null;
    if (!state) {
      return;
    }
    if (state.filterText) {
      this.filterText.set(state.filterText);
    }
    if (state.currentPage) {
      this.currentPage.set(state.currentPage);
    }
    if (state.pendingState) {
      const saved = this.savedState();
      const merged = { ...saved };
      Object.keys(state.pendingState).forEach((key) => {
        const oid = Number(key);
        const savedRow = saved[oid];
        const restoredRow = state.pendingState[oid];
        if (!savedRow || !restoredRow) {
          return;
        }
        merged[oid] = {
          URE: savedRow.URE || restoredRow.URE,
          URSE: savedRow.URSE || restoredRow.URSE,
        };
      });
      this.pendingState.set(merged);
    }
  }

  /**
   * Confirms the irreversible enablement with the user, then persists both rules.
   * @returns `true` once the save succeeded (or there was nothing to save), `false` if the
   * user cancelled the confirmation or the save failed. Callers use this to decide whether
   * closing the pill is safe.
   */
  onSave(): Observable<boolean> {
    if (!this.isDirty()) {
      return of(true);
    }
    return this.confirmSave().pipe(switchMap((confirmed) => (confirmed ? this.persist() : of(false))));
  }

  private confirmSave(): Observable<boolean> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Confirm Save',
        message: 'Once saved, enabled settings cannot be disabled. Do you want to continue?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          { text: 'Continue', value: 'Continue', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService.show(MessageComponent, modalOptions);

    return this.modalService.onHidden.pipe(
      take(1),
      map(() => modalRef.content?.value === 'Continue')
    );
  }

  private persist(): Observable<boolean> {
    const pending = this.pendingState();
    const facilitiesByOID = new Map(this.facilities().map((facility) => [facility.OID, facility]));

    const payloads = this.ruleColumns.map((column) => {
      const ruleFavorites: FunctionListFavorites[] = [...facilitiesByOID.values()]
        .filter((facility) => pending[facility.OID]?.[column.code])
        .map((facility) => ({
          Items: this.itemsForSave(column.code, facility.OID),
          WorklistRule: column.code,
          Facility: { OID: facility.OID, Name: facility.Name, Code: facility.Code },
        }));
      return { rule: column.code, ruleFavorites };
    });

    return forkJoin(
      payloads.map((payload) => this.hcmApiService.sysRuleFunctionsSet(payload.rule, { RuleFavorites: payload.ruleFavorites }))
    ).pipe(
      map(() => {
        payloads.forEach((payload) =>
          payload.ruleFavorites.forEach((favorite) =>
            this.ruleItems.set(
              this.itemsKey(payload.rule, favorite.Facility.OID),
              (favorite.Items ?? []) as SysRuleFunctionItem[]
            )
          )
        );
        this.savedState.set({ ...pending });
        this.toastService.successToast();
        return true;
      }),
      catchError(() => {
        this.toastService.ErrorToast('Save failed', 'Unable to save the system rule definitions. Please try again.');
        return of(false);
      })
    );
  }

  private loadFacilitiesAndRules(): void {
    this.subSink.sink = forkJoin({
      facilities: this.dictionaryService.getDictionary(
        DictionaryEnum.Facilities,
        { MaxToReturn: FACILITY_MAX_TO_RETURN },
        false
      ),
      concurrentReview: this.hcmApiService.sysRuleFunctionsGet('URE', false),
      supportServices: this.hcmApiService.sysRuleFunctionsGet('URSE', false),
    }).subscribe({
      next: ({ facilities, concurrentReview, supportServices }) => {
        this.captureLocks([concurrentReview, supportServices]);

        const dictItems = ((facilities?.Results as { Dict?: FacilityDictItem[] })?.Dict ?? []).filter(
          (item) => item?.OID != null
        );

        const rows = new Map<number, FacilityRow>(
          dictItems.map((item) => [
            Number(item.OID),
            { OID: Number(item.OID), Name: item.DisplayValue ?? '', Code: item.Code ?? '' },
          ])
        );

        const state: Record<number, FacilityRuleState> = {};
        rows.forEach((row) => (state[row.OID] = { URE: false, URSE: false }));

        this.ruleItems.clear();
        this.applyRule('URE', concurrentReview?.RuleFavorites ?? [], rows, state);
        this.applyRule('URSE', supportServices?.RuleFavorites ?? [], rows, state);

        this.facilities.set([...rows.values()].sort((a, b) => a.Name.localeCompare(b.Name)));
        this.savedState.set(state);
        this.pendingState.set({ ...state });
        this.currentPage.set(1);
        if (this.restoreState) {
          this.applyRestoreState();
        }
      },
    });
  }

  /**
   * Keeps any lock the reads returned and reports the first, so the pill can release it from the footer.
   * A read that hands nothing out locks nothing, in which case there is simply nothing to give back.
   */
  private captureLocks(responses: SysRuleFunctionsResponse[]): void {
    this.releaseLocks();
    this.lockIDs = responses.map((response) => Number(response?.LockID) || 0).filter((lockID) => lockID > 0);

    const lockMessage = responses.find((response) => response?.LockMessage?.trim())?.LockMessage;
    if (lockMessage) {
      this.toastService.ErrorToast('Record is locked', lockMessage);
    }

    const [first] = this.lockIDs;
    if (first) {
      this.lockAcquired.emit(first);
    }
  }

  /** Gives back every lock the reads took. Safe to call twice — a released lock is forgotten. */
  private releaseLocks(): void {
    this.lockIDs.forEach((lockID) => this.lockingService.removeLock(lockID));
    this.lockIDs = [];
  }

  /**
   * Marks the facilities already enrolled in `rule` and caches their rule functions. A facility
   * enrolled in a rule but missing from the dictionary (typically deactivated) is added to the
   * grid so its locked state stays visible instead of silently dropping out of the payload.
   */
  private applyRule(
    rule: SystemRuleCode,
    ruleFavorites: FunctionListFavorites[],
    rows: Map<number, FacilityRow>,
    state: Record<number, FacilityRuleState>
  ): void {
    ruleFavorites.forEach((favorite) => {
      const facility: DictTerm = favorite?.Facility;
      if (!facility?.OID) {
        return;
      }
      const oid = Number(facility.OID);
      if (!rows.has(oid)) {
        rows.set(oid, { OID: oid, Name: facility.Name ?? '', Code: facility.Code ?? '' });
      }
      state[oid] = { ...(state[oid] ?? { URE: false, URSE: false }), [rule]: true } as FacilityRuleState;
      // Kept as the read returned them — including the `Function` the generated model does not name —
      // so a facility already enrolled round-trips its own configuration on the next save.
      this.ruleItems.set(this.itemsKey(rule, oid), (favorite.Items ?? []) as SysRuleFunctionItem[]);
    });
  }

  /**
   * Functions posted for a facility on a rule: the ones already configured, with the rule's entry
   * function added when it is not among them — which is the case for a facility being enabled now.
   * An already-enrolled facility keeps what it holds, so saving does not rewrite another rule's setup.
   */
  private itemsForSave(rule: SystemRuleCode, facilityOID: number): SysRuleFunctionItem[] {
    const items = this.ruleItems.get(this.itemsKey(rule, facilityOID)) ?? [];
    const entry = RULE_ENTRY_FUNCTIONS[rule];
    const configured = items.some(
      (item) => Number(item?.Function?.OID) === entry.oid || Number(item?.FunctionOID) === entry.oid
    );
    return configured ? items : [...items, this.buildEntryItem(entry)];
  }

  /** The rule's entry function in the shape MIDAS expects, field for field with the legacy payload. */
  private buildEntryItem(entry: RuleEntryFunction): SysRuleFunctionItem {
    return {
      ButtonText: entry.name,
      FunctionCode: entry.code,
      FunctionMenuText: entry.name,
      FunctionOID: entry.oid,
      // No focus study is involved, and no subreport — both are sent empty rather than left out.
      Focus: { OID: 0, Name: '', Code: '' },
      Function: { OID: entry.oid, Name: entry.name, Code: '' },
      SubreportOID: 0,
    };
  }

  private itemsKey(rule: SystemRuleCode, facilityOID: number): string {
    return `${rule}|${facilityOID}`;
  }
}
