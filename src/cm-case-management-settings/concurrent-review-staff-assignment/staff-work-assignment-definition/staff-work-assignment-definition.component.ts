import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DictTerm, HCMAssignMethByRules, HCMAssignMethByRulesFacility, HCMAssignMethByRulesRule, HCMService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { tap } from 'rxjs/operators';
import { EMPTY, switchMap } from 'rxjs';
import { LockingService } from 'src/cm-services/core/locking.service';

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

  facilityTemplate = { Facility: [null] };

  private bsModalRef: BsModalRef<DictLookupComponent>;

  private assignmentRulesSidebarEnabled = false;

  /** LockID from the API response, required for save */
  private lockID: number = 0;

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService,
    private lockingService: LockingService,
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

  hasNewFacilities(): boolean {
    return this.facilitiesFormArray.controls.some(c => c.get('isNew')?.value === true);
  }

  get selectedFacility(): DictTerm | null {
    if (this.selectedFacilityIndex == null) return null;
    const item = this.facilitiesFormArray.controls[this.selectedFacilityIndex];
    return item ? (item.get('Facility').value as DictTerm) : null;
  }

  /** selectFacility sets the active facility and opens/updates the sidebar */
  selectFacility(index: number): void {
    const item = this.facilitiesFormArray.controls[index];
    if (!this.hasValue(item)) {
      console.log('hasValue returned false for index:', index);
      return;
    }
    console.log('Setting selectedFacilityIndex to:', index);
    this.selectedFacilityIndex = index;
    this.cdr.detectChanges();
    console.log('selectedFacilityIndex after cdr:', this.selectedFacilityIndex);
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

  private buildFacilityGroup(facility?: HCMAssignMethByRulesFacility, isNew = false): FormGroup {
    return this.fb.group({
      Facility: [facility?.Facility ?? null],
      Rules: this.fb.array((facility?.Rules ?? []).map((rule) => this.buildRuleGroup(rule))),
      isNew: [isNew],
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

  // eslint-disable-next-line  @typescript-eslint/no-unsafe-return
  private loadAssignMethByRules() {
    const previousIndex = this.selectedFacilityIndex;
    this.hcmApiService.hCMAssignMethByRulesGet().subscribe({
      next: (response: HCMAssignMethByRules) => {
        this.lockID = response?.LockID ?? 0;
        this.facilitiesFormArray.clear();
        (response?.Facilities ?? []).forEach((facility) => {
          this.facilitiesFormArray.push(this.buildFacilityGroup(facility));
        });

        const restoreIndex = previousIndex != null && previousIndex < this.facilitiesFormArray.length
          ? previousIndex
          : null;

        if (restoreIndex != null && this.hasValue(this.facilitiesFormArray.at(restoreIndex))) {
          this.selectedFacilityIndex = restoreIndex;
          this.openOrUpdateAssignmentRulesSidebar();
        }

        this.theForm.markAsPristine();
      },
      error: () => {
        this.toastService.ErrorToast('Failed to load Staff Work Assignment Definitions', 'Please try again.');
      },
    });
  }

  openAddFacilityLookup(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.Facility,
        lookuptitle: null,
        fieldLabelText: 'Facility',
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList: this.facilitiesFormArray.controls
          .map((c) => (c.get('Facility').value as DictTerm)?.OID)
          .filter((oid): oid is number => oid != null),
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      const selected: DictTerm[] = this.bsModalRef.content?.selectedData ?? [];
      selected.forEach((facility) => this.addFacility(facility));
      if (selected.length) {
        this.theForm.markAsDirty();
        if (this.selectedFacilityIndex == null) {
          this.selectedFacilityIndex = 0;
          this.openOrUpdateAssignmentRulesSidebar();
        }
      }
    });
  }

  private addFacility(facility: DictTerm): void {
    const alreadyAdded = this.facilitiesFormArray.controls.some(
      (c) => (c.get('Facility').value as DictTerm)?.OID === facility.OID
    );
    if (alreadyAdded) return;
    this.facilitiesFormArray.push(this.buildFacilityGroup({ Facility: facility, Rules: [] }, true));
  }

  removeFacility(index: number): void {
    if (this.selectedFacilityIndex === index) {
      this.selectedFacilityIndex = null;
      this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
    } else if (this.selectedFacilityIndex != null && index < this.selectedFacilityIndex) {
      this.selectedFacilityIndex -= 1;
    }
    this.facilitiesFormArray.removeAt(index);
    this.theForm.markAsDirty();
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
