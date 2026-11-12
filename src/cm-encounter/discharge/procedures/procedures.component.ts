import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import _cloneDeep from 'lodash/cloneDeep';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictTerm, EncounterProceduresCPTModifiers } from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { EncounterModel } from '../../classes/encounter-model';
import { ProceduresTestIds } from './procedures.testids';

/** component declaration for discharge procedures */
@Component({
  standalone: false,
  selector: 'cm-encounter-discharge-procedures',
  templateUrl: './procedures.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./procedures.component.scss'],
})

/** class definition for the Procedures Component which contains all functionality for the Procedures tab on the Discharge Event Form */
export class DischargeProceduresComponent
  extends MidasTabComponent<EncounterModel>
  implements OnInit, OnChanges, AfterViewInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = ProceduresTestIds;


  /** anesthesiaTypes data object to be used in the dictionary controls */
  @Input() anesthesiaTypes: DictLookupAndLookupResults;
  /** anesthesiaRisks data object to be used in the dictionary controls */
  @Input() anesthesiaRisks: DictLookupAndLookupResults;
  /** surgicalClasses data object to be used in the dictionary controls */
  @Input() surgicalClasses: DictLookupAndLookupResults;
  /** isProceduresTabBtnClicked button clicked or not */
  @Input() isProceduresTabBtnClicked: boolean;
  /** get the view more or less button status */
  @Output() viewMoreLessProceduresBtnClicked = new EventEmitter<Boolean>();
  /** toggle Expand/Collapse dependent fields */
  @Input() isProcedureDependentGridExpanded: boolean;
  /** emit the status of expand/collapse dependent fields */
  @Output() proceduresDependentGridClicked = new EventEmitter<boolean>();

  /** display view more button for procedure grid using Length */
  public procedureGridLength: number;
  /** form group variable which points to the currently selected form group (Procedure form object) */
  currentFormGroup: UntypedFormGroup = null;
  /** Procedure Error Message for the main grid validation */
  procedureErrorMessage = null;
  /** subscription for changes to any referral, used to manage enabled and disabled state for form fields in the dependent grid */
  changesSub: Subscription;
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** CPT Modifiers Template is the template used for an empty cpt modifier.  Required for the multiselect */
  cptModifiersTemplate = { CPTModifier: [{ OID: 0, Name: '', Code: '' }], CPTModifierName: '' };
  /** ConsultantsTemplate is the template used for an empty Consultants.  Required for the multiselect */
  consultantsTemplate = { Consultant: [{ OID: 0, Name: '', Code: '' }], ConsultantName: '' };
  /** Default number of rows for grid */
  public intialNumofRows = 4;
  /** Default number of rows for grid */
  public defaultInitialNumofRows = 4;

  /** Referrals Template is the template to be used for a new Referral */
  procedureTemplate = {
    AnesthesiaRisk: { OID: 0, Name: '', Code: '' },
    AnesthesiaType: { OID: 0, Name: '', Code: '' },
    Anesthesiologist: { OID: 0, Name: '', Code: '' },
    DateOfProcedure: ['', [this.customValidators.dateSyntaxValidator()]],
    Procedure: [{ OID: 0, Name: '', Code: '' }, this.customValidators.conditionallyRequired()],
    ProcedureProvider: { OID: 0, Name: '', Code: '' },
    ProcPrincipal: '',
    SourceOfProcedure: { value: '', disabled: true },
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
    const prov = item.get('ProcedureProvider');
    const date = item.get('DateOfProcedure');
    this.currentFormGroup = item;

    let label = '';
    if (proc || prov || date) {
      if (proc.value?.Code) {
        label = proc.value.Code;
      }
      if (label !== '' && (prov.value?.Name || date.value)) {
        label = label + ' -';
      }
      if (prov.value?.Name && label === '') {
        label = prov.value.Name;
      } else if (prov.value?.Name && label !== '') {
        label = label + ' ' + prov.value.Name;
      }
      if (date.value && label === '') {
        label = date.value;
      } else if (date.value && label !== '') {
        label = label + ' ' + date.value;
      }
      if (label !== '') {
        return `Details for ${label}`;
      }
    }
    return 'Details for ...';
  }

  /** Initialization routine for the Referrals tab class */
  ngOnInit() {
    this.setCurrentRow(0);
  }

  /** Used to detect invalid form submission */
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.submittedInvalid) {
      const fa = this.getControls(this.theForm, 'Procedures');
      const item = fa[0] as UntypedFormGroup;
      this.errorCheck(item, this.procedureTemplate);
    }
    if (changes?.isInquiry) {
      this.manageDisabledDGridControls();
    }
    if (changes?.isLoading?.previousValue === true && changes.isLoading.currentValue === false) {
      this.manageDisabledDGridControls();
    }
  }

  /** subscribing to the add or delete items subject to set the length of the grid   */
  ngAfterViewInit() {
    this.subSink.sink = this.getAddOrDeleteItems().subscribe(() => this.setProceduresBtnClicked());
  }

  /** sets the current row
   * @param index is the row index
   */
  setCurrentRow(index) {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'Procedures');
    this.currentFormGroup = fa[index] as UntypedFormGroup;
    this.manageDisabledDGridControls();
    if (!this.isInquiry) {
      this.setCPTModifierArray();
    }
  }

  /** set CPT Modifier array */
  private setCPTModifierArray(): void {
    const fa = this.theForm.get('Procedures') as UntypedFormArray;
    this.theModel.Procedures = fa.value;
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    super.ngOnInit();
  }

  public localPasteItem(index: number, item: UntypedFormGroup, itemName: string, itemTemplate): void {
    const fc = this.clipboard[itemName] as UntypedFormControl;

    const fb = new UntypedFormBuilder();

    let details = _cloneDeep(fc.value).CPTModifierDetails as Array<EncounterProceduresCPTModifiers>;

    let pasteItem = fb.group({
      ..._cloneDeep(fc.value),
      CPTModifierDetails: fb.array([]),
    });

    (item.controls.CPTModifierDetails as UntypedFormArray).clear();

    item.patchValue(pasteItem.value);

    for (let detail of details) {
      (item.controls.CPTModifierDetails as UntypedFormArray).push(fb.group(detail));
    }

    this.fillLastItem(item, itemTemplate);

    super.setCurrentRow(index + 1, this.defaultGridName);
  }

  /** manages the dependent grid disabled state.  When a field value changes in the current form group, we check if the
   * entire group as a whole has a value and if not then we disable the dependent grid.
   */
  manageDisabledDGridControls() {
    if (this.currentFormGroup) {
      const dgridActive: boolean = this.hasValue(this.currentFormGroup) && !this.isInquiry;

      this.disableControl(this.currentFormGroup.get('AnesthesiaRisk') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('AnesthesiaType') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('Anesthesiologist') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('SurgicalClass') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('CPTModifierDetails') as UntypedFormControl, dgridActive);
    }
  }
  public clearErrorMsg(): void {
    this.procedureErrorMessage = '';
  }
  /** error Check for Diagnosis Data */
  errorCheck(item: UntypedFormGroup, itemTemplate) {
    item.updateValueAndValidity();
    item.get('Procedure').updateValueAndValidity();
    this.manageDisabledDGridControls();

    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('Procedures') as UntypedFormArray;
    this.procedureGridLength = ref.length;
    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('Procedure').hasError('conditionallyRequired') && this.submittedInvalid) {
        refmsg = 'Procedure is required when the row has data';
        break;
      }

      const dateOfProcedure = ref.controls[i].get('DateOfProcedure');
      if (this.hasError(dateOfProcedure)) {
        refmsg = this.validationError(dateOfProcedure) as string;
        break;
      }
    }
    this.procedureErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
  }

  /** changes the procedure name value to the abbreviated procedure name to match .net */
  public procedureChanged(item): void {
    if (item.get('Procedure')?.value?.OID) {
      const procedure: DictTerm = item.get('Procedure').value;
      if (!procedure.Name?.startsWith(procedure.Code)) {
        item
          .get('Procedure')
          .setValue({ OID: procedure.OID, Code: procedure.Code, Name: `${procedure.Code} ${procedure.Name}` });
      }
    }
  }
  /**
   * returns CPT Modifiers Template
   */
  getCptModifiersTemplate() {
    return { ...this.cptModifiersTemplate };
  }

  /** setting Procedures grid length for view more less button */
  public setProceduresBtnClicked(): void {
    const ref: UntypedFormArray = this.theForm.get('Procedures') as UntypedFormArray;
    this.procedureGridLength = ref.length;
    if (this.isProceduresTabBtnClicked && this.procedureGridLength === this.intialNumofRows) {
      this.isProceduresTabBtnClicked = false;
      this.viewMoreLessProceduresBtnClicked.emit(this.isProceduresTabBtnClicked);
    }
    this.intialNumofRows = this.getResizeInitialRows(
      this.isProcedureDependentGridExpanded,
      this.defaultInitialNumofRows,
      this.procedureGridLength
    );
  }

  /** view more or less button toggle */
  public toggleProceduresBtnClicked(): void {
    this.isProceduresTabBtnClicked = !this.isProceduresTabBtnClicked;
    this.viewMoreLessProceduresBtnClicked.emit(this.isProceduresTabBtnClicked);
  }

  /** Toggle Expand/Collapse Button */
  public toggleExpandCollapseBtn(): void {
    this.isProcedureDependentGridExpanded = !this.isProcedureDependentGridExpanded;
    this.proceduresDependentGridClicked.emit(this.isProcedureDependentGridExpanded);
    this.intialNumofRows = this.getResizeInitialRows(
      this.isProcedureDependentGridExpanded,
      this.defaultInitialNumofRows,
      this.procedureGridLength
    );
  }

  /** get the anesthesiologist Field Data */
  public getAnesthesiologistFieldData(): string {
    return this.currentFormGroup.get('Anesthesiologist')?.value?.Name as string;
  }
}
