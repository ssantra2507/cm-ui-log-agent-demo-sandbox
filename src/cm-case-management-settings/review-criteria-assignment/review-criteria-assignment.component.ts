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
      InterQualActive: [!!response?.InterQual],
      InterQualTabOrder: [response?.InterQualTabOrder ?? null],
      MillimanActive: [!!response?.Milliman],
      MillimanTabOrder: [response?.MillimanTabOrder ?? null],
      InterQualMRSActive: [!!response?.InterQualMRS],
      InterQualTabOrderMRS: [response?.InterQualTabOrderMRS ?? null],
    });
  }

  canDeleteItem(index: number, item: AbstractControl): boolean {
    if (!item) {
      return false;
    }
    return hasValue(item);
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
    return this.facilitiesFormArray.controls.every((row) => {
      const g = this.criteriaByRow.get(row);
      return !g || g.pristine;
    });
  }

  save(closeAfter?: boolean): void {
    if (this.saveDisabled) {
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
    this.messageRef.onHidden.subscribe(() => {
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
  }

  private buildSaveConfirmationMessage(): string {
    const dirtyRows = this.facilitiesFormArray.controls.filter((row) => {
      const g = this.criteriaByRow.get(row);
      return g && g.dirty;
    });
    const lines = dirtyRows.map((row) => {
      const facility = row.get('Facility')?.value as DictTerm;
      const c = this.criteriaByRow.get(row).value;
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
    const calls = this.facilitiesFormArray.controls
      .map((row) => {
        const g = this.criteriaByRow.get(row);
        if (!g || g.pristine) {
          return null;
        }
        const facility = row.get('Facility')?.value as DictTerm;
        const criteria = g.value;
        const request: FacilityCriteriaAssignment = {
          FacilityOID: facility.OID,
          InterQual: criteria.InterQualActive ? 'Y' : null,
          InterQualTabOrder: criteria.InterQualTabOrder,
          Milliman: criteria.MillimanActive ? 'Y' : null,
          MillimanTabOrder: criteria.MillimanTabOrder,
          InterQualMRS: criteria.InterQualMRSActive ? 'Y' : null,
          InterQualTabOrderMRS: criteria.InterQualTabOrderMRS,
        };
        return this.hcmApiService.facilityCriteriaSet(request).pipe(catchError((err) => of({ error: err })));
      })
      .filter(Boolean);

    if (calls.length === 0) {
      return;
    }

    forkJoin(calls).subscribe((results: (string | { error: unknown })[]) => {
      const failed = results.find((r): r is { error: unknown } => typeof r === 'object' && r !== null && 'error' in r);
      if (failed) {
        const err = failed.error as { message?: string } | undefined;
        this.toastService.ErrorToast('Unable to save', err?.message ?? 'An error occurred');
        return;
      }
      this.facilitiesFormArray.controls.forEach((row) => this.criteriaByRow.get(row)?.markAsPristine());
      this.theForm.markAsPristine();
      this.toastService.successToast();
      if (closeAfter) {
        this.cancel();
      }
    });
  }
}
