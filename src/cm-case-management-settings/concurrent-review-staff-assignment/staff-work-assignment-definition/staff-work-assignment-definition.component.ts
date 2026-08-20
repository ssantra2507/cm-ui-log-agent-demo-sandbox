import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, NgZone, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DictTerm, HCMAssignMethByRules, HCMAssignMethByRulesFacility, HCMAssignMethByRulesRule, HCMService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { tap } from 'rxjs/operators';
import { catchError, EMPTY, forkJoin, map, of, switchMap } from 'rxjs';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { LockingService } from 'src/cm-services/core/locking.service';

/** Column the facility grid is sorted by. */
type FacilitySortColumn = 'facility' | 'rules';

/** A row of the facility grid. `index` points back into the `Facilities` form array. */
interface FacilityGridRow {
  index: number;
  oid: number;
  name: string;
  ruleCount: number;
}

/** Shape of a facility term returned by the Facility dictionary lookup. */
interface FacilityDictItem {
  OID?: number;
  Name?: string;
  DisplayValue?: string;
  Code?: string;
}

/** Facility dictionary is read unpaged — high enough to cover every facility in a tenant. */
const FACILITY_MAX_TO_RETURN = 10000;

/** Rows shown per page of the facility grid. */
const PAGE_SIZE = 10;

