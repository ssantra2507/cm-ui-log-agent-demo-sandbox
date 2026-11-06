import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictionaryService } from 'src/cm-services/public-api';
import { FormGroup } from '@angular/forms';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FocusRestrictionModalComponent } from '../focus-restriction-modal/focus-restriction-modal.component';
import { FocusRestrictionResponse } from '../focus-restriction-modal/focus-restriction.modal.const';
import { FormsTabTestIds } from './forms-tab.testids';
@Component({
  standalone: false,
  selector: 'cm-app-forms-tab',
  templateUrl: './forms-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./forms-tab.component.scss'],
})
export class FormsTabComponent extends MidasTabPushComponent<number> implements OnInit, OnChanges, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = FormsTabTestIds;


  @Input() PromptColumnWidth;
  @Input() AllowLoadFromLastEntry;
  @Input() focusRestriction: FocusRestrictionResponse;
  @Input() formDesignerType;
  @Input() theForm: FormGroup;
  @Input() theModel;
  @Input() focusRestrictionDropdown: boolean;
  isFocusDefinition: boolean = false;
  isRDE: boolean = false;
  isIOSDevice = isIOSDevice();
  selectedFocusRestirctionValue: string;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    protected route: ActivatedRoute,
    private bsModalRef: BsModalRef,
    private dictService: DictionaryService,
    private formDefinitionService:FormDefinitionService
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.isFocusDefinition = this.route.snapshot.paramMap.get('FunctionCode') === 'FD' ? true : false;
    this.isRDE =
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
        ? true
        : false;
    this.subSink.sink = this.dictService.getSelectedValue().subscribe((data) => {
      this.focusRestriction.Name = data?.DisplayValue;
      this.focusRestriction.Code = data?.Code;
      this.focusRestriction.OID = data?.OID;
      this.theForm.get('FocusRestriction').setValue(this.focusRestriction);
      this.selectedFocusRestirctionValue = data?.DisplayValue;
      this.theForm?.markAsTouched();
      this.theForm?.markAsDirty();
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel) {
      this.theForm.patchValue(this.theModel);
      this.focusRestriction = this.theModel?.FocusRestriction;
      this.selectedFocusRestirctionValue = this.focusRestriction?.Name;
      this.theForm?.markAsPristine();
    }
  }

  /**
   * Keeps the width digits-only as the raw input's inline `onkeypress` did. Navigation/editing keys and
   * shortcuts pass through; the control's validators still catch a pasted non-number.
   */
  allowDigitsOnly(event: KeyboardEvent): void {
    if (event.key?.length === 1 && !event.ctrlKey && !event.metaKey && !/\d/.test(event.key)) {
      event.preventDefault();
    }
  }

  onClickFocusRestriction() {
    let modalClass =  'focus-restriction-dialog modal-dialog-centered';
    const modalOptions = Utilities.getModalOptions<FocusRestrictionModalComponent>(
      {
        title: 'Focus restrictions dictionary',
        cancelbuttontext: 'Cancel',
        selectedOID: this.focusRestriction?.OID,
      },
      modalClass += this.formDefinitionService?.enableEditInfo
        ? ' frestriction-header-expanded'
        : this.focusRestrictionDropdown
        ? ' frestriction-header-collapsed-med'
        : ' frestriction-header-collapsed-sm'
    );
    modalOptions.ignoreBackdropClick = false;
    this.modalService.show(FocusRestrictionModalComponent, modalOptions);
  }

  updateSelectedData(data) {
    if (data !== null) {
      this.focusRestriction.Name = data?.DisplayValue;
      this.focusRestriction.Code = data?.Code;
      this.focusRestriction.OID = data?.OID;
      this.selectedFocusRestirctionValue = data?.DisplayValue;
    } else {
      this.focusRestriction.Name = null;
      this.focusRestriction.Code = null;
      this.focusRestriction.OID = null;
      this.selectedFocusRestirctionValue = null;
    }
    this.theForm.get('FocusRestriction').patchValue(this.focusRestriction);
    this.theForm.markAsDirty();
  }
}
