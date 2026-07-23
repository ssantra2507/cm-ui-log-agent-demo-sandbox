import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DictTerm, HCMAssignWorkByRules, HCMService } from 'projects/cm-midas-api';
import { hasValue } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-staff-work-assignment',
  templateUrl: './staff-work-assignment.component.html',
  styleUrls: ['./staff-work-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorkAssignmentComponent extends MidasTabComponent<any> implements OnInit {
  theForm: FormGroup;

  /** allow imported function to run from HTML Template */
  hasValue = hasValue;

  selectedFacilityIndex: number | null = null;
  expandedFacilities: Set<number> = new Set();

  facilityTemplate = { Facility: [null] };
  ruleTemplate = { Rule: [null], Active: [false], Priority: [''], Assignment: [''] };

  /** displayFields for the Rule dictionary, matches the legacy payload's <DisplayFields>HCMAssignWorkByRulesRuleDef</DisplayFields> */
  ruleDisplayFields = ['HCMAssignWorkByRulesRuleDef'];

  /** true while the initial API load is populating the grid */
  private loadingData = false;

  constructor(
    private fb: FormBuilder,
    modalService: BsModalService,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService
  ) {
    super(modalService);
  }

  ngOnInit(): void {
    this.theForm = this.fb.group({
      EmployeeName: [null],
      EmployeeNo: [null],
      JobTitle: [null],
      Department: [null],
      Facilities: this.fb.array([this.buildFacilityGroup()]),
    });

    this.facilitiesFormArray.disable({ emitEvent: false });

    // Auto-select first facility if there's data
    if (this.facilitiesFormArray.length > 0 && this.hasValue(this.facilitiesFormArray.at(0))) {
      this.selectFacility(0);
    }
  }

  get facilitiesFormArray(): FormArray {
    return this.theForm.get('Facilities') as FormArray;
  }

  getFacilitiesControls(): AbstractControl[] {
    return this.facilitiesFormArray.controls;
  }

  /** rulesFormArray returns the Rules FormArray for the currently selected facility row */
  get rulesFormArray(): FormArray | null {
    if (this.selectedFacilityIndex == null) {
      return null;
    }
    const facility = this.facilitiesFormArray.at(this.selectedFacilityIndex);
    return facility ? (facility.get('Rules') as FormArray) : null;
  }

  getRulesControls(): AbstractControl[] {
    return this.rulesFormArray ? this.rulesFormArray.controls : [];
  }

  get selectedFacility(): DictTerm | null {
    if (this.selectedFacilityIndex == null) {
      return null;
    }
    const item = this.facilitiesFormArray.controls[this.selectedFacilityIndex];
    return item ? (item.get('Facility').value as DictTerm) : null;
  }

  get employeeSelected(): boolean {
    return !!this.theForm.get('EmployeeName')?.value?.OID;
  }

  get facilitySelected(): boolean {
    return !!this.selectedFacility?.OID;
  }

  get rulesGridDisabled(): boolean {
    return !this.selectedFacility;
  }

  /** selectFacility makes the given row's facility the active one and toggles expansion */
  selectFacility(index: number): void {
    const item = this.facilitiesFormArray.controls[index];
    if (!this.hasValue(item)) {
      return;
    }

    // Toggle expansion
    if (this.expandedFacilities.has(index)) {
      this.expandedFacilities.delete(index);
    } else {
      this.expandedFacilities.add(index);
    }

    this.selectedFacilityIndex = index;
  }

  isExpanded(index: number): boolean {
    return this.expandedFacilities.has(index);
  }

  /** onEmployeeChanged handles employee selection and calls API to load rules */
  onEmployeeChanged(employee: DictTerm): void {
    if (employee?.OID) {
      this.theForm.patchValue({
        EmployeeNo: employee.Code || '',
        JobTitle: (employee as any).JobTitle || (employee as any).Title || '',
        Department: (employee as any).Department || (employee as any).DepartmentName || ''
      });

      this.hcmApiService.hCMAssignWorkByRulesGetRules(employee.OID).subscribe({
        next: (response: HCMAssignWorkByRules) => {
          this.loadEmployeeRules(response, employee);
          this.facilitiesFormArray.enable({ emitEvent: false });
          this.theForm.markAsDirty();
        },
        error: () => {
          this.toastService.ErrorToast('Failed to load staff work rules', 'Please try again.');
          this.facilitiesFormArray.clear();
          this.facilitiesFormArray.push(this.buildFacilityGroup());
          this.facilitiesFormArray.enable({ emitEvent: false });
          this.selectedFacilityIndex = null;
          this.expandedFacilities.clear();
        }
      });
    } else {
      this.theForm.patchValue({
        EmployeeNo: null,
        JobTitle: null,
        Department: null
      });

      this.facilitiesFormArray.clear();
      this.facilitiesFormArray.push(this.buildFacilityGroup());
      this.facilitiesFormArray.disable({ emitEvent: false });
      this.selectedFacilityIndex = null;
      this.expandedFacilities.clear();
    }
  }

  private loadEmployeeRules(response: HCMAssignWorkByRules, employee: DictTerm): void {
    this.loadingData = true;
    this.facilitiesFormArray.clear();

    // Update employee details from API response if available
    this.theForm.patchValue({
      EmployeeNo: response?.EmployeeCode || employee.Code || '',
      JobTitle: (response?.JobTitle as any)?.Name || (employee as any).JobTitle || (employee as any).Title || '',
      Department: (response?.Department as any)?.Name || (employee as any).Department || (employee as any).DepartmentName || ''
    });

    if (response?.Facilities && response.Facilities.length > 0) {
      response.Facilities.forEach((facility: any) => {
        const facilityGroup = this.fb.group({
          Facility: [facility.Facility ? { ...facility.Facility } : null],
          Rules: this.fb.array(
            (facility.Rules && facility.Rules.length > 0)
              ? facility.Rules.map((rule: any) => this.fb.group({
                  Rule: [rule.Rule ? { ...rule.Rule } : null],
                  Active: [rule.Active ?? false],
                  Priority: [rule.Priority ?? ''],
                  Assignment: [rule.Assignment ?? ''],
                  AssignOID: [rule.AssignOID ?? 0],
                  AssignmentExists: [rule.AssignmentExists ?? false],
                }))
              : [this.buildRuleGroup()]
          ),
        });

        // Ensure the group and all its controls are enabled (in case a prior state left them disabled)
        facilityGroup.enable({ emitEvent: false });

        this.fillLastRule(facilityGroup.get('Rules') as FormArray);
        this.facilitiesFormArray.push(facilityGroup);
      });
    }

    // Always add an empty row at the end for adding new facilities
    this.fillLastFacility();

    // Auto-select first facility if there's any data
    if (this.facilitiesFormArray.length > 0 && this.hasValue(this.facilitiesFormArray.at(0))) {
      this.selectFacility(0);
    }

    setTimeout(() => {
      this.loadingData = false;
    });
    this.theForm.markAsPristine();
  }

  /** onFacilityRowChanged reacts to a facility being picked/cleared directly in the grid row */
  onFacilityRowChanged(index: number): void {
    if (this.loadingData) {
      return;
    }
    this.selectFacility(index);
    this.fillLastFacility();
    this.theForm.markAsDirty();
  }

  /** onRuleRowChanged reacts to a rule being changed */
  onRuleRowChanged(index: number): void {
    if (this.loadingData) {
      return;
    }
    this.fillLastRule(this.rulesFormArray);
    this.theForm.markAsDirty();
  }

  private buildFacilityGroup(facilityData?: any): FormGroup {
    return this.fb.group({
      Facility: [facilityData?.Facility ?? null],
      Rules: this.fb.array(
        facilityData?.Rules?.length > 0
          ? facilityData.Rules.map((rule: any) => this.buildRuleGroup(rule))
          : [this.buildRuleGroup()]
      ),
    });
  }

  private buildRuleGroup(ruleData?: any): FormGroup {
    return this.fb.group({
      Rule: [ruleData?.Rule ? { ...ruleData.Rule } : null],
      Active: [ruleData?.Active ?? false],
      Priority: [ruleData?.Priority ?? ''],
      Assignment: [ruleData?.Assignment ?? ''],
    });
  }

  private fillLastFacility(): void {
    if (
      this.facilitiesFormArray.length < 1 ||
      this.hasValue(this.facilitiesFormArray.at(this.facilitiesFormArray.length - 1))
    ) {
      this.facilitiesFormArray.push(this.buildFacilityGroup());
    }
  }

  private fillLastRule(fa: FormArray): void {
    if (!fa) {
      return;
    }
    if (fa.length < 1 || this.hasValue(fa.at(fa.length - 1))) {
      fa.push(this.buildRuleGroup());
    }
  }

  /** Facility grid methods using parent TabComponent functionality */
  insertFacilityItem(index: number, item: AbstractControl): void {
    const fa = item.parent as FormArray;
    fa.insert(index + 1, this.buildFacilityGroup());
    this.theForm.markAsDirty();
  }

  cutFacilityItem(index: number, item: AbstractControl): void {
    this.cutItem(index, item, 'facility', this.facilityTemplate, 'facility');
    this.updateFacilitySelection(index, 'cut');
    this.theForm.markAsDirty();
  }

  copyFacilityItem(index: number, item: AbstractControl): void {
    this.copyItem(index, item, 'facility');
  }

  pasteFacilityItem(index: number, item: AbstractControl): void {
    this.pasteItem(index, item, 'facility', this.facilityTemplate, 'facility');
    this.theForm.markAsDirty();
  }

  removeFacilityItem(index: number, item: AbstractControl): void {
    const removed = this.removeItem(index, item, this.facilityTemplate, 'facility');
    if (removed !== false) {
      this.updateFacilitySelection(index, 'remove');
    }
    this.theForm.markAsDirty();
  }

  private updateFacilitySelection(index: number, action: 'cut' | 'remove'): void {
    if (this.selectedFacilityIndex === index) {
      this.selectedFacilityIndex = null;
      this.expandedFacilities.delete(index);
    } else if (this.selectedFacilityIndex != null && index < this.selectedFacilityIndex) {
      this.selectedFacilityIndex -= 1;
      // Update expanded facilities indices
      const newExpanded = new Set<number>();
      this.expandedFacilities.forEach((exp) => {
        if (exp > index) {
          newExpanded.add(exp - 1);
        } else if (exp !== index) {
          newExpanded.add(exp);
        }
      });
      this.expandedFacilities = newExpanded;
    }
  }

  /** Rule grid methods using parent TabComponent functionality */
  insertRuleItem(index: number, item: AbstractControl): void {
    const fa = item.parent as FormArray;
    fa.insert(index + 1, this.buildRuleGroup());
    this.theForm.markAsDirty();
  }

  cutRuleItem(index: number, item: AbstractControl): void {
    this.cutItem(index, item, 'rule', this.ruleTemplate, 'rule');
    this.theForm.markAsDirty();
  }

  copyRuleItem(index: number, item: AbstractControl): void {
    this.copyItem(index, item, 'rule');
  }

  pasteRuleItem(index: number, item: AbstractControl): void {
    this.pasteItem(index, item, 'rule', this.ruleTemplate, 'rule');
    this.theForm.markAsDirty();
  }

  removeRuleItem(index: number, item: AbstractControl): void {
    this.removeItem(index, item, this.ruleTemplate, 'rule');
    this.theForm.markAsDirty();
  }

  get saveDisabled(): boolean {
    return this.theForm.invalid || this.theForm.pristine;
  }
}