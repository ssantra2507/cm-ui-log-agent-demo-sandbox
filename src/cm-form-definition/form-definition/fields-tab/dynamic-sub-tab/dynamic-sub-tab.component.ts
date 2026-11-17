import { ChangeDetectorRef, Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { tDynamicColumn } from 'src/cm-model/form-definition';
import { DynamicSubTabTestIds } from './dynamic-sub-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-dynamic-sub-tab',
  templateUrl: './dynamic-sub-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./dynamic-sub-tab.component.scss'],
})
export class DynamicSubTabComponent extends MidasTabPushComponent<FocusCriteriaDefnCriteria> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = DynamicSubTabTestIds;


  @Input() theModel;
  @Input() subTab;
  /** Focus Entry Form */
  public theForm = this.getDefaultFormDefinition();
  public termsModel;
  public tRadioButtonColumns: tDynamicColumn[] = [
    { name: 'Radio Button Label', required: true },
    { name: 'Value', required: true },
    { name: 'Active', required: false },
    { name: 'Group Default', required: false },
  ];
  public tcomputedColumns: tDynamicColumn[] = [
    { name: 'Field', required: false },
    { name: 'Weight', required: false },
  ];
  public tcategoricalColumns: tDynamicColumn[] = [
    { name: 'Low Value', required: true },
    { name: 'High Value', required: false },
    { name: 'Coded Value', required: true },
    { name: 'Display Value', required: false },
  ];
  public selectColumns = [];
  public displayOrderOption = [
    { name: 'Default Dictionary', value: 'Default Dictionary' },
    { name: 'Specified', value: 'Specified' },
  ];
  selectedDisplay;
  selectSubCriteria;
  dictionary: string;
  public showDefaultArea: boolean;
  public tComputedDataModel;
  public fieldHTMLCode;
  public tcategoricalData;
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef, protected fb: FormBuilder) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.mapModel(this.theModel);
  }

  mapModel(model): void {
    switch (this.subTab) {
      case 'Single/Multi-Select':
        this.buildSelectTypeModel(model);
        break;
      case 'Radio Group':
        this.buildRadioModel(model);
        break;
      case 'Text':
        this.buildTextDataModel(model, 'TextValidation');
        break;
      case 'Numeric':
        this.buildTextDataModel(model, 'NumericValidation');
        break;
      case 'Comments':
        this.termsModel = model.SecureComments;
        break;
      case 'Computed':
        this.buildComputedDataModel(model);
        break;
      case 'Line':
        this.buildLineModel(model);
        break;
      case 'HTML':
        this.addControllerToGroup('fieldHTMLCode', model.HTMLCode);
        break;
      case 'Elapsed Days':
        this.buildElapsedDayModel(model);
        break;
      case 'Elapsed Time':
        this.buildElapsedTimeModel(model);
        break;
      case 'Elapsed Combo':
        this.buildElapsedComboModel(model);
        break;
      case 'Image':
        this.addControllerToGroup('imagePath', model.ImageFile);
        break;
      case 'Categorical':
        this.buildCategorycalModel(model);
        break;
      case 'Label':
        this.buildLabelModel(model);
        break;
      case 'Explorer':
        this.buildFDModel(model, 'displayField', 'columnHeader');
        break;
      case 'Lookup':
        this.buildFDModel(model, 'lookupField', 'columnHeader');
        break;
    }
  }

  buildSelectTypeModel(data): void {
    if (data) {
      this.selectedDisplay = data.SubcritDisplayOrder;
      this.dictionary = data.MidicDictionary?.Name;
      this.theForm.get('dictionary').setValue(this.dictionary);
      this.termsModel = data.DictTermsToUse;
      this.selectColumns.push({ name: 'Subcriteria - ' + data.Criteria });
      this.selectSubCriteria = data.SubCriteria;
    }
  }

  buildRadioModel(data): void {
    if (data.RadioGroups) {
      this.selectSubCriteria = data.RadioGroups;
    }
  }

  private buildTextDataModel(data, key): void {
    if (data[key]) {
      this.theForm.get('dictionary').setValue(data[key]?.Name);
      if (data.DefaultAreaCode) {
        this.showDefaultArea = true;
        this.theForm.get('areaCode').setValue(data.DefaultAreaCode);
      }
    }
  }

  private buildLineModel(data): void {
    this.addControllerToGroup('lineColor', data.LineColor?.Name);
    this.addControllerToGroup('lineWidth', data.LineWidth?.Name);
    this.addControllerToGroup('lineAlignment', data.LineAlignment?.Name);
  }

  private buildComputedDataModel(model): void {
    if (model.ComputedFields && model.ComputedFields.length > 0) {
      this.tComputedDataModel = model.ComputedFields;
    }
  }

  private buildElapsedDayModel(model): void {
    this.addControllerToGroup('startDate', model.StartDateField?.Name);
    this.addControllerToGroup('endDate', model.EndDateField?.Name);
  }

  private buildElapsedTimeModel(model): void {
    this.addControllerToGroup('startTime', model.StartTimeField?.Name);
    this.addControllerToGroup('endTime', model.EndTimeField?.Name);
  }

  private buildElapsedComboModel(model): void {
    this.addControllerToGroup('startDateTime', model.StartCombinedDateTimeField?.Name);
    this.addControllerToGroup('endDateTime', model.EndCombinedDateTimeField?.Name);
  }

  private buildCategorycalModel(model): void {
    this.addControllerToGroup('categoricalField', model.CategoricalSourceField?.Name);
    this.tcategoricalData = model.CategoricalFields;
  }

  private buildLabelModel(model): void {
    this.addControllerToGroup('font', model.Font?.Name);
    this.addControllerToGroup('fontStyle', model.FontStyle?.Name);
    this.addControllerToGroup('fontSize', model.FontSize?.Name);
    this.addControllerToGroup('labelColor', model.LabelColor?.Name);
  }
  private buildFDModel(model, field, header): void {
    this.addControllerToGroup(field, model.PatientExplorerDisplayField);
    this.addControllerToGroup(header, model.PatientExplorerColHeader);
  }

  /** getDefaultRDEForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      dictionary: new FormControl(''),
      areaCode: new FormControl(''),
      lineColor: new FormControl(''),
      lineWidth: new FormControl(),
      lineAlignment: new FormControl(),
      fieldHTMLCode: new FormControl(''),
      startDate: new FormControl(''),
      endDate: new FormControl(''),
      startTime: new FormControl(''),
      endTime: new FormControl(''),
      startDateTime: new FormControl(''),
      endDateTime: new FormControl(''),
      imagePath: new FormControl(''),
      categoricalField: new FormControl(),
      displayField: new FormControl(),
      lookupField: new FormControl(),
      columnHeader: new FormControl(),
      labelFont: new FormControl(''),
      labelStyle: new FormControl(''),
      labelSize: new FormControl(''),
      font: new FormControl(''),
      fontStyle: new FormControl(''),
      fontSize: new FormControl(''),
      labelColor: new FormControl(),
    });
  }

  toggleForms(): void {}
}
