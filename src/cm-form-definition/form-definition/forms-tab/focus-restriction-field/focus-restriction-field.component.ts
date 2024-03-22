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
} from '@angular/core';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FormControl, FormGroup } from '@angular/forms';
import { DictDisplayFields, DictLookupResults } from 'projects/cm-midas-api';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { SubSink } from 'subsink';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { debounceTime, switchMap, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

@Component({
  selector: 'cm-app-focus-restriction-field',
  templateUrl: './focus-restriction-field.component.html',
  styleUrls: ['./focus-restriction-field.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class FocusRestrictionFieldComponent implements OnInit, OnChanges, OnDestroy {
  @Input() focusRestrictionValue: string = '';
  @Input() focusRestrictionDropdown: boolean;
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
  private searchInput$ = new Subject<string>();
  tooltipVar: boolean = false;
  constructor(
    protected dictionaryService: DictionaryService,
    private elementRef: ElementRef,
    protected formDefinitionService: FormDefinitionService
  ) {
    this.isTabDevice = isIOSDevice();
    // this.subSink.sink = this.searchInput$
    //   .pipe(
    //     debounceTime(300) // adjust the debounce time (in milliseconds) as needed
    //   )
    //   .subscribe((query) => {
    //     this.dictonaryLookServiceCall(query);
    //   });
    this.isTabDevice = isIOSDevice();
    this.subSink.sink = this.searchInput$
      .pipe(
        debounceTime(300),
        switchMap((query) => this.dictonaryLookServiceCall(query).pipe())
      )
      .subscribe();
  }
  ngOnInit(): void {
    this.focusModal = new FormGroup({
      focusRestricationField: new FormControl(this.focusRestrictionValue),
    });
    this.dictionaryService.getfocusOutObs().subscribe(() => {
      this.listDisable = false;
    });
  }

  ngOnChanges() {
    if (this.focusRestrictionValue) {
      this.closeIcon = true;
    }
  }

  ngOnDestroy() {
    this.subSink.unsubscribe();
  }

  focusInput() {
    const searchQuery = this.buildSearchValue(this.focusModal?.get('focusRestricationField')?.value);
    if (searchQuery) {
      this.searchInput$.next(searchQuery);
    } else {
      this.tableData = [];
      this.listDisable = false;
      this.SelectedData?.emit(null);
    }
  }

  focusOut() {
    this.listDisable = false;
  }

  close() {
    this.closeIcon = false;
    this.focusModal.patchValue({
      focusRestricationField: null,
    });
  }

  onClickFocusRestriction() {
    this.ClickFocusRestrictionText.emit();
  }

  public buildSearchValue(value): string {
    return '[' + value;
  }

  public dictonaryLookServiceCall(inputValue: string, displayFields?: DictDisplayFields) {
    return this.dictionaryService
      .getDictionary(
        DictionaryEnum.FocusRestriction,
        {
          DictNum: DictionaryEnum.FocusRestriction,
          Input: inputValue,
          DisplayFields: displayFields,
          SearchColumn: 'Both',
        },
        false
      )
      .pipe(
        tap((response) => {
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
        })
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

  public disableTooltip(selector: string, elementRef) {
    let cm_TooltipElement = elementRef?.querySelector(selector);
    this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
  }
}
