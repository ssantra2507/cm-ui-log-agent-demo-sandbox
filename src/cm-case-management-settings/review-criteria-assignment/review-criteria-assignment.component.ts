import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTerm, FacilityCriteriaAssignment, HCMService, MidasFunctions } from 'projects/cm-midas-api';
import { hasValue, Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';

export interface ReviewCriteriaAssignmentStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-review-criteria-assignment',
  templateUrl: './review-criteria-assignment.component.html',
  styleUrls: ['./review-criteria-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class ReviewCriteriaAssignmentComponent
  extends OpenComponent<ReviewCriteriaAssignmentStorageEntity>
  implements OnInit, OnDestroy
{
  title: string = 'Review Criteria Assignment';
  functionCode: MidasFunctions;

  theForm: FormGroup;

  hasValue = hasValue;

  private clipboard: AbstractControl;

  facilityTemplate = { Facility: [null] };

  selectedFacilityIndex: number | null = null;

  private criteriaByRow = new WeakMap<AbstractControl, FormGroup>();
  private loadedFacilityOIDs = new Set<number>();

  private messageRef: BsModalRef<MessageComponent>;
  private _hasChanges = false;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private route: ActivatedRoute
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.theForm = this.fb.group({
      FacilitySearch: [null],
      Facilities: this.fb.array([]),
    });

    // Track any changes on the form to enable Save buttons
    this.subSink.sink = this.theForm.valueChanges.subscribe(() => {
      this._hasChanges = true;
    });

    const moduleFunction = CMFunctionsTree.ReviewCriteriaAssignment;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0, 0, 0, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0, 0, 0, 0, '');

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  cancelForm(): void {

    if (this.theForm.dirty || this._hasChanges) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Unsaved Changes',
          message: 'Would you like to save your changes before closing this page?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
            { text: 'Discard Changes', value: 'Discard', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      modalOptions.ignoreBackdropClick = true;
      const saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
      const cancelSubscription = this.modalService.onHide.subscribe(() => {
        cancelSubscription.unsubscribe();
        saveWarningRef.hide();
        if (saveWarningRef.content?.formsaved) {
          if (saveWarningRef.content.value === 'Save') {
            this.save(true);
          } else {
            this.leavePage();
          }
        }
      });
    } else {
      this.leavePage();
    }
  }

  private leavePage(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): ReviewCriteriaAssignmentStorageEntity {
    return { Title: this.title };
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  get facilitiesFormArray(): FormArray {
    return this.theForm.get('Facilities') as FormArray;
  }

  getFacilitiesControls(): AbstractControl[] {
    return this.facilitiesFormArray.controls;
  }

  /** criteriaGroupFor returns (and lazily builds) the criteria form group for a given facility row */
  criteriaGroupFor(item: AbstractControl): FormGroup {
    let group = this.criteriaByRow.get(item);
    if (!group) {
      group = this.buildCriteriaGroup();
      console.log(group)
      this.criteriaByRow.set(item, group);
    }
    return group;
  }

  /** onFacilitySelected appends the picked facility to the Selected Facilities table if not already present */
  onFacilitySelected(item: DictTerm): void {
    if (!item?.OID) {
      return;
    }

    const existingIndex = this.facilitiesFormArray.controls.findIndex(
      (ctrl) => (ctrl.get('Facility').value as DictTerm)?.OID === item.OID
    );
    if (existingIndex >= 0) {
      this.selectFacility(existingIndex);
      this.theForm.get('FacilitySearch').reset(null, { emitEvent: false });
      return;
    }

    const rowGroup = this.fb.group({ Facility: [item] });
    this.facilitiesFormArray.push(rowGroup);
    this.criteriaByRow.set(rowGroup, this.buildCriteriaGroup());
    this.loadCriteriaForFacility(item, rowGroup);
    this.selectFacility(this.facilitiesFormArray.length - 1);
    this.theForm.get('FacilitySearch').reset(null, { emitEvent: false });
    this.theForm.markAsDirty();
  }

  selectFacility(index: number): void {
    if (!this.facilitiesFormArray.controls[index]) {
      return;
    }
    this.selectedFacilityIndex = index;
  }

  get selectedFacility(): DictTerm | null {
    if (this.selectedFacilityIndex == null) {
      return null;
    }
    const item = this.facilitiesFormArray.controls[this.selectedFacilityIndex];
    return item ? (item.get('Facility').value as DictTerm) : null;
  }

  private loadCriteriaForFacility(facility: DictTerm, rowGroup: AbstractControl): void {
    if (!facility?.OID || this.loadedFacilityOIDs.has(facility.OID)) {
      return;
    }
    this.loadedFacilityOIDs.add(facility.OID);
    this.hcmApiService.getFacilityCriteria(facility.OID).subscribe({
      next: (response: FacilityCriteriaAssignment) => {
        this.criteriaByRow.set(rowGroup, this.buildCriteriaGroup(response));
      },
      error: () => {
        this.loadedFacilityOIDs.delete(facility.OID);
      },
    });
  }

private buildCriteriaGroup(response?: FacilityCriteriaAssignment): FormGroup {
  return this.fb.group({
    InterQualActive: [response?.InterQual === 'Y'],
    InterQualTabOrder: [response?.InterQualTabOrder ?? null],

    MillimanActive: [response?.Milliman === 'Y'],
    MillimanTabOrder: [response?.MillimanTabOrder ?? null],

    InterQualMRSActive: [response?.InterQualMRS === 'Y'],
    InterQualTabOrderMRS: [response?.InterQualTabOrderMRS ?? null],
  });
}
  // Normalize toggle event values to boolean. Some toggle implementations emit string "true"/"false".
  private parseToggleValue(val: unknown): boolean {
    if (val == null) {
      return false;
    }
    if (typeof val === 'boolean') {
      return val;
    }
    if (typeof val === 'string') {
      const s = val.trim().toLowerCase();
      return s === 'true' || s === 'y' || s === 'yes' || s === '1';
    }
    if (typeof val === 'number') {
      return val !== 0;
    }
    if (typeof val === 'object') {
      try {
        type ToggleShape = { value?: unknown; detail?: unknown; target?: { checked?: unknown }; checked?: unknown };
        const anyVal = val as ToggleShape;
        // Common emitted shapes: { value: boolean }, { detail: boolean }, DOM Event with target.checked
        if ('value' in anyVal) return this.parseToggleValue(anyVal.value);
        if ('detail' in anyVal) return this.parseToggleValue(anyVal.detail);
        if (anyVal.target && 'checked' in anyVal.target) return !!anyVal.target.checked;
        if ('checked' in anyVal) return !!anyVal.checked;
      } catch (_e) {
        // fallthrough
      }
      return false;
    }
    return false;
  }

  /** Update a boolean toggle control for a given row and mark the form dirty */
  onToggleChanged(item: AbstractControl, controlName: string, value: boolean): void {
    const group = this.criteriaByRow.get(item);
    if (!group) {
      return;
    }
      console.log('Toggle Event:', controlName, value);
    const ctrl = group.get(controlName);
    if (!ctrl) {
      return;
    }
    const parsed = this.parseToggleValue(value);
    // set value and force update synchronously
    ctrl.setValue(parsed, { emitEvent: true });
    try {
      ctrl.markAsDirty();
      ctrl.updateValueAndValidity({ emitEvent: true });
    } catch (_e) {
      // ignore
    }
    try {
      group.updateValueAndValidity({ emitEvent: true });
    } catch (_e) {
      // ignore
    }
    // visible log for debugging
    // eslint-disable-next-line no-console
    console.log('onToggleChanged', { controlName, raw: value, parsed, current: ctrl.value });
    this.theForm.markAsDirty();
    this._hasChanges = true;
  }

  canDeleteItem(index: number, item: AbstractControl): boolean {
    if (!item) {
      return false;
    }
    return hasValue(item);
  }

  confirmDeleteItem(index: number, item: AbstractControl): void {
    if (!hasValue(item)) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Confirm Delete',
        message: 'Are you sure you want to permanently delete this entry?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete Entry', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const deleteRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      if (deleteRef.content?.formsaved && deleteRef.content.value === 'Delete') {
        this.removeItem(index, item);
      }
    });
  }

  removeItem(index: number, item: AbstractControl): void {
    const fa = item.parent as FormArray;
    fa.removeAt(index);
    this.criteriaByRow.delete(item);
    if (this.selectedFacilityIndex === index) {
      this.selectedFacilityIndex = null;
    } else if (this.selectedFacilityIndex != null && this.selectedFacilityIndex > index) {
      this.selectedFacilityIndex -= 1;
    }
    this.theForm.markAsDirty();
  }

  cutItem(index: number, item: AbstractControl): void {
    if (!hasValue(item)) {
      return;
    }
    this.clipboard = item;
    this.removeItem(index, item);
  }

  copyItem(index: number, item: AbstractControl): void {
    if (!hasValue(item)) {
      return;
    }
    this.clipboard = item;
  }

  pasteItem(index: number, item: AbstractControl): void {
    if (!this.clipboard) {
      return;
    }
    const fa = item.parent as FormArray;
    const pasteFacility = this.clipboard.get('Facility')?.value as DictTerm;
    if (!pasteFacility?.OID) {
      return;
    }
    const exists = fa.controls.some(
      (ctrl) => (ctrl.get('Facility').value as DictTerm)?.OID === pasteFacility.OID
    );
    if (exists) {
      return;
    }
    const pasteGroup = this.fb.group({ Facility: [pasteFacility] });
    fa.insert(index + 1, pasteGroup);
    const src = this.criteriaByRow.get(this.clipboard);
    this.criteriaByRow.set(pasteGroup, src ? this.fb.group({ ...src.value }) : this.buildCriteriaGroup());
    this.theForm.markAsDirty();
  }

  isClipboardEmpty(): boolean {
    return !this.clipboard;
  }

  get saveDisabled(): boolean {
    if (this.facilitiesFormArray.length === 0) {
      return true;
    }
    if (this._hasChanges) {
      return false;
    }
    return this.facilitiesFormArray.controls.every((row) => {
      const g = this.criteriaByRow.get(row);
      return !g || g.pristine;
    });
  }

  save(closeAfter?: boolean): void {
    if (this.saveDisabled) {
      return;
    }

    // debug: log save invocation and current criteria values
    // eslint-disable-next-line no-console
    console.debug('save invoked', { closeAfter, facilities: this.facilitiesFormArray.length });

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
    this.messageRef.onHidden.subscribe(() => {
      // debug: log modal result
      // eslint-disable-next-line no-console
      console.debug('confirmation modal closed', { result: this.messageRef?.content?.value });
      if (this.messageRef.content.value === 'Yes') {
        this.persistAll(closeAfter);
      }
    });
  }

  cancel(): void {
    this.facilitiesFormArray.clear();
    this.selectedFacilityIndex = null;
    this.loadedFacilityOIDs.clear();
    this.theForm.markAsPristine();
    this._hasChanges = false;
  }

  private buildSaveConfirmationMessage(): string {
    const dirtyRows = this.facilitiesFormArray.controls.filter((row) => {
      const g = this.criteriaByRow.get(row);
      return g && g.dirty;
    });
    const lines = dirtyRows.map((row) => {
      const facility = row.get('Facility')?.value as DictTerm;
      const g = this.criteriaByRow.get(row);
      const c = g ? g.value : this.buildCriteriaGroup().value;
      // debug: log row preview
      // eslint-disable-next-line no-console
      console.debug('buildSaveConfirmationMessage row', { facilityOID: facility?.OID, criteria: c });
      return `${facility?.Name ?? ''}: InterQual ${this.describe(c.InterQualActive, c.InterQualTabOrder)}, MCG ${this.describe(
        c.MillimanActive,
        c.MillimanTabOrder
      )}`;
    });
    return `The following change(s) will be applied:<br/>${lines.join('<br/>')}<br/>Do you want to apply the change(s)?`;
  }

  private describe(active: boolean, tabOrder: number | null): string {
    return active && tabOrder ? `(Active, Tab Order ${tabOrder})` : `(${active ? 'Active' : 'Inactive'})`;
  }

  private persistAll(closeAfter: boolean): void {
    if (this.facilitiesFormArray.length === 0) {
      return;
    }
      console.debug('persistAll request');

    const calls = this.facilitiesFormArray.controls.map((row) => {
      const g = this.criteriaByRow.get(row) ?? this.buildCriteriaGroup();
      const facility = row.get('Facility')?.value as DictTerm;
      const criteria = g.value;
      const interQualActive = this.parseToggleValue(criteria.InterQualActive);
      const millimanActive = this.parseToggleValue(criteria.MillimanActive);
      const interQualMRSActive = this.parseToggleValue(criteria.InterQualMRSActive);
      // debug: show criteria values before building request
      // eslint-disable-next-line no-console
      console.debug('persistAll row criteria', { facilityOID: facility.OID, criteria });

      const request: FacilityCriteriaAssignment = {
        FacilityOID: facility.OID,
        InterQual: interQualActive ? 'Y' : 'N',
        InterQualTabOrder: criteria.InterQualTabOrder,
        Milliman: millimanActive ? 'Y' : 'N',
        MillimanTabOrder: criteria.MillimanTabOrder,
        InterQualMRS: interQualMRSActive ? 'Y' : 'N',
        InterQualTabOrderMRS: criteria.InterQualTabOrderMRS,
      };
      // eslint-disable-next-line no-console
      console.debug('persistAll request', request);
      return this.hcmApiService.facilityCriteriaSet(request).pipe(catchError((err) => of({ error: err })));
    });

    forkJoin(calls).subscribe((results: (string | { error: unknown })[]) => {
      const failed = results.find((r): r is { error: unknown } => typeof r === 'object' && r !== null && 'error' in r);
      if (failed) {
        const err = failed.error as { message?: string } | undefined;
        this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred');
        return;
      }
      this.facilitiesFormArray.controls.forEach((row) => this.criteriaByRow.get(row)?.markAsPristine());
      this.theForm.markAsPristine();
      this._hasChanges = false;
      this.toastService.successToast();
      if (closeAfter) {
        this.leavePage();
      }
    });
  }
}
