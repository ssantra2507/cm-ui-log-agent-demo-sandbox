import { Component, OnInit, ElementRef } from '@angular/core';
import { AbstractControl, FormControl, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictMaint_Ext } from 'src/cm-model/form-definition';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictLookupParameters, DictLookupResults, Dictionary } from 'projects/cm-midas-api';
import { FocusRestrictionModalComponent } from '../../focus-restriction-modal/focus-restriction-modal.component';

@Component({
  selector: 'cm-app-focus-restriction-inner-modal',
  templateUrl: './focus-restriction-inner-modal.component.html',
  styleUrls: ['./focus-restriction-inner-modal.component.scss'],
})
export class FocusRestrictionInnerModalComponent extends CleanUpComponent implements OnInit {
  /** Title of the top of modal */
  public title: string = 'Add to dictionary';
  /** Flag for checking if editing entry or adding a new one */
  public inEditMode: boolean = false;
  /** Flag for unique description entered */
  public uniqueDescription: boolean = true;
  /** Flag for unique code entered */
  public uniqueCode: boolean = true;
  /** Flag for when description is edited */
  public isDescriptionEdited: boolean = false;
  /** Flag for when code is edited */
  public isCodeEdited: boolean = false;
  /** Main form */
  public restricionInnerForm: UntypedFormGroup;
  /** Initial data for the modal */
  public restrictionData = {
    desc: '',
    code: '',
    OID: 0,
  };
  /** Variable to stores the default code recieved from the api */
  public autoAssignedCode = '';
  /** Name of the dictionary for which modal is mapped */
  public dictionaryName: string;
  /** Key of the dictionary for which modal is mapped */
  public dictionaryType: Dictionary;
  /** Default API Options for checking duplicacy of the elements from api*/
  public dictParams: DictLookupParameters;
  public isTabDevice: boolean = false;
  description: boolean;
  code: boolean;
  isIOSDevice = isIOSDevice;
  constructor(
    private customValidators: CMValidators,
    private fb: UntypedFormBuilder,
    private focusResInnerRef: BsModalRef,
    private modalService: BsModalService,
    private helpService: HelpService,
    private dictionaryService: DictionaryService,
    public elementRef: ElementRef
  ) {
    super();
    this.isTabDevice = isIOSDevice();
  }

  ngOnInit(): void {
    this.dictParams = {
      DictNum: this.dictionaryType,
      DisplayFields: 'DefaultValue',
      IndexExactMatch: 'FirstSecondThird',
      MaxToReturn: 1,
    };
    this.restricionInnerForm = this.fb.group({
      description: new FormControl(this.restrictionData?.desc ?? '', [
        Validators.required,
        this.customValidators?.noInvalidCacheCharacters(),
      ]),
      code: new FormControl(this.restrictionData?.code ?? '', {
        validators: [Validators.required, this.customValidators?.noInvalidCacheCharacters()],
      }),
    });
  }

  /** Save changes made to existing or new entry*/
  public saveDictData(): void {
    if (this.restricionInnerForm.valid) {
      let saveParams: DictMaint_Ext = {
        DictionaryName: this.dictionaryName,
        DisplayValue: this.restricionInnerForm.value?.description,
        DictionaryNumber: this.dictionaryType,
        Fields: [
          {
            Mandatory: false,
            DatesRelative: false,
            Monthly: false,
            Values: [
              {
                OID: 0,
                Code: 'Nothing',
                Name: this.restricionInnerForm.value?.code,
              },
            ],
            ReturnDicCode: false,
          },
          {
            Mandatory: false,
            DatesRelative: false,
            Monthly: false,
            Values: [
              {
                OID: 0,
                Code: 'Nothing',
                Name: this.restricionInnerForm.value?.description,
              },
            ],
            ReturnDicCode: false,
          },
        ],
        ReadOnly: false,
        Code: this.restricionInnerForm?.value?.code,
        OID: this.inEditMode ? this.restrictionData?.OID : 0,
      };
      this.subSink.sink = this.dictionaryService.saveDictionaryEntry(saveParams).subscribe(() => {
        this.closeModal(true, saveParams);
      });
    }
  }

