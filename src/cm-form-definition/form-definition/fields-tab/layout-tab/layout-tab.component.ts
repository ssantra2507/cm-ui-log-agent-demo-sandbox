import { ChangeDetectorRef, Component, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { constantSubTabs } from 'src/cm-core/classes/constant';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-layout-tab',
  templateUrl: './layout-tab.component.html',
  styleUrls: ['./layout-tab.component.scss'],
})
export class LayoutTabComponent extends MidasTabPushComponent<FocusCriteriaDefnCriteria> implements OnInit, OnChanges {
  fieldsToShow = {
    promptWidth: false,
    fieldWidth: false,
    fieldHeight: false,
    layoutRow: false,
    layoutColumn: false,
  };
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel && this.theModel) {
      this.addControllerToGroup('promptWidth', this.theModel.PromptWidth);
      this.addControllerToGroup('fieldWidth', this.theModel.FieldWidth);
      this.addControllerToGroup('fieldHeight', this.theModel.FieldHeight);
      this.addControllerToGroup('layoutRow', this.theModel.LayoutRow);
      this.addControllerToGroup('layoutColumn', this.theModel.LayoutColumn);
      this.checkFieldsToShow();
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
      ].includes(this.theModel.ResponseValidation.Name)
    ) {
      this.fieldsToShow = {
        promptWidth: this.theModel.ResponseValidation.Name === constantSubTabs.space ? false : true,
        fieldWidth: true,
        fieldHeight: this.theModel.ResponseValidation.Name === constantSubTabs.space ? true : false,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if (
      [
        constantSubTabs.comments,
        constantSubTabs.grid,
        constantSubTabs.selectMultiple,
        constantSubTabs.wordProcessing,
        constantSubTabs.multiText,
      ].includes(this.theModel.ResponseValidation.Name)
    ) {
      this.fieldsToShow = {
        promptWidth: true,
        fieldWidth: true,
        fieldHeight: true,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if ([constantSubTabs.htmlCode, constantSubTabs.image].includes(this.theModel.ResponseValidation.Name)) {
      this.fieldsToShow = {
        promptWidth: false,
        fieldWidth: false,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if (constantSubTabs.label === this.theModel.ResponseValidation.Name) {
      this.fieldsToShow = {
        promptWidth: true,
        fieldWidth: false,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if (constantSubTabs.set === this.theModel.ResponseValidation.Name) {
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
