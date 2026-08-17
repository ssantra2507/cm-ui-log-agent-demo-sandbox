import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { catchError, forkJoin, map, Observable, of, switchMap, take } from 'rxjs';
import { SubSink } from 'subsink';
import { DictTerm, FunctionListFavorites, FunctionListItem, HCMService } from 'projects/cm-midas-api';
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

  private readonly subSink = new SubSink();

  /** Rule functions already configured per rule and facility, preserved untouched on save. */
  private readonly ruleItems = new Map<string, FunctionListItem[]>();

  private readonly hcmApiService = inject(HCMService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly ngZone = inject(NgZone);

  ngOnInit(): void {
    this.loadFacilitiesAndRules();
  }

  ngOnDestroy(): void {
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
          Items: this.ruleItems.get(this.itemsKey(column.code, facility.OID)) ?? [],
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
            this.ruleItems.set(this.itemsKey(payload.rule, favorite.Facility.OID), favorite.Items ?? [])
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
      },
    });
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
      this.ruleItems.set(this.itemsKey(rule, oid), favorite.Items ?? []);
    });
  }

  private itemsKey(rule: SystemRuleCode, facilityOID: number): string {
    return `${rule}|${facilityOID}`;
  }
}
