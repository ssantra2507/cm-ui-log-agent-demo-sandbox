import { ChangeDetectorRef, Component, Input, OnInit, AfterViewInit, OnDestroy } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { constantSubTabs } from 'src/cm-core/classes/constant';

import { Subject, map, takeUntil } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SelectItem } from 'primeng/api';

@Component({
  selector: 'cm-app-prompt-tab',
  templateUrl: './prompt-tab.component.html',
  styleUrls: ['./prompt-tab.component.scss'],
})
export class PromptTabComponent implements OnInit, AfterViewInit, OnDestroy {
  fieldsToShow = {
    alignment: true,
  };
  FunctionCode = 'RdedAlign_2105';
  position: SelectItem[] = [];

  private maxlen: number = 32500;

  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;
  destroy$: Subject<boolean> = new Subject<boolean>();
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    public formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService
  ) {}

  ngOnInit(): void {
    const emptyListElement = { OID: '', DisplayValue: '', Code: '', Description: '' };
    this.promptDisabled(this.definitionGridData?.value?.PromptIsBlank);

    this.formDefinitionService
      ?.getDropdownlist(this.FunctionCode)
      ?.pipe(
        map((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return res?.Results?.Dict;
        }),
        takeUntil(this.destroy$)
      )
      .subscribe((response) => {
        this.position = [emptyListElement, ...response];
      });
  }

  ngAfterViewInit() {
    this.checkFieldsToShow();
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
      this.definitionGridData?.get('PromptAlignment')?.get('Name')?.disable();
      this.definitionGridData?.get('DataEntryPrompt')?.disable();
      this.definitionGridData?.get('PromptID')?.disable();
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
  ngOnDestroy() {
    this.destroy$.next(true);
    this.destroy$.unsubscribe();
  }
}
