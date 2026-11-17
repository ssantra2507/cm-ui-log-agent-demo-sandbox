import { AfterViewInit, Component, OnDestroy, OnInit, TemplateRef, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import {
  AbstractControl,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { FieldArrayType, FormlyFieldConfig } from '@ngx-formly/core';
import { ColumnMode, TableColumn } from '@swimlane/ngx-datatable';
import { debounceTime, filter } from 'rxjs/operators';
import { hasValue, updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FieldData, RulesService } from 'src/cm-services/core/rules.service';
import { SubSink } from 'subsink';

enum GridErrorType {
  Required,
  YearTooHigh,
  NotTouched,
  InvalidTime,
  InvalidCacheCharacters,
  InvalidNumber,
  InvalidDate,
}

enum minWidth {
  Categorical = 150,
  CheckBox = 75,
  CombinedDateTime = 245,
  Comments = 200,
  Computed = 75,
  DateField = 135,
  ElapsedCombinedDateTime = 125,
  ElapsedDays = 50,
  ElapsedTime = 100,
  Numeric = 105,
  SelectSingleFromList = 150,
  SelectSingleFromLookup = 150,
  TextSingle = 200,
  TimeField = 100,
  WordProcessing = 200,
  YesNo = 85,
  YesNoBlank = 85,
  YesNoNABlank = 85,
  YesNoUnknown = 85,
  YesNoUnknownBlank = 85,
}

/** Component declaration for formly-field-datatable */
@Component({
  standalone: false,
  selector: 'formly-field-datatable',
  template: `
    @if (this.field?.templateOptions?.label) {
    <div class="grid-header py-1 mt-2">
      <p class="text-center">
        @if (!fieldData.isInquiry && checkGridMandatory()) {
        <span class="grid-header-asterisk">*</span>
        }
        <span [innerHTML]="sanitizeHtml($safeNavigationMigration(this.fieldData?.field?.Prompt))"></span>
      </p>
    </div>
    } @if (to.columns?.length > 0 && formControl.controls?.length > 0) {
    <ngx-datatable
      #table
      id="grid"
      class="bootstrap"
      [class.footer-disabled]="fieldData.isInquiry"
      style="width: calc(100% + 1px);"
      [style.--cm-grid-body-height]="fieldData.field?.FieldHeight ? fieldData.field.FieldHeight + 'px' : null"
      [rows]="formControl.controls"
      [columns]="to.columns"
      [columnMode]="ColumnMode.standard"
      [rowHeight]="to.rowHeight"
      [headerHeight]="50"
      [footerHeight]="to.footerHeight"
      [scrollbarH]="to.scrollbarH"
      [reorderable]="to.reorderable"
      [externalSorting]="true"
      [selectionType]="'single'"
      [selected]="selected"
      (change)="onChange()"
      [disabled]="fieldData.isInquiry"
    >
      @for (col of to.columns; track col) {
      <ngx-datatable-column
        [name]="$safeNavigationMigration(col?.name)"
        [prop]="$safeNavigationMigration(col?.prop)"
        [width]="getColumnWidth(col, true)"
        canAutoResize="false"
      >
        <ng-template let-column="col" ngx-datatable-header-template>
          <div class="d-flex p-1">
            <div
              class="column-caption-text two-line-wrap"
              [tooltip]="$safeNavigationMigration(col?.name)"
              container="body"
              [innerHTML]="sanitizeHtml($safeNavigationMigration(col?.name))"
            ></div>
            <cm-common-icons class="ps-1" [inHeader]="true" [field]="$safeNavigationMigration(col?.field)"></cm-common-icons>
          </div>
        </ng-template>
        <ng-template
          ngx-datatable-cell-template
          let-rowIndex="rowIndex"
          let-value="value"
          let-row="row"
          let-column="col"
        >
          <div class="grid-mandatory-row py-1">
            @if (!fieldData.isInquiry && col.field?.Mandatory) {
            <div>
              <span
                style="color: {{
                  !fieldData.isInquiry && isDisplayvalidation && hasRequiredError(col, rowIndex) ? '' : 'transparent'
                }};"
                >*</span
              >
            </div>
            }
            <div
              class="m-0"
              style="overflow:hidden;
              padding: 0px 2px;
              min-width: {{ getColumnWidth(col) }}px;"
              [ngStyle]="{
                width: col?.field?.Type === 'SelectSingleFromList' ? getColumnWidth(col) + 'px' : '100%'
              }"
            >
              <formly-field
                [field]="getField(field, col, rowIndex)"
                (change)="fillLastItem(formControl.controls, rowIndex); onChange()"
                (click)="setCurrentRow(rowIndex)"
                [disabled]="fieldData.isInquiry"
                id="isInquiry{{ rowIndex }}"
                style="min-height:30px;"
                appLongPress
                [tooltip]="displayValidation"
                [isDisabled]="utils.isBsTooltipHidden"
                [tooltipAppendToBody]="true"
                [isTextControl]="true"
                #DisplayValidation="bs-tooltip"
                (longPress)="DisplayValidation.show()"
                (hideTooltip)="DisplayValidation.hide()"
              ></formly-field>
            </div>
          </div>
        </ng-template>
      </ngx-datatable-column>
      }
      <ngx-datatable-column name="" prop="name" [maxWidth]="25" [width]="25" style="display: contents">
        <ng-template ngx-datatable-cell-template let-rowIndex="rowIndex" let-value="value" let-row="row">
          <div class="col-auto px-0 my-0 menu-button">
            <sympl-icon
              id="userFormGrid{{ rowIndex }}"
              name="si-more-horizontal"
              class="multi-select-menu ml-0 mt-1 pt-0 action-button-dropdown"
              [disabled]="fieldData.isInquiry || to.disabled"
              data-bs-toggle="dropdown"
              aria-haspopup="true"
              aria-expanded="false"
              (focus)="this.setCurrentRow(rowIndex)"
            ></sympl-icon>
            <ul
              class="dropdown-menu dropdown-menu-right horizontal-dropdown p-1 grid-row-actions-menu"
              container="body"
              aria-labelledby="dropdownMenuButton"
              [attr.aria-labelledby]="'menu' + rowIndex"
              style="min-width: 50px; width: auto;"
            >
              <li class="dropdown-header text-body">Row Actions</li>
              <br />
              <li class="dropdown-item horizontal-dropdown-item" (click)="addGridRow(rowIndex + 1)">
                <sympl-icon name="si-plus" size="sm">
                  <sympl-tooltip text="Insert Row"></sympl-tooltip>
                </sympl-icon>
              </li>
              <li
                class="dropdown-item horizontal-dropdown-item"
                [ngClass]="!showRowAction(row) ? 'dropdown-item-disabled' : ''"
                (click)="cutItem(rowIndex, row, 'gridItem')"
              >
                <sympl-icon name="si-scissors" size="sm"
                  ><sympl-tooltip [text]="!showRowAction(row) ? '' : 'Cut Row'"></sympl-tooltip
                ></sympl-icon>
              </li>
              <li
                class="dropdown-item horizontal-dropdown-item"
                [ngClass]="!showRowAction(row) ? 'dropdown-item-disabled' : ''"
                (click)="copyItem(rowIndex, row, 'gridItem')"
              >
                <sympl-icon name="si-copy" size="sm"
                  ><sympl-tooltip [text]="!showRowAction(row) ? '' : 'Copy Row'"></sympl-tooltip
                ></sympl-icon>
              </li>
              <li
                class="dropdown-item horizontal-dropdown-item"
                [ngClass]="isClipboardEmpty('gridItem') ? 'dropdown-item-disabled' : ''"
                (click)="pasteItem(rowIndex, row, 'gridItem')"
              >
                <sympl-icon name="si-clipboard-paste" size="sm"
                  ><sympl-tooltip [text]="isClipboardEmpty('gridItem') ? '' : 'Paste Row'"></sympl-tooltip
                ></sympl-icon>
              </li>
              <li
                class="dropdown-item horizontal-dropdown-item"
                [ngClass]="!canDeleteItem(rowIndex, row) ? 'dropdown-item-disabled' : ''"
                (click)="removeItem(rowIndex, row)"
              >
                <sympl-icon name="si-trash-2" size="sm"
                  ><sympl-tooltip [text]="!canDeleteItem(rowIndex, row) ? '' : 'Delete Row'"></sympl-tooltip
                ></sympl-icon>
              </li>
            </ul>
          </div>
        </ng-template>
      </ngx-datatable-column>
      <ngx-datatable-footer>
        <ng-template ngx-datatable-footer-template>
          <div
            [tooltip]="displayValidation"
            appLongPress
            #DisplayValidation="bs-tooltip"
            [isDisabled]="utils.isBsTooltipHidden"
            [tooltipAppendToBody]="true"
            (longPress)="DisplayValidation.show()"
            (hideTooltip)="DisplayValidation.hide()"
            placement="right"
            class="grids-validation-section"
          >
            @if(displayValidation){
            <span id="displayValidation" class="grid-validation-section" [innerHTML]="displayValidation"></span>
            }
          </div>
        </ng-template>
      </ngx-datatable-footer>
    </ngx-datatable>
    } @if (formControl.controls.length < 1 && !fieldData.isInquiry) {
    <ng-container class="row add-row">
      <div (click)="addGridRow()">
        <i class="fa fa-plus add-row-icon" tooltip="Insert Row" container="body"></i> Add a row
        <br />
        <br />
        <br />
      </div>
    </ng-container>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./grid-type.component.scss'],
})

/** class definition for the DatatableType Component */
export class DatatableTypeComponent extends FieldArrayType implements OnInit, OnDestroy, AfterViewInit {
  /** default column viewchild which allows us to loop through the columns on initialization */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @ViewChild('defaultColumn', { static: true }) public defaultColumn: TemplateRef<any>;
  @ViewChild('table') table;
  /** Grid template of datatable type component */
  gridTemplate;

  /** clipboard is the place where copied objects belong */
  clipboard = [];

  /** integer value currentRow which represents the row number for the active row.  Defaults to the first row. */
  currentRow: number = 0;

  /** rows */
  rows = [];

  /** selected row */
  selected = [];

  /** Display validation message */
  private isDisplayvalidation: boolean = false;

  /** Add grid validation errors. */
  private gridErrors: { column: string; type: GridErrorType }[] = [];

  /** Used to handle the from dirty */
  private isDirty = false;

  /** Used to hold the grid fieldId */
  private fieldId: string = '';

  /** Store grid mandatory fields */
  private gridMandatoryFields: Map<string, unknown> = new Map();

  /** Used to check save button clik  */
  private isSaveButtonClicked = false;

  /** Set on the first user edit to a grid cell; read only under `deferInitialValidation` */
  private hasUserEdited = false;

  /** Subscription variable to dispose when leave the form */
  public subSink = new SubSink();
  /** Controls already wired to valueChanges so we don't stack duplicate
   *  subscribers each time displayGridValidations runs (every grid row add /
   *  save click). Each duplicate would re-run setCurrentRow and amplify the
   *  Subject feedback loop that froze the main thread. */
  private rowValueChangeAttached = new WeakSet<AbstractControl>();
  invalidCharacters: string;
  private gridVisibleTimeout: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  /**
   * Display validatin message.
   */
  private get displayValidation(): string {
    let message = '';
    this.processValidations();
    if (this.isDisplayvalidation) {
      if (this.gridErrors?.length > 0) {
        switch (this.gridErrors[0].type) {
          case GridErrorType.Required:
            message = `${this.gridErrors[0].column} is required when the row has data.`;
            break;
          case GridErrorType.YearTooHigh:
            message = `${this.gridErrors[0].column} must be before 2700`;
            break;
          case GridErrorType.NotTouched:
            message = 'Enter at least one value';
            break;
          case GridErrorType.InvalidTime:
            message = `Invalid Time`;
            break;
          case GridErrorType.InvalidCacheCharacters:
            message = `Cannot contain ${this.invalidCharacters}`;
            break;
          case GridErrorType.InvalidNumber:
            message = `Invalid Number`;
            break;
          case GridErrorType.InvalidDate:
            message = `Invalid Date`;
            break;
        }
      }
    }
    return message;
  }

  /** Field data of formly date component */
  fieldData: FieldData;
  /** default empty row field to manage new row logic  */
  defaultFieldData;

  ColumnMode = ColumnMode;

  gridColumns = [];
  /** constructor method for the Datatable Type Component
   */
  constructor(
    private ruleService: RulesService,
    public utils: Utilities,
    protected fieldRulesService: FieldRulesService,
    private sanitizer: DomSanitizer
  ) {
    super();
  }

  /** Init */
  ngOnInit() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const field = this.field as any;
    this.fieldData = field.data;
    this.fieldId = field.data.fieldID;

    this.to.columns.forEach((column, index) => {
      column.name = column?.name.replace(/<br\s*\/?>/gi, '\n');
      column.cellTemplate = this.defaultColumn;
      column.field = this.fieldData.field.Fields.find((f) => f.Name === column.name);
      // If Name not found, try Prompt
      column.field = !column.field ? this.fieldData.field.Fields.find((f) => f.Prompt === column.name) : column.field;
      column.index = index;
    });
    //contains original to.columns
    // eslint-disable-next-line no-unsafe-optional-chaining
    this.gridColumns = [...this.to?.columns];

    this.gridTemplate = this.getGridTemplate();
    this.ruleService.setGridControls(this.fieldId);
    this.ruleService.setGridCurentRowIndex(this?.currentRow ? this.currentRow : 0);

    //get all the mandatory fields of the grid before the rule processed
    this.updateGridMandatoryFieldsMap();
    this.addGridMandatoryFields();

    this.ruleService.canCheckGridValidations = true;
    if (!this.fieldData.isInquiry) {
      if (this.formControl?.controls?.length === 0) {
        this.addGridRow();
      } else if (
        this.defaultFieldData === undefined &&
        this.formControl?.controls?.length > 0 &&
        this.formControl.controls[this.formControl.controls.length - 1]?.value
      ) {
        this.defaultFieldData = this.formControl.controls[this.formControl.controls.length - 1].value;
      }
    }
    if (this.fieldData.isInquiry && this.formControl?.controls?.length === 0) {
      this.addGridRow();
    }

    // Check the grid validation before save
    this.subSink.sink = this.ruleService.validationDisplayStatus$.subscribe((value) => {
      this.isSaveButtonClicked = value;
      if (value) {
        this.gridMandatoryFields?.clear();
        this.updateGridMandatoryFieldsMap();
        this.processValidations();
        this.displayGridValidations(0);
      }
    });

    // subscribe to the grid field visibility and reset the grid columns based on the rule
    this.subSink.sink = this.ruleService.isGridFieldVisibilityChange$
      .pipe(filter(({ gridId }) => gridId === this.fieldId))
      .subscribe(({ fieldId, action, value }) => {
        if (action === 'hidden') {
          this.resetGridColumn(fieldId, value);
        } else if (action === 'mandatory') {
          this.processValidations();
        } else if (action === 'gridVisible' && value) {
          if (this.gridVisibleTimeout) {
            clearTimeout(this.gridVisibleTimeout);
            this.gridVisibleTimeout = null;
          }

          if (this.formControl?.controls?.length === 0) {
            this.gridVisibleTimeout = setTimeout(() => {
              if (this.formControl?.controls?.length === 0 && !this.destroyed) {
                try {
                  this.addGridRow();
                } catch {
                  // Silent catch - user can manually add row
                }
              }
              this.gridVisibleTimeout = null;
            }, 50);
          }
        }
      });
  }

  ngAfterViewInit() {
    /**This section will handle ngx-datatable / grid height based on configuration. If nothing configured then  default value 125px  */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fieldData: any = this.field;
    const fieldHeight: number = fieldData?.data?.field?.FieldHeight
      ? fieldData.data.field.FieldHeight
      : fieldData?.data?.rows;
    if (this?.table?.bodyComponent && fieldHeight) {
      this.table.bodyComponent._bodyHeight = fieldHeight + 'px';
    }
    /**Ends */
    // Use this grid's own datatable element, not `document.getElementById('grid')`: the datatable only renders
    // when the grid has columns and rows (so the lookup returned null and threw on an empty grid), and every
    // grid field shares `id="grid"`, so the global lookup only ever reached the first grid on the page.
    (this.table?.element as HTMLElement | undefined)?.classList.remove('fixed-header');
  }
  /** function to reset the grid columns (hide/show) based on the rules logic
   * @param fieldId Id of the field to show/hide
   * @param hidden boolean to show/hide
   */
  resetGridColumn(fieldId: string, hidden: boolean) {
    let index: number = this.to.columns.findIndex((column) => column?.prop === fieldId);

    if (index > -1 && hidden) {
      //remove the field from the array
      this.to.columns.splice(index, 1);
    } else if (index === -1 && !hidden) {
      //add field at the end and sort the columns
      this.to.columns.push(this.gridColumns.find((column) => column?.prop === fieldId));
      // sorting is required to make sure the columns are at the right index place
      this.to.columns.sort((col1, col2) => col1.index - col2.index);
    }
  }

  /** on destroy */
  ngOnDestroy() {
    this.destroyed = true;

    if (this.gridVisibleTimeout) {
      clearTimeout(this.gridVisibleTimeout);
      this.gridVisibleTimeout = null;
    }

    this.subSink.unsubscribe();
    this.ruleService.canCheckGridValidations = false;
  }

  /**
   * Determines whether select on
   * @param selected selected row
   */
  onSelect({ selected }) {
    console.log('Select Event', selected, this.selected);
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    this.hasUserEdited = true;
    this.checkGridMandatory();
    if (this.isDisplayvalidation) {
      this.displayGridValidations(0);
    }
  }

  /**
   * Determines whether activate on
   * @param event click event
   */
  onActivate(event) {
    console.log('Activate Event', event);
  }

  /** Get Field
   * @param field - FormlyFieldConfig
   * @param column - TableColumn
   * @param rowIndex - Number
   * @returns FormlyFieldConfig
   */
  public getField(field: FormlyFieldConfig, column: TableColumn, rowIndex: number): FormlyFieldConfig {
    let gridField = field.fieldGroup[rowIndex].fieldGroup.find((f) => f.key === column.prop);
    //added rowIndex value to be used in the fields expression roperties
    gridField.templateOptions.rowIndex = rowIndex;
    gridField.templateOptions.gridId = field.key;
    return gridField;
  }
  /** Function to check if the grid field has error 'required'
   * @param column - TableColumn
   * @param rowIndex - Number
   * @returns boolean
   */
  public hasRequiredError(column: TableColumn, rowIndex: number) {
    return (this.formControl?.controls[rowIndex] as UntypedFormGroup)?.controls[column.prop]?.hasError('required');
  }

  /**
   * Gets grid template
   * @returns  grid template
   */
  private getGridTemplate() {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    const arrayObject = this.field?.fieldArray['fieldGroup'];
    let arrayTemplate: Array<object>;
    arrayObject.forEach((field) => {
      arrayTemplate = { [String(field.key)]: [null], ...arrayTemplate };
    });
    return arrayTemplate;
  }

  /** Get Grid Width (if defined in Form Definition)
   * @return width of grid
   */
  public getGridWidth(): string {
    return this.fieldData.field.FieldWidth ? this.fieldData.field.FieldWidth + 'px' : '100%';
  }

  /** Get Column Width Based on Field Type by checking Angular minimum width outline
   * @param column is the grid column object
   * @param header boolean for returning adjusted header column width for mandatory columns
   * @return width of column
   */
  public getColumnWidth(column, header: boolean = false): number {
    const type = column?.field?.Type;
    let width: minWidth = 150;
    if (type) {
      width = (minWidth as unknown)[type];
    }
    // pad header column width for mandatory field flag (6px), if applicable
    let columnWidth = column?.width > width ? column.width : width;
    if (header && column?.field?.Mandatory) {
      columnWidth = columnWidth + 6;
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return columnWidth;
  }

  /** Show Row Action
   * @param item is the form field being checked
   * @returns boolean
   */
  private showRowAction(item: AbstractControl): boolean {
    return hasValue(item);
  }

  /**
   * Removes row
   * @param index row index value
   * @param item is the form field being checked.
   */
  private removeItem(index: number, item: AbstractControl): void {
    const fa = item.parent as UntypedFormArray;
    if (fa.length === 1) {
      this.clearItem(item);
      return;
    } else {
      // can't remove last empty item unless there is an item that is empty just before it.
      if (index === fa.length - 1 && !hasValue(item)) {
        if (fa.length - 2 >= 0) {
          const prev = fa.controls[fa.length - 2];
          if (hasValue(prev)) {
            return;
          }
        }
      }
      this.remove(index);
      this.displayGridValidations();
    }
  }

  /** clearItem clears an item's value
   * @param item is the form control being cleared
   */
  clearItem(item) {
    // eslint-disable-next-line guard-for-in
    for (const o in item?.value) {
      item?.get(o)?.setValue('');
    }
  }

  /** clear Item Fields clears the fields within an item
   * @param item is the form field being cleared
   * @param fields are the fields in the form field being cleared
   */
  clearItemFields(item, fields) {
    // eslint-disable-next-line guard-for-in
    for (const o in item.value) {
      for (const f in fields) {
        if (fields[f] === o) {
          item.get(o).setValue('');
        }
      }
    }
  }

  /** fillLastItem will insert a new item in the custom control at the end if there are no empty spots
   * @param items is the form field object being modified
   * @param index row index value
   */
  private fillLastItem(items, index: number): void {
    if (!this.fieldData.isInquiry) {
      if (
        items.length < 1 ||
        (index === items.length - 1 && hasValue(items[items.length - 1]) && items[items.length - 1].value)
      ) {
        this.addGridMandatoryFields(items.length - 1);
        this.addGridRow();
        this.ruleService.processAppVarRuleByFieldId(this.field?.key as string);
        this.ruleService.processRuleByAffectedFieldID(this.field?.key as string);
      } else if (index === items.length - 1) {
        //check if fillLastItem is being called from last row of grid but row is not added, if yes then trigger processAppVarRuleByFieldId
        this.ruleService.processAppVarRuleByFieldId(this.field?.key as string);
      }
      this.displayGridValidations();
      updateFormValidity(items);
    }
  }

  /**
   * Returns json string for comparison
   * @param value object value
   */
  getJsonForComparison(value) {
    const data = { ...value };
    Object.keys(data).forEach((key) => {
      if (key.startsWith('dt-')) {
        delete data[key];
      }
    });
    return JSON.stringify(data).replace('"#"', 'null');
  }

  /** canDeleteItem takes a field and the index for the field and determines if the item can be deleted.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @return boolean value true if the item can be deleted, false otherwise
   */
  private canDeleteItem(index: number, item): boolean {
    if (!item) {
      return false;
    }
    const fa = item._parent as UntypedFormArray;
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

  /** cutItem takes a field and the index for the field and deletes it, then takes the data and puts it on the clipboard.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemName is the text name of the field being saved to the clipboard
   */
  private cutItem(index: number, item, itemName: string): void {
    if (!hasValue(item)) {
      return;
    }
    const fa = item._parent as UntypedFormArray;
    if (fa.length === 1) {
      return;
    }
    this.clipboard[itemName] = fa.controls[index];
    this.removeItem(index, item);
    this.setCurrentRow(index);
  }

  /** insertItem inserts a new item into the list after the row selected.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemTemplate is the empty template that would be added at the end of the list if the item being removed is the last one in the list.
   */
  private insertItem(index: number, item, itemTemplate): void {
    const fa = item._parent as UntypedFormArray;
    // Using spread operator to make sure we create a copy of the template
    const fb = new UntypedFormBuilder();
    fa.insert(index + 1, fb.group({ ...itemTemplate }));
    this.clearItem(fa.controls[index + 1]);
    this.setCurrentRow(index + 1);
  }

  /** getControls gets the list of controls on a dynamic form
   * @param form is the form object being investigated.
   * @param fieldName is the name of the field being searched for
   * @return the controls in the form array
   */
  getControls(form, fieldName): AbstractControl[] {
    const fa = form.get(fieldName) as UntypedFormArray;
    if (fa) {
      console.log(fa);
      return fa.controls;
    }
    return;
  }
  /** copyItem takes a field and its index and then takes the data and puts it on the clipboard.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemName is the text name of the field being saved to the clipboard
   */
  private copyItem(index: number, item, itemName: string): void {
    if (hasValue(item)) {
      const fa = item._parent as UntypedFormArray;
      this.clipboard[itemName] = fa.controls[index];
    }
  }

  /** pasteItem takes a field and the index for the field and pastes into it.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemName is the text name of the field being saved to the clipboard
   */
  private pasteItem(index: number, item, itemName: string): void {
    const fc = this.clipboard[itemName] as UntypedFormControl;
    if (fc) {
      // Using spread operator to make sure we create a copy of the template
      const fb = new UntypedFormBuilder();
      const pasteItem = fb.group({ ...fc.value });
      if (hasValue(item)) {
        this.add(index + 1, pasteItem.value);
      } else {
        item.setValue(pasteItem.value);
      }
      this.setCurrentRow(index + 1);
    }
    this.addGridRow();
  }

  /** isClipboardEmpty checks the clipboard object for a given item name and returns boolean true if the clipboard has no data
   * for this object.
   * @param itemName is the name of the form field being checked in the clipboard
   * @return boolean for if clipboard is empty
   */
  private isClipboardEmpty(itemName: string): boolean {
    if (!this.clipboard) {
      return true;
    }
    return this.clipboard[itemName] == null;
  }

  /** sets the current row
   * @param index is the row index
   */
  private setCurrentRow(index: number): void {
    this.currentRow = index;

    this.ruleService.setGridCurentRowIndex(index);
    // Checks if a new row should be added during any setCurrentRow event (which occurs on field clicks).
    //  Note: this is necessary since onChange() event does not get executed for custom formly field types (cm date, single select, drop-down).
    //  This greatly increases chance user interaction will add additional line when applicable.
    this.fillLastItem(this.formControl.controls, index);
  }

  /**
   * Add Grid Row
   */
  private addGridRow(index?: number): void {
    if (index) {
      this.add(index, this.defaultFieldData);
    } else {
      this.add();
    }

    this.displayGridValidations();
    const gridNewRowFields = {
      GridName: this.fieldData.fieldID,
      GridFields: this.fieldData.gridFields,
    };
    this.ruleService.gridNewRowFields = gridNewRowFields;
    if (this.formControl?.controls) {
      this.clearItem(this.formControl.controls[this.formControl.controls.length - 1]);
    }
    this.addGridMandatoryFields(this.formControl.controls.length - 1);
    this.ruleService.processAppVarRuleByFieldId(this.field?.key as string);
    this.ruleService.processRuleByAffectedFieldID(this.field?.key as string);
  }

  /**
   * Start the grid validation process.
   * @param timeDelay
   */
  private displayGridValidations(timeDelay = 100): void {
    setTimeout(() => this.processValidations(), timeDelay);

    const controls = this.formControl?.controls;
    if (!controls?.length) return;

    const newIndex = controls.length - 1;
    this.attachRowValueChange(controls[newIndex]);
  }
  /**
   * Store grid mandatory fields in the ruleservice gridFieldsState
   */
  private addGridMandatoryFields(index = 0): void {
    if (this.fieldData?.gridFields?.length > 0 && this.fieldData?.model?.isMandatory) {
      for (const field of this.fieldData.gridFields) {
        if (this.gridMandatoryFields.get(field)) {
          if (index && this.ruleService.getGridFieldsState(this.fieldId, 0, field) !== undefined) {
            this.ruleService.setGridFieldsState(this.fieldId, index, field, 'mandatory', true);
          } else {
            for (let rowIndex = 0; rowIndex < this.formControl.controls.length; rowIndex++) {
              this.ruleService.setGridFieldsState(this.fieldId, rowIndex, field, 'mandatory', true);
            }
          }
        }
      }
    }
  }

  /**
   * Process the grid and field validations
   */
  private processValidations(): void {
    if (this.fieldData.isInquiry) {
      this.isDisplayvalidation = false;
      return;
    }

    // `gridErrors` is always collected - it is what blocks the save. Under `deferInitialValidation` it is
    // only *shown* once there is something to show it against: an edit, a Save attempt, or data already
    // in the grid. Without the flag this short-circuits to `true`, as it always has.
    this.isDisplayvalidation =
      !this.fieldData.model?.deferInitialValidation ||
      this.hasUserEdited ||
      this.isSaveButtonClicked ||
      this.fromGroupIterator();
    this.gridErrors = [];
    this.isDirty = false;

    this.formControl.controls.forEach((formGroup: UntypedFormGroup, index: number) => {
      if (formGroup.dirty) {
        if (!this.fromGroupIterator()) {
          formGroup.markAsPristine();
        }
      }
      this.findInvalidControls(formGroup, index, this.formControl.controls.length - 1 === index);
    });

    if (!this.isDirty) {
      this.fromGroupIterator(true);
    }

    if (this.gridErrors?.length === 0 && this.formControl.parent) {
      this.formControl.parent.setErrors(null);
    }

    if (!this.isDirty && this.gridMandatoryFields.size > 0) {
      this.gridErrors.push(this.getGridError(-1, GridErrorType.NotTouched));
    } else if (this.checkGridMandatory()) {
      // if the grid is mandatory, then check if there is a value in any of the grid fields
      if (
        !this.formControl.controls.some((formGroup: UntypedFormGroup) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          return Object.entries(formGroup.controls).some(([key, value]) => {
            return this.checkInvalidControl(value);
          });
        })
      ) {
        // if no value in the mandatory grid fields, then push the error NotTouched to prevent the saving of the form
        this.gridErrors.push(this.getGridError(-1, GridErrorType.NotTouched));
      }
    }

    if (this.isSaveButtonClicked && this.gridErrors) {
      this.ruleService.setGridTypeValidity(this.gridErrors.length === 0);
      const hasField = this.fieldData.model?.invalidGrids?.includes(this.field.key);
      if (!hasField && this.gridErrors.length !== 0) {
        this.fieldData.model.invalidGrids.push(this.field.key);
      } else if (hasField && this.gridErrors.length === 0) {
        this.fieldData.model.invalidGrids = this.fieldData.model?.invalidGrids?.filter(
          (field: string) => field !== this.field?.key
        );
      }
    }
  }

  /**
   * Helper function to iterate form group controls.
   * @param validationRequired
   * @returns boolean when form group has values
   */
  private fromGroupIterator(validationRequired = false): boolean {
    let isRowHasValue = false;
    this.formControl.controls.forEach((formGroup: UntypedFormGroup, rowIndex: number) => {
      Object.keys(formGroup.controls).forEach((key: string) => {
        if (validationRequired && this.checkMandatoryField(key, rowIndex)) {
          formGroup.controls[key].setErrors({ required: true });
        } else if (this.checkInvalidControl(formGroup.controls[key])) {
          isRowHasValue = true;
        }
      });
    });

    return isRowHasValue;
  }

  /**
   * Iterate form controls and find out the invalid controls.
   * @param formGroup - formgroup (row) of the grid control
   * @param fgIndex - row index
   * @param lastRow - whether the formgroup is the last row of the grid
   */
  private findInvalidControls(formGroup: UntypedFormGroup, fgIndex: number, lastRow: boolean): void {
    this.to.columns?.forEach((field, colIndex: number) => {
      let key = field.prop;
      if (formGroup.dirty || !lastRow) {
        this.isDirty = true;
        if (!this.checkInvalidControl(formGroup.controls[key]) && this.checkMandatoryField(key, fgIndex)) {
          formGroup.controls[key].setErrors({ required: true });
          this.gridErrors.push(this.getGridError(colIndex, GridErrorType.Required));
        }
        if (
          formGroup.controls[key]?.errors?.yearTooHigh ||
          (field?.field?.Type === 'CombinedDateTime' && formGroup.controls[`dt-${key}-date`]?.errors?.yearTooHigh)
        ) {
          this.gridErrors.push(this.getGridError(colIndex, GridErrorType.YearTooHigh));
        }
        if (
          formGroup.controls[key]?.errors?.invalidTime ||
          (field?.field?.Type === 'CombinedDateTime' && formGroup.controls[`dt-${key}-time`]?.errors?.invalidTime)
        ) {
          this.gridErrors.push(this.getGridError(colIndex, GridErrorType.InvalidTime));
        }
        if (formGroup.controls[key]?.errors?.invalidCacheCharacters) {
          this.invalidCharacters = formGroup.controls[key]?.errors?.invalidCacheCharacters;
          this.gridErrors.push(this.getGridError(colIndex, GridErrorType.InvalidCacheCharacters));
        }
        if (formGroup.controls[key]?.errors?.invalidNumber) {
          this.gridErrors.push(this.getGridError(colIndex, GridErrorType.InvalidNumber));
        }
        if (
          formGroup.controls[key]?.errors?.dateSyntax ||
          (field?.field?.Type === 'CombinedDateTime' && formGroup.controls[`dt-${key}-date`]?.errors?.dateSyntax)
        ) {
          this.gridErrors.push(this.getGridError(colIndex, GridErrorType.InvalidDate));
        }
      } else {
        if (this.checkInvalidControl(formGroup.controls[key])) {
          formGroup.markAsDirty();
          this.isDirty = true;
          this.findInvalidControls(formGroup, fgIndex, lastRow);
        } else {
          formGroup?.controls[key]?.setErrors(null);
        }
      }
    });
  }

  /**
   * Used to check mandatory fields from list.
   * @param key
   * @param rownIndex is the index of grid row
   * @returns boolean if the field is mandatory from gridFieldState.
   */
  private checkMandatoryField(key: string, rowIndex: number): boolean {
    return this.ruleService?.getGridFieldsState(this.fieldId, rowIndex, key)?.mandatory ?? false;
  }

  /**
   * Used to check the value of the control.
   * @param fromControl
   * @returns boolean to check control has value.
   */
  private checkInvalidControl(fromControl: AbstractControl): boolean {
    let isValueAvailable = true;
    if (Number(fromControl?.value?.OID) === 0) {
      isValueAvailable = false;
    } else if (!fromControl?.value) {
      isValueAvailable = false;
    } else if (fromControl?.value?.value === '') {
      isValueAvailable = false;
    }
    return isValueAvailable;
  }

  /**
   * Check the mandatory grid
   * @returns boolean
   */
  private checkGridMandatory(): boolean {
    return (this.fieldData.model?.isMandatory?.get(this.fieldId) ?? false) as boolean;
  }

  /**
   * Get grid error object
   * @param columnIndex
   * @param gridErrorType
   * @returns anonymous grid error object.
   */
  private getGridError(
    columnIndex: number,
    gridErrorType = GridErrorType.Required
  ): { column: string; type: GridErrorType } {
    return {
      column: this.to.columns[columnIndex]?.name,
      type: gridErrorType,
    };
  }

  updateGridMandatoryFieldsMap(): void {
    this.fieldData?.model?.isMandatory?.forEach((v: boolean, k: string) => {
      if ((this.fieldData?.gridFields?.includes(k) || k === this.fieldId) && v) {
        this.gridMandatoryFields?.set(k, v);
      }
    });
  }

  sanitizeHtml(data: string) {
    return this.sanitizer.bypassSecurityTrustHtml(data);
  }

  private attachRowValueChange(control: AbstractControl): void {
    if (!control || this.rowValueChangeAttached.has(control)) return;
    this.rowValueChangeAttached.add(control);

    this.subSink.sink = control.valueChanges.pipe(debounceTime(50)).subscribe(() => {
      // Row might have been removed/reordered
      const index = this.formControl.controls.indexOf(control);
      if (index === -1) return;
      // The blank last row addGridRow appends (and clears) must not steal the current row from the row being edited
      if (index === this.formControl.controls.length - 1 && !hasValue(control)) return;
      this.setCurrentRow(index);
    });
  }
}
