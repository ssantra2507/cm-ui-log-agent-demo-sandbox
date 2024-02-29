import {
  ChangeDetectorRef,
  Component,
  Input,
  OnInit,
  AfterViewInit,
  ViewEncapsulation,
  ChangeDetectionStrategy,
  OnDestroy,
} from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { constantSubTabs } from 'src/cm-core/classes/constant';
import { map } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SelectItem } from 'primeng/api';
import { Dictionary } from 'projects/cm-midas-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { SubSink } from 'subsink';
@Component({
  selector: 'cm-app-prompt-tab',
  templateUrl: './prompt-tab.component.html',
  styleUrls: ['./prompt-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromptTabComponent implements OnInit, AfterViewInit, OnDestroy {
  fieldsToShow = {
    alignment: true,
  };
  FunctionCode = Dictionary.RdedAlign2105;
  position: SelectItem[] = [];
  private subSink = new SubSink();
  private maxlen: number = 32500;

  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;

  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    public formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService,
    private commonProperties: CommonPropertiesService
  ) {}

  ngOnInit(): void {
    this.promptDisabled(this.definitionGridData?.value?.PromptIsBlank);
  }

  ngAfterViewInit() {
    this.checkFieldsToShow();
    this.getDropDownList();
  }
  getDropDownList() {
    const emptyListElement = { OID: '', DisplayValue: '', Code: '', Description: '' };
    const dropDownListApi = this.formDefinitionService
      ?.getDropdownlist(this.FunctionCode)
      ?.pipe(
        map((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return res?.Results?.Dict;
        })
      )
      .subscribe((response) => {
        this.position = [emptyListElement, ...response];
        dropDownListApi.unsubscribe();
      });
  }
  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }

  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  promptAlignmentChange(definitionGridData) {
    const searchValue = definitionGridData.get('PromptAlignment')?.get('Name')?.value;
    const foundObject = this.fieldTabService.setDropdownList(searchValue, this.position);
    definitionGridData.get('PromptAlignment')?.patchValue(foundObject[0]);
  }
  promptDisabled($event) {
    if ($event) {
      this.definitionGridData?.get('PromptAlignment')?.get('Name')?.setValue('');
      this.definitionGridData?.get('DataEntryPrompt')?.setValue('');
      this.definitionGridData?.get('PromptID')?.setValue('');
      this.definitionGridData?.get('PromptAlignment')?.get('Name')?.disable();
      this.definitionGridData?.get('DataEntryPrompt')?.disable();
      this.definitionGridData?.get('PromptID')?.disable();
      const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
      if (checkform.status === 'INVALID') {
        this.fieldTabService?.tabvalid.next(true);
      } else {
        this.fieldTabService?.tabvalid.next(false);
      }
    } else {
      this.definitionGridData?.get('PromptAlignment')?.get('Name')?.enable();
      this.definitionGridData?.get('DataEntryPrompt')?.enable();
      this.definitionGridData?.get('PromptID')?.enable();
    }
  }

  checkFieldsToShow() {
    this.fieldsToShow = {
      alignment: true,
    };
    if (
      [constantSubTabs.grid, constantSubTabs.tab].includes(this.definitionGridData?.value?.ResponseValidation?.Name)
    ) {
      this.fieldsToShow = { alignment: false };
    }
    this.cdRef.detectChanges();
  }
  public onChange(status, comment: boolean = false) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars

    const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
    checkform.removeControl('DataEntryPrompt');
    this.subSink.sink = this.commonProperties.inlineError.subscribe((data) => {
      if (status && !comment && checkform.status === 'INVALID') {
        this.fieldTabService?.tabvalid.next(true);
      } else if (comment) {
        if (data && checkform.status === 'INVALID') {
          this.fieldTabService?.tabvalid.next(true);
        } else if (!data && checkform.status === 'INVALID') {
          this.fieldTabService?.tabvalid.next(true);
        } else if (data && checkform.status === 'VALID') {
          this.fieldTabService?.tabvalid.next(true);
        } else {
          this.fieldTabService?.tabvalid.next(false);
        }
      } else if (!status && !comment && checkform.status === 'VALID' && data) {
        this.fieldTabService?.tabvalid.next(true);
      } else {
        this.fieldTabService?.tabvalid.next(false);
      }
    });
  }
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
