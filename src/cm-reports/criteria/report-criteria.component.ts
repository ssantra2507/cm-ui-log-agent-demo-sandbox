import { Component, OnInit } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, ReporTrackReportParameter, ReporTrackWebReport, ReportsService } from 'projects/cm-midas-api';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportSelectComponent } from '../select/reportselect.component';

// Data Criteria Template Model
interface dataTemplateModel {
  dataCriteria?: Array<dataParameters>;
}

interface dataParameters {
  text1?: string;
  text2?: string;
  textList?: Array<textList>;
  dictList?: Array<dictList>;
}
interface textList {
  textEntry?: string;
}
interface dictList {
  dictEntry?: DictTerm;
}

// Indicator Criteria Template Model
interface indicatorTemplateModel {
  indCriteria?: Array<indParameters>;
}

interface indParameters {
  StartMonth?: string;
  EndMonth?: string;
  Facilities?: Array<indFacility>;
}

interface indFacility {
  Facility?: DictTerm;
}

/** component declarion for Episode Select Component */
@Component({
  selector: 'cm-report-criteria',
  templateUrl: './report-criteria.component.html',
  styleUrls: ['./report-criteria.component.scss'],
})
export class ReportCriteriaComponent implements OnInit {
  public isReady = new BehaviorSubject<boolean>(false);
  // Empty dict entry of component
  emptyDictEntry = { OID: 0, Code: '', Name: '' };
  // Default dictionary template for multi-dictionary selection form
  dictionaryTemplate = { dictEntry: [''], dictEntryName: [''] };
  /** Other Witness Template is the empty data object needed by the multiple textbox control */
  textTemplate = { textEntry: ['', this.customValidators.noInvalidCacheCharacters()] };
  // Web Report Name
  public reportName: string;
  // Existing Web Report if passed in via reportselect component
  public existingReport: ReporTrackWebReport;
  // Array of ReporTrackReportParameters (passed from reportselect component when launching modal)
  public parameters: Array<ReporTrackReportParameter>;
  // Array of DATA parameters
  public dataParameters: Array<ReporTrackReportParameter>;
  public dataTypes: Array<string> = [];
  // Array of INDICATOR parameters
  public indParameters: Array<ReporTrackReportParameter>;
  // Form Group for Data and Indicator Criteria
  public dataParametersForm: UntypedFormGroup;
  public indParametersForm: UntypedFormGroup;
  // Model Templates for Data and Indicator Criteria
  public dataTemplateModel: dataTemplateModel = {};
  public indicatorTemplateModel: indicatorTemplateModel = {};

  constructor(
    private modalRef: BsModalRef,
    private router: Router,
    private fb: UntypedFormBuilder,
    private customValidators: CMValidators,
    protected helpService: HelpService,
    public modalService: BsModalService,
    private reportService: ReportsService
  ) {
    this.isReady.next(false);
  }

  /** initialize the form */
  async ngOnInit() {
    this.reportName = this.existingReport?.Name;
    // Separate DATA parameters from INDICATOR parameters for displaying on separate tabs
    this.dataParameters = this.parameters.filter((p) => p.ParameterType === 'Data');
    this.indParameters = this.parameters.filter((p) => p.ParameterType === 'Indicator');

    // Create Data Type array to avoid API Calls on validations and form updates
    await this.setDataTypesArray();

    // Define Data Form Group
    this.dataParametersForm = this.fb.group({
      dataCriteria: this.fb.array([]),
    });
    // For each data parameter
    this.dataParameters?.forEach((dataParameter, index) => {
      // Build Form Group
      this.dataCriteria.push(
        this.fb.group({
          value1: [''],
          value2: [''],
          textList: this.fb.array([]),
          dictList: this.fb.array([]),
        })
      );
      // Update Validators Dynamically per Data Type
      this.updateDataValidators(dataParameter, index);

      // Setup Placeholders for List Values
      let tIndex = 0;
      do {
        let list = this.dataCriteria?.at(index)?.get('textList') as UntypedFormArray;
        list.push(this.fb.group(this.textTemplate));
        tIndex++;
      } while (tIndex < dataParameter?.PredicateValues?.length);

      let dIndex = 0;
      do {
        let list = this.dataCriteria?.at(index)?.get('dictList') as UntypedFormArray;
        list.push(this.fb.group(this.dictionaryTemplate));
        dIndex++;
      } while (dIndex < dataParameter?.PredicateValues?.length);
    });

    // Define Indicator(s) Form Group
    this.indParametersForm = this.fb.group({
      indCriteria: this.fb.array([]),
    });
    // For each indicator parameter
    this.indParameters?.forEach((indParameter, index) => {
      // Build Form Group
      this.indCriteria.push(
        this.fb.group({
          StartMonth: ['', [Validators.required, this.customValidators.monthYearValidator()]],
          EndMonth: ['', [Validators.required, this.customValidators.monthYearValidator()]],
          AllFacilities: indParameter.IndAllFacilities,
          Facilities: this.fb.array([], this.customValidators.multiDictionaryRequiredValidator('dictEntry')),
        })
      );
      //Setup Placeholders for Facilities
      let facilityIndex = 0;
      do {
        let facilities = this.indCriteria?.at(index)?.get('Facilities') as UntypedFormArray;
        facilities.push(this.fb.group(this.dictionaryTemplate));
        facilityIndex++;
      } while (facilityIndex < indParameter?.IndicatorFacilities?.length);
    });

    // Flag to alert template data is available
    this.isReady.next(true);
  }

