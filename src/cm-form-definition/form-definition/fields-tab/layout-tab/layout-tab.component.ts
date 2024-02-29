import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewEncapsulation,
} from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { constantSubTabs } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

@Component({
  selector: 'cm-app-layout-tab',
  templateUrl: './layout-tab.component.html',
  styleUrls: ['./layout-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutTabComponent implements OnInit, OnChanges {
  fieldsToShow = {
    promptWidth: false,
    fieldWidth: false,
    fieldHeight: false,
    layoutRow: false,
    layoutColumn: false,
  };
  layoutColRow1: string = '';
  layoutColRow2: string = '';

  @Input() definitionGridData: FormGroup;
  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService
  ) {}

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.definitionGridData) {
      this.checkFieldsToShow();
    }
  }

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
  public onChange(status) {
    const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
    if (status && checkform.status === 'INVALID') {
      this.fieldTabService.tabvalid.next(true);
    } else if (!status && checkform.status === 'INVALID') {
      this.fieldTabService.tabvalid.next(true);
    } else {
      this.fieldTabService.tabvalid.next(false);
    }
  }
  checkFieldsToShow() {
    this.fieldsToShow = {
      promptWidth: false,
      fieldWidth: false,
      fieldHeight: false,
      layoutRow: false,
      layoutColumn: false,
    };

    if (
      [
        constantSubTabs.catagorical,
        constantSubTabs.categorical,
        constantSubTabs.checkbox,
        constantSubTabs.combinedDateTime,
        constantSubTabs.computed,
        constantSubTabs.date,
        constantSubTabs.dropDownSingleSelect,
        constantSubTabs.elapsedCombinedDaysTime,
        constantSubTabs.elapsedDays,
        constantSubTabs.elapsedTime,
        constantSubTabs.group,
        constantSubTabs.numeric,
        constantSubTabs.radioGroup,
        constantSubTabs.selectSingle,
        constantSubTabs.space,
        constantSubTabs.text,
        constantSubTabs.time,
        constantSubTabs.yesNo,
        constantSubTabs.yesNoBlank,
        constantSubTabs.yesNoNABlank,
        constantSubTabs.yesNoUnknown,
        constantSubTabs.yesNoUnknownBlank,
      ].includes(this.definitionGridData?.value?.ResponseValidation?.Name)
    ) {
      this.fieldsToShow = {
        promptWidth: this.definitionGridData?.value?.ResponseValidation?.Name === constantSubTabs.space ? false : true,
        fieldWidth: true,
        fieldHeight: this.definitionGridData?.value?.ResponseValidation?.Name === constantSubTabs.space ? true : false,
        layoutRow: true,
        layoutColumn: true,
      };
      if (this.definitionGridData?.value?.ResponseValidation?.Name === constantSubTabs.space) {
        this.layoutColRow1 = 'FieldWidth';
        this.layoutColRow2 = 'FieldHeight';
      }
    } else if (
      [
        constantSubTabs.comments,
        constantSubTabs.grid,
        constantSubTabs.selectMultiple,
        constantSubTabs.wordProcessing,
        constantSubTabs.multiText,
      ].includes(this.definitionGridData?.value?.ResponseValidation?.Name)
    ) {
      this.fieldsToShow = {
        promptWidth: true,
        fieldWidth: true,
        fieldHeight: true,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if (
      [constantSubTabs.htmlCode, constantSubTabs.image].includes(
        this.definitionGridData?.value?.ResponseValidation?.Name
      )
    ) {
      this.fieldsToShow = {
        promptWidth: false,
        fieldWidth: false,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      };
      this.layoutColRow2 = 'LayoutColumn';
    } else if (constantSubTabs.label === this.definitionGridData?.value?.ResponseValidation?.Name) {
      this.fieldsToShow = {
        promptWidth: true,
        fieldWidth: false,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if (constantSubTabs.set === this.definitionGridData?.value?.ResponseValidation?.Name) {
      this.fieldsToShow = {
        promptWidth: true,
        fieldWidth: true,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      };
    } else {
      this.fieldsToShow = {
        promptWidth: false,
        fieldWidth: false,
        fieldHeight: true,
        layoutRow: false,
        layoutColumn: false,
      };
    }
    this.cdRef.detectChanges();
  }
}