  /** Adds the default value for new dictionary entry */
  public getAutoAssignedCode(): void {
    this.subSink.sink = this.dictionaryService.getAutoAssignCode(this.dictionaryType).subscribe((res: string) => {
      this.restricionInnerForm?.get('code')?.setValue(res);
      this.autoAssignedCode = res;
    });
  }

  /** Cancels the default value for new dictionary entry */
  public cancelAutoAssignedCode(): void {
    this.subSink.sink = this.dictionaryService
      .cancelAutoAssignCode(this.dictionaryType, this.autoAssignedCode)
      .subscribe(() => {
        this.autoAssignedCode = '';
      });
  }

  /** Close the existing modal
   * @param formSaved flag to check if method is triggered from save or cancel
   */
  public closeModal(formSaved: boolean = false, saveParams?): void {
    if (
      (formSaved &&
        this.restricionInnerForm?.value?.code &&
        this.autoAssignedCode &&
        this.autoAssignedCode !== this.restricionInnerForm?.value?.code) ||
      (!formSaved && this.autoAssignedCode)
    ) {
      this.cancelAutoAssignedCode();
    }
    this.dictionaryService?.selectedValuePass(saveParams);
    this.focusResInnerRef.hide();
  }

  public reDirectLookDictModal() {
    this.focusResInnerRef.hide();
    const modalOptions = Utilities.getModalOptions<FocusRestrictionModalComponent>(
      {
        title: 'Focus restrictions dictionary',
        cancelbuttontext: 'Cancel',
      },
      'focus-restriction-dialog modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = false;
    this.focusResInnerRef = this.modalService.show(FocusRestrictionModalComponent, modalOptions);
  }

  /** Loads Help Documentation*/
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  /** Refrence to validationError method from Utilities to be used from template
   * @param field form control for which validation message needs to be updated
   * @param fieldLabel label of the form control
   */
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, field.touched);
  }

  /** Verify is the entered detail is unique or not
   * @param isCode flag to check if type is code or description
   */
  public verifyDetailsExists(isCode: boolean = false): void {
    if (isCode ? this.restricionInnerForm?.get('code')?.value : this.restricionInnerForm?.get('description')?.value) {
      if (!this.autoAssignedCode && !this.inEditMode) {
        this.getAutoAssignedCode();
      }
      const dictParams: DictLookupParameters = {
        ...this.dictParams,
        Input: `]${
          isCode ? this.restricionInnerForm?.get('code')?.value : this.restricionInnerForm?.get('description')?.value
        }`,
        SearchColumn: isCode ? 'Code' : 'Description',
      };
      this.subSink.sink = this.dictionaryService
        .getDictionary(this.dictionaryType, dictParams)
        .subscribe((response: DictLookupResults) => {
          if (isCode) {
            this.uniqueCode = response?.NumResults ? false : true;
          } else {
            this.uniqueDescription = response?.NumResults ? false : true;
          }
          if (this.inEditMode) {
            this.isDescriptionEdited =
              this.restrictionData.desc !== this.restricionInnerForm?.get('description')?.value;
            this.isCodeEdited = this.restrictionData.code !== this.restricionInnerForm?.get('code')?.value;
            if (!this.isCodeEdited && this.isDescriptionEdited) {
              this.uniqueCode = true;
            }
          }
        });
    }
  }

  disableTooltip(type, selector) {
    let cm_TooltipElement = this.elementRef?.nativeElement?.querySelector('.' + selector);
    if (type === 'description') {
      this.description = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
    } else {
      let Ipadpadd = this.isTabDevice ? 4 : 0; //added some px to the scrollWidth as it was coming deficit
      this.code = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth + Ipadpadd;
    }
  }
}
