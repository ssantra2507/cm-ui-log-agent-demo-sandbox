import { Component, Input, OnInit, Output, EventEmitter, AfterViewInit, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { EncounterModel } from '../../classes/encounter-model';
import { DiagnosisTestIds } from './diagnosis.testids';

/** diagnosis tab component declarator */
@Component({
  standalone: false,
  selector: 'cm-encounter-diagnosis',
  templateUrl: './diagnosis.component.html',
  styleUrls: ['./diagnosis.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
/** CM Encounter Other Component Class Definition */
export class CMEncounterDiagnosisComponent extends MidasTabComponent<EncounterModel> implements OnInit, AfterViewInit {
  readonly testIds: Readonly<Record<string, string>> = DiagnosisTestIds;


  /** presentOnAdmission dictionary array. */
  @Input() presentOnAdmission: DictLookupAndLookupResults;
  /** getting boolean variable for toggle button lable and styling */
  @Input() isDiagnosisTabBtnClicked: boolean;
  /** Output variable for maintain state of viewmor and view less button */
  @Output() viewMoreLessDiagnosisBtnClicked = new EventEmitter<Boolean>();
  /** Default no of rows for Grid */
  public intialNumofRows = 3;
  /** complaintsError holds the complaint error for the complaint multi-text control */
  complaintError = '';
  /** complaint template holds the template for new complaints for the multitext control */
  complaintTemplate = { Complaint: ['', this.customValidators.noInvalidCacheCharacters()] };
  /** diagnostic Order template holds the template for new Diagnostic Orders for the multi dictionary control */
  diagnosticOrdersTemplate = { DiagnosticOrder: [this.emptyDictEntry], DiagnosticOrderName: '' };
  /** diagnosis template */
  diagnosisTemplate = {
    DateOfOnset: '',
    Dx: this.emptyDictEntry,
    DxPrincipal: '',
    PresentOnAdmission: this.emptyDictEntry,
    Status: this.emptyDictEntry,
  };

  /** reusable class from utils */
  public onKeyPress = Utilities.onKeyPress;

  /** form group variable which points to the currently selected form group (Diagnosis form object) */
  currentFormGroup: UntypedFormGroup = null;
  /**variable for length of diagnosis Grid */
  public diagnosisGridLength: number;

  /**
   * Creates an instance of cm encounter diagnosis component.
   */
  constructor(protected modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {
    super(modalService, uiControlComponentService);
  }

  /**Set the initial length of diagnosis grid */
  ngAfterViewInit() {
    this.setDiagnosisGridLength();
  }

  /** getComplaintError returns back the complaint error if it fails validation for the multitext control
   * @param errorName - String indicating the name of the validation error to search for
   * @return string of erroring characters.
   */
  getComplaintError(errorName: string): boolean {
    const fa = this.theForm.get('Complaints') as UntypedFormArray;
    if (fa.hasError(errorName)) {
      this.complaintError = fa.getError(errorName);
      return true;
    } else {
      for (const control of fa.controls) {
        if (control.hasError(errorName)) {
          this.complaintError = fa.getError(errorName);
          return true;
        } else {
          const fg = control as UntypedFormGroup;
          const key = 'Complaint';
          if (fg.controls[key].errors) {
            this.complaintError = fg.controls[key].getError(errorName);
            return true;
          }
        }
      }
    }
    return false;
  }

  /** Method for toggle viewmore and viewless button */
  private toggleViewMoreViewLess(): void {
    this.isDiagnosisTabBtnClicked = !this.isDiagnosisTabBtnClicked;
    this.viewMoreLessDiagnosisBtnClicked.emit(this.isDiagnosisTabBtnClicked);
  }

  /** setting diagnosis grid lengh for viewmore and viewless button */
  private setDiagnosisGridLength(): void {
    const procs = this.theForm.get('Diagnoses') as UntypedFormArray;
    this.diagnosisGridLength = procs.length;
    if (this.isDiagnosisTabBtnClicked && this.diagnosisGridLength === this.intialNumofRows) {
      this.isDiagnosisTabBtnClicked = false;
      this.viewMoreLessDiagnosisBtnClicked.emit(this.isDiagnosisTabBtnClicked);
    }
  }
}