  get dataCriteria(): UntypedFormArray {
    return this.dataParametersForm.get('dataCriteria') as UntypedFormArray;
  }

  get indCriteria(): UntypedFormArray {
    return this.indParametersForm.get('indCriteria') as UntypedFormArray;
  }

  /** Returns active form group for facilities array within indicator criteria
   * @param index is the index of the indicator criteria array
   * @return active indicator criteria form group
   */
  getCurrentIndicatorFormGroup(index: number): UntypedFormGroup {
    return this.indCriteria.at(index) as UntypedFormGroup;
  }

  /** Returns active form group for facilities array within indicator criteria
   * @param index is the index of the indicator criteria array
   * @return active indicator criteria form group
   */
  getCurrentDataFormGroup(index: number): UntypedFormGroup {
    return this.dataCriteria.at(index) as UntypedFormGroup;
  }

  /** Updates form validations by condition
   * @param param is the report parameter
   * @param index is the index within the data parameters form
   */
  updateDataValidators(param: ReporTrackReportParameter, index: number) {
    // Dates are always mandatory
    if (this.isDateField(index)) {
      this.dataCriteria
        ?.at(index)
        .get('value1')
        .setValidators([Validators.required, this.customValidators.dateSyntaxValidator()]);
      // Between
      if (param.Operator.includes('Between')) {
        this.dataCriteria
          ?.at(index)
          .get('value2')
          .setValidators([
            Validators.required,
            this.customValidators.dateSyntaxValidator(),
            this.customValidators.notBeforeOtherDateValidator('value1'),
          ]);
      }
      // List
      if (param.Operator.includes('InList')) {
        this.dataCriteria
          ?.at(index)
          .get('textList')
          .setValidators([Validators.required, this.customValidators.dateSyntaxValidator()]);
      }
      this.dataCriteria?.at(index).updateValueAndValidity();
    }
    // Facility is always mandatory
    if (this.isDictionaryField(param) && this.getDictionary(param) === 'Facility') {
      // Single
      if (!param.Operator.includes('InList')) {
        this.dataCriteria?.at(index).get('value1').setValidators([Validators.required]);
      }
      // Between
      if (param.Operator.includes('Between')) {
        this.dataCriteria
          ?.at(index)
          .get('value2')
          .setValidators([Validators.required, this.customValidators.dateSyntaxValidator()]);
      }
      // List
      if (param.Operator.includes('InList')) {
        this.dataCriteria?.at(index).get('dictList').setValidators([Validators.required]);
      }
      this.dataParametersForm.updateValueAndValidity();
    }
  }

  /** Asynchronous call to build data types array before loading HTML Template */
  public async setDataTypesArray() {
    await Promise.all(
      this.dataParameters.map(async (param: ReporTrackReportParameter, index: number) => {
        const fullyQualifiedFieldName = param?.DataSourceFields[0];
        const dataType = await this.reportService.getReporTrackDataSourceField(fullyQualifiedFieldName).toPromise();
        this.dataTypes[index] = dataType.SQLDataType;
      })
    );
  }

  /** Returns data type associated to parameter
   * @param index is the index of the data criteria array
   * @return string of data type
   */
  public getDataType(index: number): string {
    return this.dataTypes[index];
  }

  /** Checks if data parameter criteria is tied to date
   * @param index is the index of the data criteria array
   * @return boolean whether or not criteria is tied to date
   */
  public isDateField(index: number): boolean {
    return this.dataTypes[index] === 'FILEMANDATE' ? true : false;
  }

