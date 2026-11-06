import {
  AfterViewInit,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Optional,
  QueryList,
  ViewChildren,
  ChangeDetectionStrategy
} from '@angular/core';
import type { ChangeDetectorRef } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  ValidatorFn,
} from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { disableControl, hasValue, isEmpty, updateFormValidity } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictLookupResults } from 'projects/cm-midas-api/model/dictLookupResults';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Subject } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DetailMessageComponent } from '../modal/detailmessage/detailmessage.component';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../modal/message/message.component';
import { DictionaryMultRComponent } from '../controls/dictionarymultr/dictionarymultr.component';
import { MultitextComponent } from '../controls/multitext/multitext.component';
import { Filefunctions } from './filefunctions';
import { CleanUpComponent } from './clean-up-component';

/** Procedures / DRGs component will control the tab on the Encounter Entry form for the Outpatient Procedures and DRGs */
@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
export abstract class MidasTabComponent<T> extends CleanUpComponent implements OnInit, AfterViewInit, OnDestroy {
  /** theForm is the responsive form group for the Form */
  @Input() theForm: UntypedFormGroup = new UntypedFormGroup({});
  /** theModel is the overall data model for the form */
  @Input() theModel: T;
  /** Used to determine inquiry mode. */
  @Input() isInquiry: boolean;
  /** boolean variable to determine if the form has been submitted with validation errors */
  @Input() submittedInvalid: boolean;
  /** function code is the function code for this form.  It is used to determine inquiry mode. */
  @Input() functionCode: MidasFunctions;
  /** isLoading is applicable to the loading of the Risk Event form and tracks when it is complete. */
  @Input() isLoading: boolean;
  /** State of View More / View Less grid buttons, key is grid "id" */
  @Input() public moreOrLessButtonStateFlags = new Map<string, boolean>();

  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /** isEmpty component function: allow imported function to run from HTML Template. */
  isEmpty = isEmpty;
  /** disableControl being imported from utilities and made a local function */
  disableControl = disableControl;

  /** updateFormValidity function: allow imported function to run from HTML Template. */
  updateFormValidity = updateFormValidity;

  /** custom validators object for use in class */
  customValidators = new CMValidators();

  /** Empty Dictionary Entry */
  emptyDictEntry = { OID: 0, Code: '', Name: '' };

  /** messageRef */
  messageRef: BsModalRef;

  /** reusable class from utils */
  public setClasses = Utilities.setClasses;
  /** reusable class for dependent grid twisty icon from utils */
  public getDependentGridClass = Utilities.getDependentGridClass;
  /** resize the initial no.of rows as per Expand/Collapse status */
  public getResizeInitialRows = Utilities.getResizeInitialRows;
  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;
  /** Default # of rows for grids */
  public initialNumOfRows = new Map<string, number>();

  public utils: Utilities = new Utilities();

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   * @param uiControlComponentService is the instance of uiControlComponentService which is used to emit changeevent for custom control
   */
  constructor(
    protected modalService: BsModalService,
    @Optional() protected uiControlComponentService?: UIControlComponentService
  ) {
    super();
  }

  //get refrence of all the DictionaryMultrComponent
  @ViewChildren(DictionaryMultRComponent) dictMultrComponents: QueryList<DictionaryMultRComponent>;

  @ViewChildren(MultitextComponent) multitextComponents: QueryList<MultitextComponent>;

  ngAfterViewInit(): void {
    if (this.uiControlComponentService) {
      //looping dictMultrComponents viewchildren and automatically add all the dictionaryMultr fgName to the _dictMultrList of dictionaryMultrService
      [...this.dictMultrComponents, ...this.multitextComponents].forEach((uiComponent) => {
        this.uiControlComponentService.addUIControlNameToList(uiComponent?.fgName);
      });
    }
  }

  ngOnDestroy(): void {
    this.uiControlComponentService?.clearUIControlList();
    super.ngOnDestroy();
  }

  /** Default ngOnInit */
  ngOnInit() {}

  /** isInvalid takes a string field and if it isn't valid, returns true.
   * @param field is the field being evaluated (must match a FormControlName)
   * @return returns boolean true if the control is not valid.
   */
  isInvalid(field: string): boolean {
    const fld = this.theForm.get(field);
    return this.hasError(fld);
  }

