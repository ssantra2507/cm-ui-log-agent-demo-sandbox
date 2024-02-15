import { Component, EventEmitter, Input, OnInit, OnChanges, Output, ViewEncapsulation } from '@angular/core';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FormControl, FormGroup } from '@angular/forms';
import { DictDisplayFields, DictLookupResults } from 'projects/cm-midas-api';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { FocusRestrictionModalComponent } from '../focus-restriction-modal/focus-restriction-modal.component';
import { BsModalService } from 'ngx-bootstrap/modal';

@Component({
  selector: 'cm-app-lookup-new-view',
  templateUrl: './lookup-new.component.html',
  styleUrls: ['./lookup-new.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class LookUpNewViewComponent implements OnInit, OnChanges {
  @Input() focusRestrictionValue: string = '';
  @Output() ClickFocusRestrictionText = new EventEmitter<string>();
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
  constructor(protected dictionaryService: DictionaryService, protected modalService: BsModalService) {
    this.isTabDevice = isIOSDevice();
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

  focusInput() {
    if (this.focusModal.get('focusRestricationField').value !== '') {
      const searchQuery = this.buildSearchValue(this.focusModal.get('focusRestricationField').value);
      this.dictonaryLookServiceCall(searchQuery);
    } else {
      this.tableData = [];
      this.listDisable = false;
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
    this.cancelSubscription = this.dictionaryService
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
      .subscribe((response) => {
        this.tableValues = [];
        if (response?.Results?.Dict?.length > 0) {
          this.listDisable = true;
          this.tableData = response?.Results?.Dict;
          this.tableData.forEach((each) => {
            if (each) {
              this.tableValues?.push({
                DisplayValue: each?.DisplayValue,
                OID: each?.OID,
                isDisable: each?.DisplayValue.length <= 21 ? true : false,
              });
            }
          });
        }
        if (this.cancelSubscription) {
          this.cancelSubscription?.unsubscribe();
        }
      });
  }
  public selectRow(row) {
    this.listDisable = false;
    this.closeIcon = true;
    this.tableData = [];
    this.focusRestrictionValue = row?.DisplayValue;
    this.focusModal.patchValue({
      focusRestricationField: row?.DisplayValue,
    });
  }
  public noRecordSelection() {
    this.focusRestrictionValue = '';
    this.focusModal.patchValue({
      focusRestricationField: '',
    });
  }
  public disableTooltip(elementRef) {
    let cm_TooltipElement = elementRef?.querySelector('.focus-restriction');
    return cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
  }

  openLookUpview() {
    const modalOptions = Utilities.getModalOptions<FocusRestrictionModalComponent>(
      {
        title: 'Focus restrictions dictionary',
        cancelbuttontext: 'Cancel',
      },
      'focus-restriction-dialog modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = false;
    this.modalService.show(FocusRestrictionModalComponent, modalOptions);
  }
}
