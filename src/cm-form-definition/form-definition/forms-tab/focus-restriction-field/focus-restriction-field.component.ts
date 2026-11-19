import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  OnChanges,
  Output,
  ViewEncapsulation,
  ElementRef,
  ViewChild,
  OnDestroy,
  ChangeDetectionStrategy
} from '@angular/core';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FormControl, FormGroup } from '@angular/forms';
import { DictDisplayFields, DictLookupResults } from 'projects/cm-midas-api';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { SubSink } from 'subsink';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { switchMap } from 'rxjs';
import { FormDefinitionComponent } from '../../formdefinition/form-definition.component';
import { FocusRestrictionFieldTestIds } from './focus-restriction-field.testids';

@Component({
  standalone: false,
  selector: 'cm-app-focus-restriction-field',
  templateUrl: './focus-restriction-field.component.html',
  styleUrls: ['./focus-restriction-field.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class FocusRestrictionFieldComponent implements OnInit, OnChanges, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = FocusRestrictionFieldTestIds;


  @Input() focusRestrictionValue: string = '';
  @Input() focusRestrictionDropdown: boolean;
  /** Read-only definition. `focusModal` is local, so `theForm.disable()` never reaches it. */
  @Input() disabled = false;
  @ViewChild('Description') tooltip: TooltipDirective;
  @Output() ClickFocusRestrictionText = new EventEmitter<string>();
  @Output() SelectedData = new EventEmitter<string>();
  protected focusModal: FormGroup;
  protected listDisable: boolean = false;
  protected closeIcon: boolean = false;
  protected TooltipDisable: boolean;
  protected beginValue: string = '';
  protected containsValue: string = '';
  public tableData: DictLookupResults['Results'][];
  public tableValues = [];
  public isTabDevice: boolean = false;
  public cancelSubscription;
  private subSink = new SubSink();
  tooltipVar: boolean = false;
  constructor(
    protected dictionaryService: DictionaryService,
    private elementRef: ElementRef,
    protected formDefinitionService: FormDefinitionService,
    protected formDefinition: FormDefinitionComponent
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    this.focusModal = new FormGroup({
      focusRestricationField: new FormControl({ value: this.focusRestrictionValue, disabled: this.disabled }),
    });
    // `DictionaryService` is root-provided: an untracked subscription kept this field, and through its
    // injected `FormDefinitionComponent` the whole destroyed screen, alive after the pill closed.
    this.subSink.sink = this.dictionaryService.getfocusOutObs().subscribe(() => {
      this.listDisable = false;
    });

    this.subSink.sink = this.focusModal
      .get('focusRestricationField')
      .valueChanges?.pipe(switchMap((query) => this.dictonaryLookServiceCall('[' + query)))
      .subscribe((response) => {
        this.tableValues = [];
        if (response?.Results?.Dict?.length > 0) {
          this.listDisable = true;
          this.tableData = response?.Results?.Dict;
          this.tableData.forEach((data) => {
            if (data) {
              this.tableValues?.push({
                DisplayValue: data?.DisplayValue,
                OID: data?.OID,
                isDisable: data?.DisplayValue.length <= 21 ? true : false,
                Code: data?.Code,
              });
            }
          });
        }
        if (this.focusModal?.get('focusRestricationField')?.value === '')
        {
          this.SelectedData?.emit(null);
        }
      });
  }

  ngOnChanges() {
    if (this.focusRestrictionValue) {
      this.closeIcon = true;
    }
    // `emitEvent: false`: a `valueChanges` emit here would fire the dictionary lookup and open the list.
    const field = this.focusModal?.get('focusRestricationField');
    if (field && this.disabled && field.enabled) {
      field.disable({ emitEvent: false });
    } else if (field && !this.disabled && field.disabled) {
      field.enable({ emitEvent: false });
    }
  }

  ngOnDestroy() {
    this.subSink.unsubscribe();
  }

  focusOut() {
    this.listDisable = false;
  }

  /** Clear X: empties the field and the selection. `emitEvent: false` so it doesn't fire the lookup. */
  close() {
    this.closeIcon = false;
    this.listDisable = false;
    this.focusRestrictionValue = '';
    this.focusModal.patchValue({ focusRestricationField: '' }, { emitEvent: false });
    this.SelectedData.emit(null);
  }

  onClickFocusRestriction() {
    if (this.disabled) {
      return;
    }
    this.ClickFocusRestrictionText.emit();
  }

  public dictonaryLookServiceCall(inputValue: string, displayFields?: DictDisplayFields) {
    return this.dictionaryService.getDictionary(
      DictionaryEnum.FocusRestriction,
      {
        DictNum: DictionaryEnum.FocusRestriction,
        Input: inputValue,
        DisplayFields: displayFields,
        SearchColumn: 'Both',
      },
      false
    );
  }
  public selectRow(row) {
    this.listDisable = false;
    this.closeIcon = true;
    this.tableData = [];
    this.focusRestrictionValue = row?.DisplayValue;
    this.focusModal.patchValue({
      focusRestricationField: row?.DisplayValue,
    });
    this.SelectedData.emit(row);
  }
  public noRecordSelection() {
    this.focusRestrictionValue = '';
    this.focusModal.patchValue({
      focusRestricationField: '',
    });
  }

  public disableTooltip(selector: string, elementRef, dropdownStatus) {
    let cm_TooltipElement = elementRef?.querySelector(selector);
    if (dropdownStatus === false) {
      this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth ? true : false;
    } else {
      let cm_TooltipElement_Code = elementRef?.querySelector('.drop-down-list .oid-wrapper');
      this.tooltipVar =
        cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth &&
        cm_TooltipElement_Code?.offsetWidth >= cm_TooltipElement_Code?.scrollWidth
          ? true
          : false;
    }
  }
}
