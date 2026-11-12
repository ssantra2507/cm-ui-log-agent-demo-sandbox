import {
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  AfterViewInit,
  EventEmitter,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Subscription } from 'rxjs';
import { EncounterModel } from '../../classes/encounter-model';
import { ChangesTestIds } from './changes.testids';

/** component declaration for discharge changes */
@Component({
  standalone: false,
  selector: 'cm-encounter-discharge-changes',
  templateUrl: './changes.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./changes.component.scss'],
})
/** class definition for the Changes Component which contains all functionality for the Changes tab on the Discharge Event Form */
export class DischargeChangesComponent
  extends MidasTabComponent<EncounterModel>
  implements OnInit, AfterViewInit, OnChanges, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = ChangesTestIds;


  /** costCenters data object to be used in the dictionary controls */
  @Input() costCenters: DictLookupAndLookupResults;
  /** Charges Template is the template to be used for a new Referral */
  @Input() chargesTemplate = {};
  /** isChangesTabBtnClicked button clicked or not */
  @Input() isChangesTabBtnClicked: boolean;
  /** get the view more or less button status */
  @Output() viewMoreLessChangesBtnClicked = new EventEmitter<Boolean>();
  /** display view more button for changes grid using Length */
  public changesGridLength: number;
  /** Charges Error Message for the main grid validation */
  chargesErrorMessage = null;
  /** subscription for changes to any referral, used to manage enabled and disabled state for form fields in the dependent grid */
  changesSub: Subscription;
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** Default number of rows for grid */
  public intialNumofRows = 3;

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   * @param cdRef - ChangeDetectorRef, provides change detection functionality
   */
  constructor(protected modalService: BsModalService, private cdRef: ChangeDetectorRef) {
    super(modalService);
  }

  /** Initialization routine for the Referrals tab class */
  ngOnInit() {}

  /** subscribing to the add or delete items subject to set the length of the grid */
  ngAfterViewInit() {
    this.subSink.sink = this.getAddOrDeleteItems().subscribe(() => this.setChangesGridLength());
  }

  /** Used to detect invalid form submission */
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.isLoading?.previousValue === true && changes.isLoading.currentValue === false) {
      setTimeout(() => {
        if (this.theForm?.get('CostCenters')) {
          const fa = this.getControls(this.theForm, 'CostCenters');
          const item = fa[0] as UntypedFormGroup;
          this.errorCheck(item, this.chargesTemplate);
        }
      }, 10);
    }
    if (changes?.submittedInvalid) {
      const fa = this.getControls(this.theForm, 'CostCenters');
      const item = fa[0] as UntypedFormGroup;
      this.errorCheck(item, this.chargesTemplate);
    }
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  public clearErrorMsg(): void {
    this.chargesErrorMessage = '';
  }

  /** error Check for Diagnosis Data */
  errorCheck(item: UntypedFormGroup, itemTemplate) {
    item.updateValueAndValidity();
    item.get('CostCenter').updateValueAndValidity();

    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('CostCenters') as UntypedFormArray;
    this.changesGridLength = ref.length;
    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('CostCenter').hasError('conditionallyRequired') && this.submittedInvalid) {
        refmsg = 'Cost Center is required when the row has data';
        break;
      }
      if (this.hasError(ref.controls[i].get('CostCenterAmount'))) {
        refmsg = this.validationError(ref.controls[i].get('CostCenterAmount')) as string;
        break;
      }
    }
    this.chargesErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
  }

  /** setting changes grid length for view more less button */
  public setChangesGridLength(): void {
    const ref: UntypedFormArray = this.theForm.get('CostCenters') as UntypedFormArray;
    this.changesGridLength = ref.length;
    if (this.isChangesTabBtnClicked && this.changesGridLength === this.intialNumofRows) {
      this.isChangesTabBtnClicked = false;
      this.viewMoreLessChangesBtnClicked.emit(this.isChangesTabBtnClicked);
    }
  }

  /** view more or less button toggle */
  public toggleChangesBtnClicked(): void {
    this.isChangesTabBtnClicked = !this.isChangesTabBtnClicked;
    this.viewMoreLessChangesBtnClicked.emit(this.isChangesTabBtnClicked);
  }
}
