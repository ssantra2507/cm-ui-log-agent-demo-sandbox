import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTerm, FacilityCriteriaAssignment, HCMService } from 'projects/cm-midas-api';
import { hasValue, Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-review-criteria-assignment',
  templateUrl: './review-criteria-assignment.component.html',
  styleUrls: ['./review-criteria-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class ReviewCriteriaAssignmentComponent implements OnInit {
  theForm: FormGroup;

  /** allow imported function to run from HTML Template */
  hasValue = hasValue;

  /** clipboard for cut/copy/paste row actions on the Selected Facilities table */
  private clipboard: AbstractControl;

  /** per-facility criteria state, keyed by Facility OID, loaded lazily on selection */
  private facilityCriteria: Record<number, FormGroup> = {};

  facilityTemplate = { Facility: [null] };

  selectedFacilityIndex: number | null = null;

  private emptyCriteriaGroup: FormGroup;

  private messageRef: BsModalRef<MessageComponent>;

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private modalService: BsModalService
  ) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      FacilitySearch: [null],
      Facilities: this.fb.array([this.fb.group({ ...this.facilityTemplate })]),
    });
    this.emptyCriteriaGroup = this.buildCriteriaGroup();
  }

  get facilitiesFormArray(): FormArray {
    return this.theForm.get('Facilities') as FormArray;
  }

  getFacilitiesControls(): AbstractControl[] {
    return this.facilitiesFormArray.controls;
  }

  /** onFacilitySelected replaces the single Selected Facilities row with the picked facility (or selects it, if already present) */
  onFacilitySelected(item: DictTerm): void {
    if (!item?.OID) {
      return;
    }

    const existingFacility = this.facilitiesFormArray.at(0)?.get('Facility').value as DictTerm;
    if (existingFacility?.OID === item.OID) {
      this.selectFacility(0);
      this.theForm.get('FacilitySearch').reset(null, { emitEvent: false });
      return;
    }

    this.facilitiesFormArray.setControl(0, this.fb.group({ Facility: [item] }));
    this.selectFacility(0);
    this.theForm.get('FacilitySearch').reset(null, { emitEvent: false });
    this.theForm.markAsDirty();
  }

  /** selectFacility makes the given row's facility the active one for the Review Criteria Assignment grid below */
  selectFacility(index: number): void {
    const item = this.facilitiesFormArray.controls[index];
    if (!hasValue(item)) {
      return;
    }
    this.selectedFacilityIndex = index;
    const facility = item.get('Facility').value as DictTerm;
    this.loadCriteriaForFacility(facility);
  }

  get selectedFacility(): DictTerm | null {
    if (this.selectedFacilityIndex == null) {
      return null;
    }
    const item = this.facilitiesFormArray.controls[this.selectedFacilityIndex];
    return item ? (item.get('Facility').value as DictTerm) : null;
  }

  /** criteriaFormGroup returns the Active/Tab Order form group for the currently selected facility */
  get criteriaFormGroup(): FormGroup {
    const facility = this.selectedFacility;
    if (!facility?.OID) {
      return this.emptyCriteriaGroup;
    }
    if (!this.facilityCriteria[facility.OID]) {
      this.facilityCriteria[facility.OID] = this.buildCriteriaGroup();
    }
    return this.facilityCriteria[facility.OID];
  }

  get criteriaGridDisabled(): boolean {
    return !this.selectedFacility;
  }

  private loadCriteriaForFacility(facility: DictTerm): void {
    if (!facility?.OID || this.facilityCriteria[facility.OID]) {
      return;
    }
    this.hcmApiService.getFacilityCriteria(facility.OID).subscribe({
      next: (response: FacilityCriteriaAssignment) => {
        this.facilityCriteria[facility.OID] = this.buildCriteriaGroup(response);
      },
      error: () => {
        this.facilityCriteria[facility.OID] = this.buildCriteriaGroup();
      },
    });
  }

  private buildCriteriaGroup(response?: FacilityCriteriaAssignment): FormGroup {
    return this.fb.group({
      InterQualActive: [!!response?.InterQual],
      InterQualTabOrder: [response?.InterQualTabOrder ?? null],
      MillimanActive: [!!response?.Milliman],
      MillimanTabOrder: [response?.MillimanTabOrder ?? null],
      InterQualMRSActive: [!!response?.InterQualMRS],
      InterQualTabOrderMRS: [response?.InterQualTabOrderMRS ?? null],
    });
  }

  /** canDeleteItem takes an item and its index and returns whether it can be deleted. */
  canDeleteItem(index: number, item: AbstractControl): boolean {
    if (!item) {
      return false;
    }
    const fa = item.parent as FormArray;
    if (hasValue(item) || fa.length > index + 1) {
      return true;
    }
    if (fa.length - 2 >= 0 && !hasValue(fa.controls[fa.length - 2])) {
      return true;
    }
    return false;
  }

  /** removeItem removes an item at an indexed value */
  removeItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    if (fa.length === 1) {
      this.clearItem(item);
      return;
    }
    if (index === fa.length - 1 && !hasValue(item) && fa.length - 2 >= 0 && hasValue(fa.controls[fa.length - 2])) {
      return;
    }
    fa.removeAt(index);
    this.fillLastItem(fa, itemTemplate);
    if (this.selectedFacilityIndex === index) {
      this.selectedFacilityIndex = null;
    }
  }

  /** insertItem inserts a new empty row after the given index */
  insertItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    fa.insert(index + 1, this.fb.group({ ...itemTemplate }));
    this.clearItem(fa.controls[index + 1]);
  }

  /** cutItem removes an item and places it on the clipboard */
  cutItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    if (!hasValue(item)) {
      return;
    }
    const fa = item.parent as FormArray;
    if (fa.length === 1) {
      return;
    }
    this.clipboard = fa.controls[index];
    this.removeItem(index, item, itemTemplate);
  }

  /** copyItem copies an item to the clipboard */
  copyItem(index: number, item: AbstractControl): void {
    if (!hasValue(item)) {
      return;
    }
    const fa = item.parent as FormArray;
    this.clipboard = fa.controls[index];
  }

  /** pasteItem takes what is on the clipboard and pastes it into the given position */
  pasteItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    if (!this.clipboard) {
      return;
    }
    const fa = item.parent as FormArray;
    const pasteGroup = this.fb.group({ ...this.clipboard.value });
    if (hasValue(item)) {
      fa.insert(index + 1, pasteGroup);
    } else {
      item.setValue(pasteGroup.value);
    }
    this.fillLastItem(fa, itemTemplate);
  }

  /** isClipboardEmpty checks if the clipboard has no data */
  isClipboardEmpty(): boolean {
    return !this.clipboard;
  }

  private clearItem(item: AbstractControl): void {
    const group = item as FormGroup;
    Object.keys(group.controls).forEach((key) => {
      if (!Array.isArray(group.get(key)?.value)) {
        group.get(key)?.setValue(null);
      }
    });
  }

  private fillLastItem(fa: FormArray, itemTemplate: {}): void {
    if (fa.length < 1 || hasValue(fa.controls[fa.length - 1])) {
      fa.insert(fa.length, this.fb.group({ ...itemTemplate }));
    }
  }

  get saveDisabled(): boolean {
    return !this.selectedFacility || this.criteriaFormGroup.pristine;
  }

  /** save confirms the pending criteria changes with the user, then persists them for the currently selected facility */
  save(): void {
    const facility = this.selectedFacility;
    if (!facility?.OID) {
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: this.buildSaveConfirmationMessage(),
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (this.messageRef.content.value === 'Yes') {
        this.saveCriteria(facility);
      }
    });
  }

  /** buildSaveConfirmationMessage renders the Active/Tab Order state of each criteria row for the confirmation dialog */
  private buildSaveConfirmationMessage(): string {
    const criteria = this.criteriaFormGroup.value;
    const lines = [
      this.describeCriteriaRow('InterQual', criteria.InterQualActive, criteria.InterQualTabOrder),
      this.describeCriteriaRow('MCG', criteria.MillimanActive, criteria.MillimanTabOrder),
      this.describeCriteriaRow('INTERQUALMRS', criteria.InterQualMRSActive, criteria.InterQualTabOrderMRS),
    ];
    return `The following change(s) will affect ALL Selected Facilities:<br/>${lines.join(
      '<br/>'
    )}<br/>Do you want to apply the change(s)?`;
  }

  private describeCriteriaRow(label: string, active: boolean, tabOrder: number | null): string {
    const status = active && tabOrder ? `(Active), Tab Order ${tabOrder}` : `(${active ? 'Active' : 'Inactive'}).`;
    return `${label}, ${status}`;
  }

  private saveCriteria(facility: DictTerm): void {
    const criteria = this.criteriaFormGroup.value;
    const request: FacilityCriteriaAssignment = {
      FacilityOID: facility.OID,
      InterQual: criteria.InterQualActive ? 'Y' : null,
      InterQualTabOrder: criteria.InterQualTabOrder,
      Milliman: criteria.MillimanActive ? 'Y' : null,
      MillimanTabOrder: criteria.MillimanTabOrder,
      InterQualMRS: criteria.InterQualMRSActive ? 'Y' : null,
      InterQualTabOrderMRS: criteria.InterQualTabOrderMRS,
    };

    this.hcmApiService.facilityCriteriaSet(request).subscribe({
      next: () => {
        this.criteriaFormGroup.markAsPristine();
        this.toastService.successToast();
      },
      error: (err) => this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred'),
    });
  }
}