  /** Determines if the grid is in invalid state (no check for error, only state) */
  public isGridInvalid(fieldName: string): boolean {
    const field = this.theForm.get(fieldName);
    return field?.invalid;
  }

  /** Row-action menu shown by `sympl-quick-menu` — dynamically disables Duplicate when array is invalid
   * (per `common-grid-pattern.md` §3). Delete is never disabled (escape hatch). */
  public getRowMenuItems(arrayName: string) {
    return [
      { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate', disabled: this.isInquiry || this.isGridInvalid(arrayName) },
      { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete', disabled: this.isInquiry },
    ];
  }

  /** Get CSS classes for grid div wrapper */
  public getGridClasses(gridName: string): Object {
    return this.setClasses(
      this.moreOrLessButtonStateFlags.get(gridName),
      this.getGridRowCount(gridName),
      this.initialNumOfRows.get(gridName),
      false,
      gridName
    );
  }

  /** Toggles view more / less flag for a grid */
  public toggleViewMoreOrLess(gridName: string): void {
    this.moreOrLessButtonStateFlags.set(gridName, !this.moreOrLessButtonStateFlags.get(gridName));
  }

  /** Open message box with info/warning/error message
   * @param titleText is the title for the message box
   * @param messageText is the text of the message in the box
   * @param iconType is the type of icon on top of the box (success, info, warning or error)
   * @param responseButtons is the JSON object for the buttons on the message form.
   */
  openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    responsebuttons: ModalResponseButton[] = [
      { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]
  ): EventEmitter<void> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: responsebuttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    return this.modalService.onHide as EventEmitter<void>;
  }

  /** Forces `required`-class messages to render without waiting for a save attempt, for the case where an
   * editable grid has just blocked the user from leaving / duplicating / collapsing an invalid row.
   * `Utilities.hasError` hides a *lone* `required` / `conditionallyRequired` error until `submittedInvalid`,
   * so a freshly-added row with a blank mandatory field would otherwise be blocked with no message
   * anywhere on screen. Grids that own the block set this via their `blockedRowErrorsChange` output and
   * clear it again as soon as the row validates. Default false: no behaviour change for tabs that don't. */
  public blockedRowErrors = false;

  /** hasError determines if the field has an error. */
  public hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid || this.blockedRowErrors);
  }

  /** validationError returns the error message for the field in error
   * order of the validation will be important in some use cases.
   * Date order: Syntax/Future/BeforeEvent/AfterEvent
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid || this.blockedRowErrors);
  }

  /**
   * Returns first real error for grid row
   * @param field grid row
   */
  public gridValidationError(field: UntypedFormGroup | UntypedFormArray): string | boolean {
    return Utilities.gridValidationError(field, this.submittedInvalid);
  }

  /**
   * Universals idvalidation error
   * @returns  whether UNVID is valid or not
   */
  universalIDValidationError(field: AbstractControl) {
    if (field.hasError('required') && this.submittedInvalid) {
      return 'Universal ID is required.';
    } else if (field.hasError('invalidUniversalID')) {
      return 'Enter U- only for auto assignment.';
    } else if (field.hasError('duplicate')) {
      return 'This Universal ID already exists on another patient.';
    } else {
      return '';
    }
  }

  /** Open payerinfo modal
   * @param control is the control which holds the payer
   */
  ShowPayerInfo(control: AbstractControl, patientOID, payermodal: BsModalRef) {
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        dictionaryEntry: control.value,
        purpose: 'Payer',
        patientOID,
      },
      'payer-info'
    );
    payermodal = this.modalService.show(DetailMessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (payermodal.content.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /**
   * Determines whether date change on
   * @param Corresponding FormControl date to update value and Validity if any and trigger errors for validation
   * @returns nothing to act as a break if invalid date
   */
  onDateChange(itemToUpdate?: AbstractControl) {
    if (itemToUpdate) {
      itemToUpdate.updateValueAndValidity();
    }
  }

  /**
   * changes the value name to add the Code value onto it
   * @param form  is the form object being investigated.
   * @param dictionary  dictionary id
   * @param arrayName  is the form array name
   * @param itemName  is the name of the control
   */
  public multiDictChanged(
    form: UntypedFormGroup,
    dictionary: DictLookupResults,
    arrayName: string,
    itemName: string
  ): void {
    const currentFormArray = form.get(arrayName) as UntypedFormArray;
    if (dictionary?.Results && currentFormArray?.value) {
      for (let control of currentFormArray.controls) {
        if (control.get(itemName)?.value?.OID) {
          const oldDict = dictionary.Results.Dict.find((o) => +o.OID === +control.get(itemName)?.value?.OID);
          if (oldDict?.Code && oldDict?.Description) {
            control.get(`${itemName}Name`).setValue(`${oldDict?.Code} ${oldDict?.Description}`);
          }
        }
      }
    }
  }

  /**
   * Emit the controlName via the subject in the uiControlComponentService
   * @param uiControlName
   */
  public onUIControlValueChange(uiControlName: string, uiControlValue: unknown) {
    this.uiControlComponentService?.onUIControlValueChange(uiControlName, uiControlValue);
  }

  /**
   * Returns record count for a grid
   * @param fieldName grid model field name
   */
  public getGridRowCount(fieldName: string): number {
    return (this.theForm.get(fieldName) as UntypedFormArray)?.length;
  }

  //table function
  /** clipboard is the place where copied objects belong */
  clipboard = [];

  /**currentFocusedRow - hold the  grid name and current active/focused row as key value pair */
  currentFocusedRow: Record<string, number> = {};

  /**Default gridName Key- to be used for cases where gridname is not provided  */
  readonly defaultGridName = 'DefaultGridName';
  /** subject to trigger while adding or deleting items */
  public addOrDeleteItems = new Subject<void>();

  /** clearItem clears an item's value
   * @param item is the form control being cleared
   */
  clearItem(item) {
    // eslint-disable-next-line guard-for-in
    for (const o in item.value) {
      if (!Array.isArray(item.value[o])) {
        item.get(o).setValue('');
      }
    }
  }

  /** clear Item Fields clears the fields within an item
   * @param item is the form field being cleared
   * @param fields are the fields in the form field being cleared
   */
  clearItemFields(item, fields) {
    // eslint-disable-next-line guard-for-in
    for (const o in item.value) {
      // eslint-disable-next-line guard-for-in
      for (const f in fields) {
        if (fields[f] === o) {
          item.get(o).setValue('');
        }
      }
    }
  }

  /** fillLastItem will insert a new item in the custom control at the end if there are no empty spots
   * @param item is the form field object being modified
   * @param itemTemplate is the blank data template being used for the new record
   */
  fillLastItem(item, itemTemplate) {
    const items = item._parent as UntypedFormArray;
    if (items.length < 1 || hasValue(items.controls[items.controls.length - 1] as UntypedFormControl)) {
      // Using spread operator to make sure we create a copy of the template
      const fb = new UntypedFormBuilder();
      // need to check each object and if we have a formArray then create a child array.
      const newItemTemplate = {};
      Object.assign(newItemTemplate, itemTemplate);
      let tempKeys = Object.keys(itemTemplate);
      for (let index = 0; index < tempKeys?.length; index++) {
        if (newItemTemplate[tempKeys[index]][0] && typeof newItemTemplate[tempKeys[index]][1] !== 'function') {
          if (
            newItemTemplate[tempKeys[index]][1] &&
            newItemTemplate[tempKeys[index]][1][1] &&
            typeof newItemTemplate[tempKeys[index]][1][1] === 'function'
          ) {
            continue;
          }
          try {
            newItemTemplate[tempKeys[index]] = fb.array(newItemTemplate[tempKeys[index]][0]);
          } catch (_e) {
            console.log('Failed to fill last item due to array object definition.');
          }
        }
      }

      items.insert(items.length, fb.group(newItemTemplate));
      this.addOrDeleteItems.next();
    }

    setTimeout(() => {
      items.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    }, 0);
  }

  /** canDeleteItem takes a field and the index for the field and determines if the item can be deleted.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @return boolean value true if the item can be deleted, false otherwise
   */
  public canDeleteItem(index: number, item: AbstractControl): boolean {
    if (!item) {
      return false;
    }
    const fa = item.parent as UntypedFormArray;
    // Can delete if the item has a content.  Can delete if we're not on the last item.
    if (hasValue(item) || fa.length > index + 1) {
      return true;
    }
    // If we're on the last item and its empty then we're here.  If the prior element is empty then we can delete this one.
    if (fa.length - 2 >= 0) {
      const prev = fa.controls[fa.length - 2];
      if (!hasValue(prev)) {
        return true;
      }
    }
    return false;
  }

  /** removeItem takes a field and the index for the field and removes this item.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemTemplate is the empty template that would be added at the end of the list if the item being removed is the last one in the list.
   * @param gridName - Name of the Grid
   */
  public removeItem(index: number, item: AbstractControl, itemTemplate, gridName = this.defaultGridName): boolean {
    const fa = item.parent as UntypedFormArray;
    if (fa.length === 1) {
      this.clearItem(item);
      return false;
    } else {
      // can't remove last empty item unless there is an item that is empty just before it.
      if (index === fa.length - 1 && !hasValue(item)) {
        if (fa.length - 2 >= 0) {
          const prev = fa.controls[fa.length - 2];
          if (hasValue(prev)) {
            return false;
          }
        }
      }

      fa.removeAt(index);
      this.fillLastItem(item, itemTemplate);
      // If removing first item, select next one, else select previous one
      if (index === 0) {
        this.setCurrentRow(index, gridName);
      } else {
        this.setCurrentRow(index - 1, gridName);
      }
      this.addOrDeleteItems.next();
    }
  }

  /** cutItem takes a field and the index for the field and deletes it, then takes the data and puts it on the clipboard.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemName is the text name of the field being saved to the clipboard
   * @param itemTemplate is the empty template that would be added at the end of the list if the item being removed is the last one in the list.
   * @param gridName - Name of the Grid
   */
  public cutItem(
    index: number,
    item: AbstractControl,
    itemName: string,
    itemTemplate,
    gridName = this.defaultGridName
  ): boolean {
    if (!hasValue(item)) {
      return false;
    }
    const fa = item.parent as UntypedFormArray;
    if (fa.length === 1) {
      return false;
    }
    this.clipboard[itemName] = fa.controls[index];
    this.removeItem(index, item, itemTemplate);
    this.setCurrentRow(index, gridName);
  }

  /** insertItem inserts a new item into the list after the row selected.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemTemplate is the empty template that would be added at the end of the list if the item being removed is the last one in the list.
   * @param gridName - Name of the Grid
   */
  public insertItem(index: number, item: AbstractControl, itemTemplate, gridName = this.defaultGridName): void {
    const fa = item.parent as UntypedFormArray;
    // Using spread operator to make sure we create a copy of the template
    const fb = new UntypedFormBuilder();
    fa.insert(index + 1, fb.group({ ...itemTemplate }));
    if (fa.controls[index + 1]) {
      this.clearItem(fa.controls[index + 1]);
    }
    this.setCurrentRow(index + 1, gridName);
    this.addOrDeleteItems.next();
  }

  /** returning an observable for the subject  */
  public getAddOrDeleteItems() {
    return this.addOrDeleteItems;
  }

  /** getControls gets the list of controls on a dynamic form
   * @param form is the form object being investigated.
   * @param fieldName is the name of the field being searched for
   * @return the controls in the form array
   */
  getControls(form, fieldName): AbstractControl[] {
    const fa = form?.get(fieldName) as UntypedFormArray;
    if (fa) {
      return fa.controls;
    }
    return;
  }
  /** copyItem takes a field and its index and then takes the data and puts it on the clipboard.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemName is the text name of the field being saved to the clipboard
   * @return boolean value true when successfully copied
   */
  copyItem(index, item, itemName) {
    if (!hasValue(item)) {
      return false;
    }
    const fa = item._parent as UntypedFormArray;
    this.clipboard[itemName] = fa.controls[index];
    return true;
  }

  /** pasteItem takes a field and the index for the field and pastes into it.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemName is the text name of the field being saved to the clipboard
   * @param itemTemplate is the empty template that would be added at the end of the list if the item being removed is the last one in the list.
   * @param gridName - Name of the Grid
   */
  public pasteItem(
    index: number,
    item: AbstractControl,
    itemName: string,
    itemTemplate,
    gridName = this.defaultGridName
  ): void {
    const fa = item.parent as UntypedFormArray;
    const fc = this.clipboard[itemName] as UntypedFormControl;
    if (fc) {
      // Using spread operator to make sure we create a copy of the template
      const fb = new UntypedFormBuilder();
      const pasteItem = fb.group({ ...fc.value });
      if (hasValue(item)) {
        fa.insert(index + 1, pasteItem);
      } else {
        // TODO: fix this next line triggers an error when pasting an item - JV MAR/17/20
        item.setValue(pasteItem.value);
      }
      this.fillLastItem(item, itemTemplate);
      this.setCurrentRow(index + 1, gridName);
    }
  }

  /** isClipboardEmpty checks the clipboard object for a given item name and returns boolean true if the clipboard has no data
   * for this object.
   * @param itemName is the name of the form field being checked in the clipboard
   */
  isClipboardEmpty(itemName) {
    if (!this.clipboard) {
      return true;
    }
    return this.clipboard[itemName] == null;
  }

  /**
   * SetCurrentRow - Set the currentFocusedRow Record with grid Name and focused/active row index
   * @param index - index of the focused row
   * @param gridName - Name of the Grid
   */
  public setCurrentRow(index: number, gridName = this.defaultGridName): void {
    this.currentFocusedRow[gridName] = index;
  }

  /**
   * getCurrentRow - Returns the focused/active row index from the currentFocusedRow Record. Defaults to the first row.
   * @param gridName - Name of the Grid
   * @returns - index of active/focused row
   */
  public getCurrentRow(gridName: string): number {
    return this.currentFocusedRow[gridName] ?? 0;
  }

  /** Getter for currentRow - Used for default cases where grid name is not passed*/
  get currentRow(): number {
    return this.getCurrentRow(this.defaultGridName);
  }

  /** Setter for currentRow -  Used for default cases where grid name is not passed */
  set currentRow(index: number) {
    this.currentFocusedRow[this.defaultGridName] = index;
  }

  /** runs the file function AttachClass.  This passthrough function is made in order to allow inheritance to commonly shared functionality.
   * @param item FormControl - this needs to be the form control to evaluate for having a value.
   * @return the class name for the control (grey if no value is associated to item)
   */
  AttachClass(item: UntypedFormControl): string {
    const f = new Filefunctions();
    return f.AttachClass(item);
  }
  /** Handle click on paperclip-button (Attach File).  This passthrough function is made in order to allow inheritance to commonly shared functionality.
   * @param item is the object which the files are being attached to.  The File array must be called Files inside of this object.
   * @param modalRef is the modal reference being used to attach a file.
   * @param isViewOnly is set to true if the file upload is in view only mode
   * @param title is the form title so that the attachments form will say Attachments - title
   * @param fileControlToRefresh optional array of control names to refresh
   * @param changeDetectorRef optional ChangeDetectorRef for triggering change detection
   */
  AttachFile(item, modalRef: BsModalRef, isViewOnly: boolean, title: string, fileControlToRefresh?: [], changeDetectorRef?: ChangeDetectorRef) {
    const f = new Filefunctions();
    f.AttachFile(item, modalRef, isViewOnly, title, this.modalService, fileControlToRefresh, undefined, undefined, undefined, changeDetectorRef);
  }

  /** Count the number of files at the type-level.  This passthrough function is made in order to allow inheritance to commonly shared functionality.
   * @param item is the item which contains the Files form array to be counted.
   * @returns the number of files
   */
  CountFiles(item): number {
    const f = new Filefunctions();
    return f.CountFiles(item);
  }

  /** Addes a contol if not exists otherwise update value of controler */
  addControllerToGroup(controlName: string, value, validators: ValidatorFn[] = []) {
    if (this.theForm.get(controlName)) {
      this.theForm.get(controlName)?.setValue(value);
    } else {
      this.theForm.addControl(controlName, new FormControl(value, validators));
    }
  }

  public gridPasteItemRow(
    index: number,
    item: AbstractControl,
    itemName: string,
    itemTemplate,
    gridName: string
  ): void {
    const pasteItem = this.clipboard[itemName] as UntypedFormControl;
    if (pasteItem) {
      const fa = item.parent as FormArray;
      const clonedControl = Utilities.cloningFormControl(pasteItem);
      try {
        if (hasValue(item)) {
          fa.insert(index + 1, clonedControl);
          this.setCurrentRow(index + 1, gridName);
        } else {
          item.setValue(clonedControl.value);
          this.setCurrentRow(index, gridName);
        }
      } catch (err) {
        console.log(err);
      }
      this.fillLastItem(item, itemTemplate);
    }
  }
}