@Component({
  selector: 'cm-staff-work-assignment-definition',
  templateUrl: './staff-work-assignment-definition.component.html',
  styleUrls: ['./staff-work-assignment-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorkAssignmentDefinitionComponent extends MidasTabComponent<HCMAssignMethByRules> implements OnInit, OnDestroy {
  theForm: FormGroup;

  @Output() saveComplete = new EventEmitter<boolean>();

  selectedFacilityIndex: number | null = null;

  readonly pageSize = PAGE_SIZE;

  filterText = '';

  sortColumn: FacilitySortColumn = 'facility';

  sortAscending = true;

  currentPage = 1;

  private assignmentRulesSidebarEnabled = false;

  /** LockID from the API response, required for save */
  private lockID: number = 0;

  /** Every facility in the tenant, read once and reused across reloads. */
  private facilityTerms: FacilityDictItem[] = [];

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService,
    private lockingService: LockingService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    modalService: BsModalService
  ) {
    super(modalService);
  }

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Facilities: this.fb.array([]),
    });
    this.loadAssignMethByRules();
    this.registerForAssignmentRulesSidebar();
  }

  override ngOnDestroy(): void {
    this.lockingService.removeLock(this.lockID);
    this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
    super.ngOnDestroy();
  }

  get facilitiesFormArray(): FormArray {
    return this.theForm.get('Facilities') as FormArray;
  }

  getFacilitiesControls(): AbstractControl[] {
    return this.facilitiesFormArray.controls;
  }

  /** Every facility as a grid row, in form-array order. */
  get facilityRows(): FacilityGridRow[] {
    return this.facilitiesFormArray.controls.map((control, index) => {
      const facility = control.get('Facility')?.value as DictTerm;
      return {
        index,
        oid: Number(facility?.OID) || 0,
        name: facility?.Name ?? '',
        ruleCount: (control.get('Rules') as FormArray)?.length ?? 0,
      };
    });
  }

  /** Grid rows after the name filter and the active column sort. */
  get filteredFacilityRows(): FacilityGridRow[] {
    const term = this.filterText.trim().toLowerCase();
    const rows = term ? this.facilityRows.filter((row) => row.name.toLowerCase().includes(term)) : this.facilityRows;
    const direction = this.sortAscending ? 1 : -1;
    return [...rows].sort((a, b) => {
      // Facilities with the same rule count stay alphabetical, so the rules sort is stable.
      const comparison =
        this.sortColumn === 'rules' ? a.ruleCount - b.ruleCount || a.name.localeCompare(b.name) : a.name.localeCompare(b.name);
      return comparison * direction;
    });
  }

  get totalCount(): number {
    return this.filteredFacilityRows.length;
  }

  get pagedFacilityRows(): FacilityGridRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredFacilityRows.slice(start, start + this.pageSize);
  }

  /** Sort affordance for a column header: direction when active, the both-ways arrow when not. */
  sortIcon(column: FacilitySortColumn): string {
    if (this.sortColumn !== column) {
      return 'si-arrow-up-down';
    }
    return this.sortAscending ? 'si-arrow-up' : 'si-arrow-down';
  }

  /** Sort state for the header's `aria-sort`. */
  sortDirection(column: FacilitySortColumn): string {
    if (this.sortColumn !== column) {
      return 'none';
    }
    return this.sortAscending ? 'ascending' : 'descending';
  }

  toggleSort(column: FacilitySortColumn): void {
    if (this.sortColumn === column) {
      this.sortAscending = !this.sortAscending;
    } else {
      this.sortColumn = column;
      this.sortAscending = true;
    }
    this.currentPage = 1;
  }

  onFilterChange(value: string): void {
    this.ngZone.run(() => {
      this.filterText = value ?? '';
      this.currentPage = 1;
      this.cdr.markForCheck();
    });
  }

  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    this.ngZone.run(() => {
      this.currentPage = detail.page ?? detail.current ?? 1;
      this.cdr.markForCheck();
    });
  }

  get selectedFacility(): DictTerm | null {
    if (this.selectedFacilityIndex == null) return null;
    const item = this.facilitiesFormArray.controls[this.selectedFacilityIndex];
    return item ? (item.get('Facility').value as DictTerm) : null;
  }

  /** selectFacility sets the active facility and opens/updates the rules sidebar */
  selectFacility(index: number): void {
    const item = this.facilitiesFormArray.controls[index];
    if (!item) {
      return;
    }
    this.selectedFacilityIndex = index;
    this.cdr.detectChanges();
    this.openOrUpdateAssignmentRulesSidebar();
  }

  private openOrUpdateAssignmentRulesSidebar(): void {
    const facility = this.selectedFacility;
    if (!facility) return;

    const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;

    // Separate active and inactive rules
    const activeRules: Array<{control: AbstractControl; rule: HCMAssignMethByRulesRule; index: number}> = [];
    const inactiveRules: Array<{control: AbstractControl; rule: HCMAssignMethByRulesRule; index: number}> = [];

    rulesArray.controls.forEach((r, index) => {
      const rule: HCMAssignMethByRulesRule = {
        AssignOID: r.get('AssignOID').value,
        Rule: r.get('Rule').value,
        Priority: r.get('Priority').value,
        Active: r.get('Active').value,
      };
      if (rule.Active) {
        activeRules.push({ control: r, rule, index });
      } else {
        inactiveRules.push({ control: r, rule, index });
      }
    });

    // Active rules: keep their existing priority (from card display order)
    // Inactive rules: assign 999, 1000, 1001... and update form controls
    let inactivePriority = 999;
    inactiveRules.forEach(({ control, rule }) => {
      rule.Priority = inactivePriority.toString();
      control.get('Priority').setValue(inactivePriority.toString(), { emitEvent: false });
      inactivePriority++;
    });

    // Combine rules in display order (active first, then inactive)
    const rules: HCMAssignMethByRulesRule[] = [
      ...activeRules.map(r => r.rule),
      ...inactiveRules.map(r => r.rule)
    ];

    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    if (!this.assignmentRulesSidebarEnabled) {
      this.sidebarCommentsService.setAssignmentRulesSidebarStatus(true);
    }
    this.sidebarCommentsService.setAssignmentRulesDetails({
      facilityName: facility.Name,
      rules,
    });
  }

  private registerForAssignmentRulesSidebar(): void {
    this.subSink.sink = this.sidebarCommentsService
      .getAssignmentRulesSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.assignmentRulesSidebarEnabled = status;
        }),
        switchMap((status: boolean) =>
          status ? this.sidebarCommentsService.getAssignmentRulesDetails() : EMPTY
        ),
        tap(() => {})
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleAdd$.subscribe(() => {
      if (this.selectedFacilityIndex == null) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.push(this.buildRuleGroup());
      this.theForm.markAsDirty();
      this.openOrUpdateAssignmentRulesSidebar();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleAddFromLookup$.subscribe((terms) => {
      if (this.selectedFacilityIndex == null) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      const existingOIDs = new Set(
        rulesArray.controls.map(c => (c.get('Rule')?.value as DictTerm)?.OID).filter(Boolean)
      );
      terms
        .filter(t => !existingOIDs.has(t.OID))
        .forEach(term => {
          rulesArray.push(this.buildRuleGroup({ AssignOID: 0, Rule: term, Priority: '', Active: true }));
        });
      this.theForm.markAsDirty();
      this.openOrUpdateAssignmentRulesSidebar();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleDelete$.subscribe((index: number) => {
      if (this.selectedFacilityIndex == null) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.removeAt(index);
      this.theForm.markAsDirty();
      this.openOrUpdateAssignmentRulesSidebar();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleDeleteSilent$.subscribe((index: number) => {
      if (this.selectedFacilityIndex == null) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.removeAt(index);
      this.theForm.markAsDirty();
    });

    this.subSink.sink = this.sidebarCommentsService.assignmentRuleUpdate$.subscribe(({ index, rule }) => {
      if (this.selectedFacilityIndex == null) return;
      const rulesArray = this.facilitiesFormArray.at(this.selectedFacilityIndex).get('Rules') as FormArray;
      rulesArray.at(index).patchValue(rule, { emitEvent: false });
      this.theForm.markAsDirty();
    });
  }

  private buildFacilityGroup(facility?: HCMAssignMethByRulesFacility): FormGroup {
    return this.fb.group({
      Facility: [facility?.Facility ?? null],
      Rules: this.fb.array((facility?.Rules ?? []).map((rule) => this.buildRuleGroup(rule))),
    });
  }

  private ruleRowValidator(group: AbstractControl): ValidationErrors | null {
    const assignOID = group.get('AssignOID')?.value ?? 0;
    if (assignOID !== 0) {
      return null;
    }
    const rule = group.get('Rule')?.value;
    const hasRule = rule != null && Number(rule.OID) !== 0;
    if (!hasRule) {
      return { ruleRowIncomplete: true };
    }
    return null;
  }

  private buildRuleGroup(rule?: HCMAssignMethByRulesRule): FormGroup {
    return this.fb.group({
      AssignOID: [rule?.AssignOID ?? 0],
      Rule: [rule?.Rule ?? null],
      Priority: [rule?.Priority || ''],
      Active: [rule?.Active ?? false],
    }, { validators: this.ruleRowValidator });
  }

  /** Reads the facility dictionary once, then keeps serving the cached terms on reload. */
  private getFacilityTerms() {
    if (this.facilityTerms.length) {
      return of(this.facilityTerms);
    }
    return this.dictionaryService
      .getDictionary(DictionaryEnum.Facilities, { MaxToReturn: FACILITY_MAX_TO_RETURN }, false)
      .pipe(
        map((results) => {
          this.facilityTerms = ((results?.Results as { Dict?: FacilityDictItem[] })?.Dict ?? []).filter(
            (item) => Number(item?.OID) > 0
          );
          return this.facilityTerms;
        }),
        catchError(() => {
          this.toastService.ErrorToast('Failed to load facilities', 'Please try again.');
          return of([] as FacilityDictItem[]);
        })
      );
  }

  /**
   * Builds one grid row per facility in the tenant, merging in whatever rules the server holds for
   * it. Facilities with no rules are listed too, so any of them can be set up from the grid.
   */
  private loadAssignMethByRules(): void {
    const previousOID = Number(this.selectedFacility?.OID) || 0;

    this.subSink.sink = forkJoin({
      facilities: this.getFacilityTerms(),
      assignments: this.hcmApiService.hCMAssignMethByRulesGet(),
    }).subscribe({
      next: ({ facilities, assignments }) => {
        this.lockID = assignments?.LockID ?? 0;

        const savedByOID = new Map<number, HCMAssignMethByRulesFacility>();
        (assignments?.Facilities ?? []).forEach((facility) => {
          const oid = Number(facility?.Facility?.OID);
          if (oid > 0) {
            savedByOID.set(oid, facility);
          }
        });

        this.facilitiesFormArray.clear();
        facilities.forEach((term) => {
          const oid = Number(term.OID);
          const saved = savedByOID.get(oid);
          savedByOID.delete(oid);
          this.facilitiesFormArray.push(
            this.buildFacilityGroup({
              Facility: saved?.Facility ?? { OID: oid, Name: term.Name ?? term.DisplayValue ?? '', Code: term.Code ?? '' },
              Rules: saved?.Rules ?? [],
            })
          );
        });
        // A facility holding rules but missing from the dictionary (typically deactivated) still gets
        // a row, so its rules stay visible instead of silently dropping out of the payload.
        savedByOID.forEach((saved) => this.facilitiesFormArray.push(this.buildFacilityGroup(saved)));

        const restoreIndex = previousOID
          ? this.facilitiesFormArray.controls.findIndex(
              (control) => Number((control.get('Facility').value as DictTerm)?.OID) === previousOID
            )
          : -1;
        this.selectedFacilityIndex = restoreIndex >= 0 ? restoreIndex : null;
        if (this.selectedFacilityIndex != null) {
          this.openOrUpdateAssignmentRulesSidebar();
        }

        this.clampPage();
        this.theForm.markAsPristine();
        this.cdr.markForCheck();
      },
      error: () => {
        this.toastService.ErrorToast('Failed to load Staff Work Assignment Definitions', 'Please try again.');
      },
    });
  }

  /** Keeps the paginator on a page that still has rows after a filter or reload. */
  private clampPage(): void {
    const maxPage = Math.max(1, Math.ceil(this.totalCount / this.pageSize));
    if (this.currentPage > maxPage) {
      this.currentPage = maxPage;
    }
  }

  get saveDisabled(): boolean {
    return this.theForm.invalid || this.theForm.pristine;
  }

  save(saveAndClose: boolean = false): void {
    if (this.theForm.invalid) {
      this.theForm.markAllAsTouched();
      return;
    }

    const request: HCMAssignMethByRules = {
      LockID: this.lockID,
      Facilities: this.facilitiesFormArray.controls
        .filter((facility) => Number((facility.get('Facility').value as DictTerm)?.OID) > 0)
        // A facility only exists in this collection because it has rules, and the whole collection is
        // replaced on save — so clearing a facility's rules means leaving it out of the payload.
        .filter((facility) => (facility.get('Rules') as FormArray).length > 0)
        .map((facility) => {
          const fac: DictTerm = facility.get('Facility').value;
          return {
            Facility: { OID: Number(fac?.OID), Name: fac?.Name, Code: fac?.Code },
            Rules: (facility.get('Rules') as FormArray).controls
              // eslint-disable-next-line @typescript-eslint/no-unsafe-return
              .map((rule) => (rule as FormGroup).getRawValue())
              .filter((raw) => Number(raw.AssignOID) !== 0 || Number(raw.Rule?.OID) > 0 || (raw.Priority !== '' && raw.Priority != null) || raw.Active)
              .map((raw) => {
                const r: DictTerm = raw.Rule;
                const priority = raw.Priority;
                return {
                  AssignOID: Number(raw.AssignOID) || 0,
                  Rule: { OID: Number(r?.OID), Name: r?.Name, Code: r?.Code },
                  Priority: priority !== '' && priority != null ? String(priority) : '0',
                  Active: raw.Active,
                };
              }),
          };
        }),
    };

    this.hcmApiService.hCMAssignMethByRulesSet(request).subscribe({
      next: () => {
        this.toastService.successToast();
        if (!saveAndClose) {
          this.loadAssignMethByRules();
        }
        this.saveComplete.emit(saveAndClose);
      },
      error: (err) => this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred'),
    });
  }

  public triggerSave(saveAndClose: boolean = false): void {
    this.sidebarCommentsService.requestAssignmentRuleFlush();
    setTimeout(() => this.save(saveAndClose));
  }
}
