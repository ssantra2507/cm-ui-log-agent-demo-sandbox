import { Component, OnInit, Input, EventEmitter, Output, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormGroup, UntypedFormArray, UntypedFormControl, AbstractControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { hasValue } from 'src/cm-core/classes/utilities';
import $ from 'jquery';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { PatReg } from 'src/cm-model/public-api';

/** Component declarator for the Registration Physicians / Directives component */
@Component({
  standalone: false,
  selector: 'cm-rg-physicians-directives',
  templateUrl: './physicians-directives.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./physicians-directives.component.scss'],
})
/** Export class for the Registration Physicians / Directives component */
export class RGPhysiciansDirectivesComponent extends MidasTabComponent<PatReg> implements OnInit {
  /** Advance Directive dictionary array */
  @Input() advanceDirective: DictLookupAndLookupResults;
  /** Toggle the boolean value of physician tab view more or less button */
  @Input() isPhysiciansTabBtnClicked: boolean;
  /** Toggle the boolean value of directives view more or less button */
  @Input() isDirectivesTabBtnClicked: boolean;
  /** Used to store physician button flag status */
  @Output() viewMoreLessPhysiciansBtnClicked = new EventEmitter<Boolean>();
  /** Used to store directives button flag status */
  @Output() viewMoreLessDirectivesBtnClicked = new EventEmitter<Boolean>();

  /** Error message for invalid physicians data */
  physiciansErrorMessage = '';
  /** physicians Template */
  physiciansTemplate = {
    Physicians: { OID: 0, Name: '', Code: '' },
    PrimaryPhysicianFlag: '',
  };

  /** Current row2 of rgphysicians directives component */
  currentRow2 = 0;

  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;

  /** Error message for invalid AdvanceDirective data */
  advanceDirectiveErrorMessage = '';
  /** AdvanceDirective Template */
  advanceDirectiveTemplate = {
    AdvanceDirective: { OID: 0, Name: '', Code: '' },
    Designee: ['', this.customValidators.noInvalidCacheCharacters()],
    DocumentLocation: ['', this.customValidators.noInvalidCacheCharacters()],
  };
  /** Length of the physican grid */
  public physiciansGridLength: number;
  /** Length of the directives grid */
  public directivesGridLength: number;
  /** Default number of rows for grid */
  public intialNumofRows = 3;

  /**
   * Creates an instance of rgphysicians directives component.
   */
  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /**
   * Initialization Function
   */
  ngOnInit() {}

