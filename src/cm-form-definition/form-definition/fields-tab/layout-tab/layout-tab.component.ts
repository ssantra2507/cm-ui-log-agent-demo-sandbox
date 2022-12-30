import { ChangeDetectorRef, Component, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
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
        'CATAGORICAL',
        'CATEGORICAL',
        'CHECKBOX',
        'COMBINED DATE/TIME',
        'COMPUTED',
        'DATE',
        'DROP DOWN SINGLE SELECT',
        'ELAPSED COMBINED DAYS/TIME',
        'ELAPSED DAYS',
        'ELAPSED TIME',
        'GROUP',
        'NUMERIC',
        'RADIO GROUP',
        'SELECT SINGLE',
        'SPACE',
        'TEXT',
        'TIME',
        'YES/NO',
        'YES/NO/BLANK',
        'YES/NO/NA/BLANK',
        'YES/NO/UNKNOWN',
        'YES/NO/UNKNOWN/BLANK',
      ].includes(this.theModel.ResponseValidation.Name)
    ) {
      this.fieldsToShow = {
        promptWidth: this.theModel.ResponseValidation.Name === 'SPACE' ? false : true,
        fieldWidth: true,
        fieldHeight: this.theModel.ResponseValidation.Name === 'SPACE' ? true : false,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if (
      ['COMMENTS', 'GRID', 'SELECT MULTIPLE', 'WORD PROCESSING', 'MULTI-TEXT'].includes(
        this.theModel.ResponseValidation.Name
      )
    ) {
      this.fieldsToShow = {
        promptWidth: true,
        fieldWidth: true,
        fieldHeight: true,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if (['HTML CODE', 'IMAGE'].includes(this.theModel.ResponseValidation.Name)) {
      this.fieldsToShow = {
        promptWidth: false,
        fieldWidth: false,
        fieldHeight: false,
        layoutRow: true,
        layoutColumn: true,
      };
    } else if ('LABEL' === this.theModel.ResponseValidation.Name) {
      this.fieldsToShow = {
        promptWidth: true,
        fieldWidth: false,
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