  /** Checks if data parameter criteria is tied to dictionary
   * @param param is the report parameter
   * @return boolean whether or not criteria is tied to dictionary
   */
  public isDictionaryField(param: ReporTrackReportParameter): boolean {
    return param.DataSourceFields?.length > 1 ? true : false;
  }

  /** Returns dictionary associated to parameter
   * @param param is the report parameter
   * @return dictionary
   */
  public getDictionary(param: ReporTrackReportParameter): string {
    return param?.DataSourceFields[1].split('.')[1];
  }

  /** Toggles 'IndAllFacilities' parameter value for indicator criteria
   * @param index is the index of the indicator criteria array
   */
  public toggleIndAllFacilities(index: number) {
    this.indParameters[index].IndAllFacilities = !this.indParameters[index].IndAllFacilities;

    // @TLB-symplr TODO: The below deletes the facility values, but not the rows in form
    //        Maybe that is okay?  Depends on how product wants to design this.
    //        Either way, needs to be addressed if moving forward
    /*
    if (this.indParameters[index].IndAllFacilities) {
      this.indCriteria.at(index).get('Facilities').reset();
    }
    */
  }

  /** Opens web report viewer */
  public openReportViewer(): void {
    this.modalRef.hide();

    // Update Data Parameters
    this.dataParameters?.forEach((dataParameter, index) => {
      const value1 = this.dataCriteria?.at(index).get('value1').value;
      const value2 = this.dataCriteria?.at(index).get('value2').value;
      const textList = this.dataCriteria?.at(index).get('textList').value;
      const dictList = this.dataCriteria?.at(index).get('dictList').value;

      // Update PredicateValues for generic values
      if (value1 !== '') {
        if (value1?.OID) {
          this.dataParameters[index].PredicateValues[0] = value1;
        } else {
          this.dataParameters[index].PredicateValues[0].Name = value1;
        }
      }
      if (value2 !== '') {
        if (value2?.OID) {
          this.dataParameters[index].PredicateValues[1] = value2;
        } else {
          this.dataParameters[index].PredicateValues[1].Name = value2;
        }
      }

      // Update PredicateValues for text lists
      if (textList.length > 1) {
        textList.forEach((t) => {
          if (t.textEntry) {
            if (!this.dataParameters[index].PredicateValues) {
              this.dataParameters[index].PredicateValues = [];
            }
            this.dataParameters[index].PredicateValues.push({ OID: 0, Name: t.textEntry });
          }
        });
      }

      // Update Predicate Values for dictionary lists
      if (dictList.length > 1) {
        dictList.forEach((d) => {
          if (d.dictEntry?.OID) {
            if (!this.dataParameters[index].PredicateValues) {
              this.dataParameters[index].PredicateValues = [];
            }
            this.dataParameters[index].PredicateValues.push(d.dictEntry);
          }
        });
      }
    });

    // Update INDICATOR Parameters
    this.indParameters?.forEach((indParameter, index) => {
      const startMonth = this.indCriteria?.at(index).get('StartMonth').value;
      const endMonth = this.indCriteria?.at(index).get('EndMonth').value;
      const allFacilities = this.indCriteria?.at(index).get('AllFacilities').value;
      const facilities = this.indCriteria?.at(index).get('Facilities').value;
      this.indParameters[index].PredicateValues = [];
      this.indParameters[index].PredicateValues.push({ OID: 0, Name: startMonth });
      this.indParameters[index].PredicateValues.push({ OID: 0, Name: endMonth });
      if (!allFacilities) {
        this.indParameters[index].IndicatorFacilities = [];
        facilities.forEach((facility) => {
          if (facility.dictEntry?.OID) {
            this.indParameters[index].IndicatorFacilities.push(facility.dictEntry);
          }
        });
      }
    });

    // @TLB-symplr TO DO: Determine how to properly define non-mandatory parameters where no input entered
    //  If no input is provided it should be treated like REMOVING the criteria
    //  However, first attempts at simply removing the parameter caused viewer to err
    // e.g. this.dataParameters.splice(1, 1);

    // Merge DATA and INDICATOR Parameters
    const mergedParameters = [...this.dataParameters, ...this.indParameters];
    // Launch Report Viewer
    this.router.navigate([`/reports/viewer/${this.existingReport.OID}`], {
      state: { parameters: mergedParameters },
    });
  }

  /**  closes the form without saving and direct user back to report selection  */
  public close(): void {
    this.modalRef.hide();
    const modalOptions = Utilities.getModalOptions<ReportSelectComponent>({ readonly: true }, 'select-report-modal');
    this.modalService.show(ReportSelectComponent, modalOptions);
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