  /** advanceDirectiveErrorCheck - error Check for Physicians/Adcance directive Data
   * @param item - the item
   * @param itemTemplate - the item template
   */
  advanceDirectiveErrorCheck(item: UntypedFormGroup, itemTemplate) {
    item.updateValueAndValidity();
    item.get('DocumentLocation').updateValueAndValidity();
    item.get('Designee').updateValueAndValidity();

    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('AdvanceDirective') as UntypedFormArray;
    let refmsg = '';
    const invalidCacheCharacters = 'invalidCacheCharacters';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('DocumentLocation').hasError(invalidCacheCharacters)) {
        refmsg = `Cannot contain  ${ref.controls[i].get('DocumentLocation').errors[invalidCacheCharacters]}`;
        break;
      }
      if (ref.controls[i].get('Designee').hasError(invalidCacheCharacters)) {
        refmsg = `Cannot contain  ${ref.controls[i].get('Designee').errors[invalidCacheCharacters]}`;
        break;
      }
    }
    this.advanceDirectiveErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
  }

  /** errorCheck = error Check for Physicians Data
   * @param item - item
   * @param rowNumber - the row
   * @param itemTemplate - the item template
   */
  errorCheck(item: UntypedFormGroup, rowNumber: number, itemTemplate) {
    if (!(this.functionCode === 'REGI')) {
      item.updateValueAndValidity();
      if (item.get('Physicians').value.OID !== 0) {
        $(() => {
          const thisNum = '#primaryPhysician' + rowNumber;
          const thisBox = $(thisNum);
          thisBox.prop('disabled', false);
          thisBox.removeClass('physician-disabled');
        });
      } else if (item.get('Physicians').value.OID === 0) {
        $(() => {
          const thisNum = '#primaryPhysician' + rowNumber;
          const thisBox = $(thisNum);
          thisBox.prop('disabled', true);
          thisBox.prop('checked', false);
        });
      }
      this.fillLastItem(item, itemTemplate);
    }
  }

  /** primaryCheck - error Check for Physicians Data
   * @param item - item
   * @param rowNumber - the row
   */
  primaryClick(item: UntypedFormGroup, rowNumber: number) {
    const phys = this.theForm.get('Physicians') as UntypedFormArray;
    if (this.functionCode !== 'REGI') {
      for (let i = 0; i < phys.value.length; i++) {
        // If active (clicked) row and valid physician, toggle flag
        // Otherwise, reset flag for all other valid physicians and retain null for blank rows
        if (i === rowNumber && phys.value[i].Physicians.OID !== 0) {
          if (phys.controls[i].value.PrimaryPhysicianFlag === true) {
            phys.controls[i].get('PrimaryPhysicianFlag').setValue(false);
          } else {
            phys.controls[i].get('PrimaryPhysicianFlag').setValue(true);
          }
        } else if (i !== rowNumber && phys.value[i].Physicians.OID !== 0) {
          phys.controls[i].get('PrimaryPhysicianFlag').setValue(false);
        } else if (phys.value[i].Physicians.OID === 0) {
          phys.controls[i].get('PrimaryPhysicianFlag').setValue('');
        }
      }
    }
  }

  /** sets the current row
   * @param index is the row index
   */
  setCurrentRow2(index) {
    this.currentRow2 = index;
  }

  /**
   * Pastes a physician row. There can be only one primary physician (legacy
   * PatReg.grdPhysicians_BeforeContextMenuAction), so when the copied row carries the primary flag and
   * another row already holds it, the pasted copy is pasted as non-primary and the original keeps primary.
   * A cut-then-paste of the primary row keeps the flag, since no other row is primary at that point.
   * @param i index number
   * @param item item to be pasted
   * @param itemName name of item in the clipboard
   * @param physiciansTemplate template of array being copied
   */
  pastePhysician(i, item, itemName, physiciansTemplate) {
    const phys = this.theForm.get('Physicians') as UntypedFormArray;
    const copied = this.clipboard[itemName] as AbstractControl;
    // pasteItem overwrites a blank target row in place, so that row's current flag is about to be replaced and must
    // not count; a populated target row stays (the paste is inserted after it), so its flag does count.
    const targetOverwritten = !hasValue(item);
    const primaryHeldElsewhere = phys.controls.some(
      (row, j) => !(targetOverwritten && j === i) && row.get('PrimaryPhysicianFlag')?.value === true
    );
    if (primaryHeldElsewhere && copied?.value?.PrimaryPhysicianFlag === true) {
      // Clear the flag on the pasted value up front. Pasting onto a blank row writes into an already-rendered
      // radio; all rows share name="PrimaryPhysicianFlag", so a transient `true` there makes the browser uncheck
      // the original row's radio even though its control stays primary.
      this.clipboard[itemName] = new UntypedFormControl({ ...copied.value, PrimaryPhysicianFlag: false });
    }
    try {
      this.pasteItem(i, item, itemName, physiciansTemplate);
    } finally {
      // always restore the original clipboard reference, even if pasteItem throws, so later pastes keep the flag
      this.clipboard[itemName] = copied;
    }
  }

  /**
   * insertPhysicianRow - insert a new row and make sure the primary button is disabled
   * @param i index number
   * @param item item to be pasted
   */
  insertPhysicianRow(i, item) {
    this.insertItem(i, item, this.physiciansTemplate);
    const phys = this.theForm.get('Physicians') as UntypedFormArray;
    for (let j = 0; j < phys.value.length; j++) {
      if (typeof phys.value[j].Physicians === 'string') {
        phys.value[j] = this.physiciansTemplate;
        $(() => {
          const thisNum = '#primaryPhysician' + j;
          const thisBox = $(thisNum);
          thisBox.prop('disabled', 'true');
          thisBox.addClass('physician-disabled');
        });
      }
    }
  }

  /**
   * deletePhysicianRow
   * @param i index number
   * @param item item to be pasted
   */
  deletePhysicianRow(i, item) {
    const phys = this.theForm.get('Physicians') as UntypedFormArray;
    if (!(this.functionCode === 'REGI') && phys.length > 1) {
      this.removeItem(i, item, this.physiciansTemplate);
    }
  }
  /** physicians-directive tab view more less toggle button for physicans grid */
  public toggleViewMoreLessPhysicianButton(): void {
    this.isPhysiciansTabBtnClicked = !this.isPhysiciansTabBtnClicked;
    this.viewMoreLessPhysiciansBtnClicked.emit(this.isPhysiciansTabBtnClicked);
  }
  /** physicians-directive tab view more less toggle button for directives grid */
  public toggleViewMoreLessDirectivesButton(): void {
    this.isDirectivesTabBtnClicked = !this.isDirectivesTabBtnClicked;
    this.viewMoreLessDirectivesBtnClicked.emit(this.isDirectivesTabBtnClicked);
  }
  /** physicianTabGridLength method used to setting the length of the physician grid */
  public setPhysicianTabGridLength(): void {
    const physiciansRef: UntypedFormArray = this.theForm.get('Physicians') as UntypedFormArray;
    this.physiciansGridLength = physiciansRef.length;
    if (this.isPhysiciansTabBtnClicked && this.physiciansGridLength === this.intialNumofRows) {
      this.isPhysiciansTabBtnClicked = false;
      this.viewMoreLessPhysiciansBtnClicked.emit(this.isPhysiciansTabBtnClicked);
    }
  }
  /** physicianTabGridLength method used to setting the length of the directives grid */
  public setDirectivesTabGridLength(): void {
    const directivesRef: UntypedFormArray = this.theForm.get('AdvanceDirective') as UntypedFormArray;
    this.directivesGridLength = directivesRef.length;
    if (this.isDirectivesTabBtnClicked && this.directivesGridLength === this.intialNumofRows) {
      this.isDirectivesTabBtnClicked = false;
      this.viewMoreLessDirectivesBtnClicked.emit(this.isDirectivesTabBtnClicked);
    }
  }
}
