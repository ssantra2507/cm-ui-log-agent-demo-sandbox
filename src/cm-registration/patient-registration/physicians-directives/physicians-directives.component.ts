import { Component, OnInit, Input, EventEmitter, Output } from '@angular/core';
import { UntypedFormGroup, UntypedFormArray } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { hasValue } from 'src/cm-core/classes/utilities';
import * as $ from 'jquery';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { PatReg } from 'src/cm-model/public-api';

/** Component declarator for the Registration Physicians / Directives component */
@Component({
  selector: 'cm-rg-physicians-directives',
  templateUrl: './physicians-directives.component.html',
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
  primaryCheck(item: UntypedFormGroup, rowNumber: number) {
    const phys = this.theForm.get('Physicians') as UntypedFormArray;
    for (let i = 0; i < phys.value.length; i++) {
      if (i === rowNumber) {
        phys.controls[i].get('PrimaryPhysicianFlag').setValue(true);
      } else if (i !== rowNumber && phys.value[i].Physicians.OID !== 0) {
        phys.controls[i].get('PrimaryPhysicianFlag').setValue(false);
      } else if (phys.value[i].Physicians.OID === 0) {
        phys.controls[i].get('PrimaryPhysicianFlag').setValue('');
      }
    }
    // this.errorCheck(item, itemTemplate);
  }

  /**  primaryClick - toggle selected/deselected state of primary physician
   * @param event - event
   * @param item - the form group item
   * @param rowNumber - the row number
   * Implemented as JQuery to work on IE and IE Edge
   */
  primaryClick(event: Event, item: UntypedFormGroup, rowNumber: number) {
    const phys = this.theForm.get('Physicians') as UntypedFormArray;

    // handle being the first empty row on a brand new registration
    if (phys.value[rowNumber].Physicians.OID === 0) {
      $(() => {
        const thisNum = '#primaryPhysician' + rowNumber;
        const thisBox = $(thisNum);
        thisBox.prop('checked', false);
        thisBox.prop('disabled', true);
        thisBox.trigger('blur');
      });
    }

    if (!(this.functionCode === 'REGI') && phys.value[rowNumber].Physicians.OID !== 0) {
      $(() => {
        const thisNum = '#primaryPhysician' + rowNumber;
        const thisBox = $(thisNum);
        if (thisBox.attr('previousValue') === undefined) {
          thisBox.attr('previousValue', thisBox.prop('checked') === 'true' ? 'false' : 'true');
        }
        if (thisBox.attr('previousValue') === 'true') {
          thisBox.prop('checked', false);
          thisBox.trigger('blur');
          phys.controls[rowNumber].get('PrimaryPhysicianFlag').setValue(false);
        } else {
          $('input[name=PrimaryPhysicianFlag]').attr('previousValue', 'false');
        }

        thisBox.attr('previousValue', thisBox.prop('checked'));
      });
    }
  }

  /** sets the current row
   * @param index is the row index
   */
  setCurrentRow2(index) {
    this.currentRow2 = index;
  }

  /**
   * Pastes physician - can probably remove this function since we are using the regular PastItem
   * function for the Physician row - BD 5/7/2020
   * @param i index number
   * @param item item to be pasted
   * @param itemName name of item in the clipboard
   * @param physiciansTemplate template of array being copied
   */
  pastePhysician(i, item, itemName, physiciansTemplate) {
    const phys = this.theForm.get('Physicians') as UntypedFormArray;
    let currentPrimPhysIndex = 0;
    for (let j = 0; j < phys.value.length; j++) {
      if (phys.controls[j].get('PrimaryPhysicianFlag').value) {
        currentPrimPhysIndex = j;
        if (i < currentPrimPhysIndex) {
          currentPrimPhysIndex = ++currentPrimPhysIndex;
        }
      }
    }
    this.pasteItem(i, item, itemName, physiciansTemplate);
    this.primaryCheck(item, currentPrimPhysIndex);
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
