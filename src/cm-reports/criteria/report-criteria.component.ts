import { Component, OnInit } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, ReporTrackReportParameter, ReporTrackWebReport } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportSelectComponent } from '../select/reportselect.component';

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
  /** Empty dict entry of encounter component */
  emptyDictEntry = { OID: 0, Code: '', Name: '' };
  facilityTemplate = { Facility: [''], FacilityName: [''] };
  // Web Report Name
  public reportName: string;
  // Existing Web Report if passed in via reportselect component
  public existingReport: ReporTrackWebReport;
  // Array of ReporTrackReportParameters (passed from reportselect component when launching modal)
  public parameters: Array<ReporTrackReportParameter>;
  // Array of DATA parameters
  public dataParameters: Array<ReporTrackReportParameter>;
  // Array of INDICATOR parameters
  public indParameters: Array<ReporTrackReportParameter>;
  // Form Array for Indicators
  public indParametersForm: FormGroup;

  // TESTING SINGLE INDICATOR FORM TEMPLATE
  public indicatorTemplateForm: FormGroup;
  public indicatorTemplateModel: indicatorTemplateModel = {};

  /** form group variable which points to the currently selected form group (Referral form object) */
  currentFormGroup: FormGroup = null;

  constructor(
    private modalRef: BsModalRef,
    private router: Router,
    private fb: FormBuilder,
    private customValidators: CMValidators,
    protected helpService: HelpService,
    public modalService: BsModalService
  ) {
    this.indicatorTemplateForm = this.getDefaultIndicatorTemplateForm();
  }

  /** initialize the form */
  ngOnInit(): void {
    this.reportName = this.existingReport?.Name;
    // Separate DATA parameters from INDICATOR parameters for displaying on separate tabs
    this.dataParameters = this.parameters.filter((p) => p.ParameterType === 'Data');
    this.indParameters = this.parameters.filter((p) => p.ParameterType === 'Indicator');

    /* TESTING Indicator Multiple */
    // Define Indicator(s) Form Group
    this.indParametersForm = this.fb.group({
      indCriteria: this.fb.array([]),
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    for (let p of this.indParameters) {
      // Initialize Facilities array ???
      p.IndicatorFacilities = [];
      p.IndicatorFacilities.push(this.emptyDictEntry);
      // Build Form Group
      this.indCriteria.push(
        this.fb.group({
          StartMonth: [''],
          EndMonth: [''],
          Facilities: this.fb.array([
            this.fb.group({
              Facility: this.emptyDictEntry,
            }),
          ]),
        })
      );
    }
    this.setCurrentRow(0);
    console.log();
  }

  get indCriteria(): FormArray {
    return this.indParametersForm.get('indCriteria') as FormArray;
  }

  /** getControls gets the list of controls on a dynamic form
   * @param form is the form object being investigated.
   * @param fieldName is the name of the field being searched for
   * @return the controls in the form array
   */
  getControls(form, fieldName): AbstractControl[] {
    const fa = form?.get(fieldName) as FormArray;
    if (fa) {
      return fa.controls;
    }
    return;
  }

  /** sets the current row for the Indicators Array */
  setCurrentRow(index) {
    const fa = this.getControls(this.indParametersForm, 'indCriteria');
    this.currentFormGroup = fa[index] as FormGroup;
    this.setCriteriaArray();
  }

  /** set criteria array */
  setCriteriaArray() {
    const fa = this.indParametersForm.get('indCriteria') as FormArray;
    const criteria = fa.value;
    this.indicatorTemplateModel.indCriteria = criteria;
  }

  private getDefaultIndicatorTemplateForm(): FormGroup {
    return this.fb.group({
      StartMonth: [''],
      EndMonth: [''],
      Facilities: this.fb.array([
        this.fb.group({
          Facility: this.emptyDictEntry,
        }),
      ]),
    });
  }

  public toggleIndAllFacilities(index: number) {
    this.indParameters[index].IndAllFacilities = !this.indParameters[index].IndAllFacilities;
  }

  /** Opens web report viewer */
  public openReportViewer(): void {
    this.modalRef.hide();

    // Update INDICATOR Parameters, if applicable
    //  These need to be inserted into parameters[] array manually since the properties do not exist by default

    // TO DO: Determine how to properly define non-mandatory parameters where no input entered
    //  If no input is provided it should be treated like REMOVING the criteria
    //  However, first attempts at simply removing the parameter caused viewer to err

    // Launch Report Viewer
    this.router.navigate([`/reports/viewer/${this.existingReport.OID}`], {
      state: { parameters: this.parameters },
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
