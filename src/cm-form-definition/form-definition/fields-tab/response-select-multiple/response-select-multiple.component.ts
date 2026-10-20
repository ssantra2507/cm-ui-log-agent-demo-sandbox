import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { warningMessages } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { ResponseSelectMultipleTestIds } from './response-select-multiple.testids';

@Component({
  standalone: false,
  selector: 'cm-app-response-select-multiple',
  templateUrl: './response-select-multiple.component.html',
  styleUrls: ['./response-select-multiple.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseSelectMultipleComponent implements OnInit, AfterViewInit {
  readonly testIds: Readonly<Record<string, string>> = ResponseSelectMultipleTestIds;


  @Input() responseTypeTitle;
  @Input() definitionGridData;
  /**
   * Medical Records Definition (`MRS`). Legacy `FocusDefinition.vb`'s tab has only the dictionary and a
   * Subcriteria grid (`:475-477`) — no Terms picker, no Display Order — and the grid is always shown.
   */
  @Input() isMrs = false;
  displayOrderCollection = [];
  dictionaryToSearch: string;

  private beginWithemptyDictEntry = { SubCriteriaBeginWith: { OID: 0, Code: '', Name: '' } };
  private subCriteriaBeginWithTemplate = {
    SubCriteriaBeginWith: [this.beginWithemptyDictEntry],
    SubCriteriaBeginWithName: [''],
  };
  private endWithWithemptyDictEntry = { SubCriteriaEndWith: { OID: 0, Code: '', Name: '' } };
  private subCriteriaEndWithTemplate = {
    SubCriteriaEndWith: [this.endWithWithemptyDictEntry],
    SubCriteriaEndWithName: [''],
  };

  private subCriteriaEmptyDictEntry = { SubCriteria: { OID: 0, Code: '', Name: '' } };
  private SubCriteriaWithTemplate = {
    SubCriteria: [this.subCriteriaEmptyDictEntry],
    SubCriteriaName: [''],
  };
  private displayOrderOption = [
    { name: 'Default Dictionary', value: '1' },
    { name: 'Specified', value: '2' },
  ];

  private subCriteria;
  private subCriteriaBeginWith;
  private subCriteriaEndWith;
  public previousValue;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService,
    private formDefinitionService: FormDefinitionService
  ) {}
  ngOnInit(): void {
    this.previousValue = this.definitionGridData?.get('DictTermsToUse')?.value;
    this.subCriteriaBeginWith = this.definitionGridData?.get('SubCriteriaBeginWith')?.value;
    this.subCriteriaEndWith = this.definitionGridData?.get('SubCriteriaEndWith')?.value;
    this.subCriteria = this.definitionGridData?.get('SubCriteria')?.value;

    // MRS keeps its Subcriteria whatever `DictTermsToUse` holds — the clearing below is Terms-mode logic.
    const termsMode = this.isMrs ? null : this.previousValue;
    if (termsMode === 'All') {
      this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith').patchValue({});
      this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith').patchValue({});
      this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria').patchValue({});
      this.subCriteriaBeginWith = [];
      this.subCriteriaEndWith = [];
      this.subCriteria = [];
    } else if (termsMode === 'Selected') {
      this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith').patchValue({});
      this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith').patchValue({});
      this.subCriteriaBeginWith = [];
      this.subCriteriaEndWith = [];
    } else if (termsMode === 'BeginEnd') {
      this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria').patchValue({});
      this.subCriteria = [];
    }
    // Every dictionary-backed type opens with a working default rather than an empty picker. The required
    // check (`FieldTabService.dictionaryRequiredForDictionaryTypes`, marked by the label's `req_field`
    // asterisk) still stands, so clearing the dictionary invalidates the row; the default is only a starting
    // point the user can see and replace, and `FieldsTabV2Component` opens this panel so it is seen.
    //
    // Delegated to `applyDefaultDictionary` rather than tested here as `=== ''`: that comparison missed a
    // row holding a partial or `OID: 0` term, and it could disagree with the validator about whether a row
    // already had a dictionary. The service applies the validator's own test, and refuses on any row whose
    // response type is not dictionary-backed.
    //
    // This runs once per component instance, in `ngOnInit`, so it cannot re-enter and overwrite a clear the
    // user makes while the panel is open — a clear leaves the row invalid (which is the point) until the
    // user picks a dictionary or the panel is closed and re-opened, which is a fresh open.
    if (this.fieldTabService?.applyDefaultDictionary(this.definitionGridData)) {
      // Read back rather than assumed to be `All`: the service leaves an existing `DictTermsToUse` alone,
      // and `previousValue` has to stay the value `selectTerms` compares the user's next pick against.
      this.previousValue = this.definitionGridData?.get('DictTermsToUse')?.value;
    }

    this.fieldTabService?.selectTerm.next(true);
    this.procedureChanged();
  }
  selectTerms(selectedTerm) {
    if (this.previousValue !== selectedTerm?.target?.value) {
      if (this.definitionGridData?.get('DisplayOrder')?.value === '') {
        this.definitionGridData?.get('DisplayOrder')?.setValue('1');
      }
      if (
        this.previousValue !== 'All' &&
        (this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith')?.value?.Name ||
          this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith')?.value?.Name ||
          this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria')?.value?.Name) !== undefined
      ) {
        const message = warningMessages.selectTermChange;
        const modalOptions = this.formDefinitionService.modalWindowConfig(message, true);
        modalOptions.ignoreBackdropClick = true;
        const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

        let removeData = this.modalService?.onHide?.subscribe(() => {
          if (this.fieldTabService?.modalServiceResposeCheck(responseTypeChangeModelRef)) {
            this.previousValue = selectedTerm?.target?.value;
            this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith').patchValue({});
            this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith').patchValue({});
            this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria').patchValue({});
            // The dictionary is kept: legacy's Terms radio only clears the SubCriteria grids
            // (`rbSubCritAllTerms_CheckedChanged` → `ClearSubCritControls`, `UserFormDefinition.vb:18313-18340`).
            this.definitionGridData?.get('DisplayOrder')?.setValue('1');
            this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
            this.subCriteria = [];
            this.subCriteriaBeginWith = [];
            this.subCriteriaEndWith = [];
            this.revalidateSubCriteria();
            this.fieldTabService?.validateTabOnChange(this.definitionGridData);
            this.cdRef?.detectChanges();
          } else {
            this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
          }
          removeData?.unsubscribe();
        });
      } else {
        this.previousValue = selectedTerm?.target?.value;
        this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
        this.revalidateSubCriteria();
        this.fieldTabService?.validateTabOnChange(this.definitionGridData);
      }
    }
  }

  // `FieldTabService.subCriteriaRequired` is conditional on this row's `DictTermsToUse`, and Angular
  // only re-runs a control's own validators when that control itself changes — so switching Terms has
  // to ask each SubCriteria array to recheck itself, or it keeps whatever the previous mode left behind
  // (same reasoning as `FieldsTabV2Component.changeResponseType`'s `MidicDictionary` recheck).
  //
  // Callers then republish `tabvalid` with `validateTabOnChange` — the same verdict the Subcriteria
  // lookups' `(changed)` publishes. The shell's Add Row is disabled on `tabvalid`, and leaving `Selected`
  // destroys the lookup that set it, so without this Add Row stayed disabled after going back to `All`
  // (AB#1782909). The recheck runs with `emitEvent: false`, so nothing else would notice either.
  private revalidateSubCriteria() {
    this.definitionGridData?.get('SubCriteria')?.updateValueAndValidity({ emitEvent: false });
    this.definitionGridData?.get('SubCriteriaBeginWith')?.updateValueAndValidity({ emitEvent: false });
    this.definitionGridData?.get('SubCriteriaEndWith')?.updateValueAndValidity({ emitEvent: false });
  }
  procedureChanged() {
    let midicDictionary = this.definitionGridData?.get('MidicDictionary');

    let midicDictionaryName = midicDictionary?.value?.Name;

    let splitmidicDictionaryName =
      midicDictionaryName?.indexOf('-') !== -1
        ? midicDictionaryName?.split('-')
        : midicDictionaryName?.indexOf(' ') !== -1
        ? midicDictionaryName?.split(' ')
        : midicDictionaryName;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    let splitedName = Array.isArray(splitmidicDictionaryName)
      ? `${this.toTitleCase(splitmidicDictionaryName[0])}${this.toTitleCase(splitmidicDictionaryName[1])}`
      : this.toTitleCase(splitmidicDictionaryName);
    this.dictionaryToSearch = `${splitedName}`;
  }
  toTitleCase(valueToConvert: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return valueToConvert[0]?.toUpperCase() + valueToConvert?.slice(1).toLowerCase();
  }

  /**
   * The dictionary is locked once the field is stored: `LocationToStore` for Form Designer modules, and for
   * MRS a saved criterion (`FocusDefinition.vb:2586-2587`, `:3623-3627`). A copied MRS row clears `Saved`,
   * so its dictionary stays editable, as legacy's Paste Row does (`:3727-3737`).
   */
  get isDictionaryReadonly(): boolean {
    const row = this.definitionGridData?.getRawValue();
    return !!row?.LocationToStore || (this.isMrs && !!row?.Saved);
  }

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
  ngAfterViewInit(): void {
    this.cdRef.detectChanges();
  }
}
