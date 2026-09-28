import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictLookupResults } from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { EncounterModel } from '../../classes/encounter-model';
import { ProceduresDrgsTestIds } from './procedures-drgs.testids';

/** component declaration */
@Component({
  standalone: false,
  selector: 'cm-encounter-procedures-drgs',
  templateUrl: './procedures-drgs.component.html',
  styleUrls: ['./procedures-drgs.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Procedures / DRGs component will control the tab on the Encounter Entry form for the Outpatient Procedures and DRGs */
export class ProceduresDrgsComponent
  extends MidasTabComponent<EncounterModel>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = ProceduresDrgsTestIds;


  /** APC data object to be used in the dictionary controls */
  @Input() APC: DictLookupResults;
  /** Input variable for Getting boolean value for toggle viewmore and viewless */
  @Input() isProceduresTabBtnClicked: boolean;
  /** Toggle Expand/Collapse dependent fields */
  @Input() isProceduresDependentGridExpanded: boolean;
  /** Maintain the status of expand/collapse dependent fields */
  @Output() proceduresGridDependentClicked = new EventEmitter<boolean>();
  /** Output variable for maintained state of the button */
  @Output() viewMoreLessProcedureBtnClicked = new EventEmitter<Boolean>();
  /** subscription for changes to any referral, used to manage enabled and disabled state for form fields in the dependent grid */
  changesSub: Subscription;
  /** Default no of rows for Grid */
  public defaultNoOfRows = 4;
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** Default number of rows for grid */
  public defaultInitialNumofRows = 4;
  /** variable for length of Procedure's Grid */
  public procedureGridLength: number;

  /** CPT Modifiers Template is the template used for an empty cpt modifier.  Required for the multiselect */
  cptModifiersTemplate = { CPTModifier: [{ OID: 0, Name: '', Code: '' }], CPTModifierName: '' };

  /** APCTemplate is the template used for an empty APC.  Required for the multiselect */
  APCTemplate = { APC: [{ OID: 0, Name: '', Code: '' }], APCName: '' };

  /** Referrals Template is the template to be used for a new Referral */
  procedureTemplate = {
    AnesthesiaRisk: { OID: 0, Name: '', Code: '' },
    AnesthesiaType: { OID: 0, Name: '', Code: '' },
    Anesthesiologist: { OID: 0, Name: '', Code: '' },
    DateOfProcedure: '',
    Procedure: [{ OID: 0, Name: '', Code: '' }, [this.customValidators.conditionallyRequired(['ProcedureProvider'])]],
    ProcedureProvider: { OID: 0, Name: '', Code: '' },
    ProcPrincipal: '',
    SourceOfProcedure: '',
    SurgeryLink: { OID: 0, Name: '', Code: '' },
    SurgicalClass: { OID: 0, Name: '', Code: '' },
    CPTModifierDetails: [
      [{ CPTModifier: { OID: 0, Name: '', Code: '' } }],
      this.customValidators.noDuplicateValidator('CPTModifier'),
    ],
  };

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   * @param cdRef - ChangeDetectorRef, provides change detection functionality
   */
  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, uiControlComponentService);
  }

  /** get Row Detail Label will set the label for the dependent grid. */
  getRowDetailLabel(item: UntypedFormGroup) {
    const proc = item.get('Procedure');
    if (proc) {
      if (proc.value) {
        if (proc.value.Name) {
          return 'Details for ' + proc.value.Name;
        }
      }
    }
    return 'Details for ...';
  }

  /** Initialization routine for the Referrals tab class */
  ngOnInit() {
    this.setCurrentRow(0);
  }
  /**Set the initial length of procedure's grid */
  ngAfterViewInit() {
    this.setProcedureGridlength();
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {}

  /** GetContextDate returns the context date for a DRG
   * @return Date of Encounter end or current date in MM/DD/YYYY format
   */
  getContextDate(): string {
    return this.theForm.get('EndDate').value
      ? (this.theForm.get('EndDate').value as string)
      : moment().format('MM/DD/YYYY');
  }

  /** getPayer returns the payer for a DRG
   * @return 0 or PrincipalPayer
   */
  getPayer() {
    return this.theForm.get('PrincipalPayer').value ? (this.theForm.get('PrincipalPayer').value.OID as number) : 0;
  }

  /** onFollowUpDateChange Encounter Startdate event
   * should trigger follow up
   *
   */
  onFollowUpDateChange() {
    const followUp = this.theForm.parent.get('GeneralTab').get('StartDate');
    this.onDateChange(followUp);
  }

  /** Method for toggle viewmore and viewless button */
  private toggleViewMoreViewLess(): void {
    this.isProceduresTabBtnClicked = !this.isProceduresTabBtnClicked;
    this.viewMoreLessProcedureBtnClicked.emit(this.isProceduresTabBtnClicked);
  }

  /** setting procedure grid lengh for viewmore and viewless button */
  private setProcedureGridlength(): void {
    const procs = this.theForm.get('Procedures') as UntypedFormArray;
    this.procedureGridLength = procs.length;
    if (this.isProceduresTabBtnClicked && this.procedureGridLength === this.defaultNoOfRows) {
      this.isProceduresTabBtnClicked = false;
      this.viewMoreLessProcedureBtnClicked.emit(this.isProceduresTabBtnClicked);
    }
    this.defaultNoOfRows = this.getResizeInitialRows(
      this.isProceduresDependentGridExpanded,
      this.defaultInitialNumofRows,
      this.procedureGridLength
    );
  }

  /** Toggle Expand/Collapse Button */
  private toggleExpandCollapseBtn(): void {
    this.isProceduresDependentGridExpanded = !this.isProceduresDependentGridExpanded;
    this.proceduresGridDependentClicked.emit(this.isProceduresDependentGridExpanded);
  }

  /** get the CPT Modifier Field Data */
  private getCptModifierFieldData(): string {
    const fa = this.getControls(this.theForm, 'Procedures');
    const fg = fa[this.currentRow] as UntypedFormGroup;
    return fg.get('CPTModifierDetails').value[0].CPTModifier.Name as string;
  }
}
