import {
  Component,
  Input,
  OnInit,
  ViewEncapsulation,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy,
  ViewChild,
  ElementRef,
  OnDestroy,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { MidasFunctions } from 'projects/cm-midas-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { FormGroup } from '@angular/forms';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { SubSink } from 'subsink';
@Component({
  selector: 'cm-app-response-type-subtab-config',
  templateUrl: './response-type-subtab-config.component.html',
  styleUrls: ['./response-type-subtab-config.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseTypeSubtabConfigComponent implements OnInit, OnChanges, OnDestroy {
  @Input() defGridRowData: FormGroup;
  @Input() isInquiryMode;
  @Input() index;
  @Input() selectedResponse;
  @ViewChild('tabElemnt', { read: ElementRef }) tabElemnt: ElementRef;
  @ViewChild('tabElemnt') private _headingTab: TabsetComponent;
  private functionCode;
  private isRDE: boolean = false;
  private rdeFormMandatoryFields;
  private isESD = false;
  tabSetConfig = [];
  responseType;
  responseTypeTabs;
  public activeIndex;

  private subSink = new SubSink();
  constructor(
    private formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService,
    private route: ActivatedRoute,
    private rdeService: RdeService
  ) {}

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.isRDE = this.fieldTabService.isRDEForm(this.functionCode);
    this.rdeFormMandatoryFields = this.rdeService.getRDEFormTypeMandatoryFields(this.functionCode);
    this.isESD = this.functionCode === MidasFunctions.ESD;
    this.responseType = this.defGridRowData?.get('ResponseValidation')?.get('Name')?.value;
    const responseTypeKey = this.functionCode === 'FD' ? this.defGridRowData?.get('Type') : this.functionCode;
    this.responseTypeTabs = this.formDefinitionService?.getResponseTypeSubtabConfig(responseTypeKey, this.isRDE);
    this.updateResponseTab();
    this.checkMandatoryField();
    this.subSink.sink = this.formDefinitionService.customization$.subscribe(() => {
      this.tabSelect();
    });
  }

  private checkMandatoryField() {
    if (this.isMandatoryFieldDisabled(this.defGridRowData) || this.isReadOnlyDisabled(this.responseType)) {
      this.defGridRowData?.get('Mandatory')?.disable();
    } else {
      this.defGridRowData?.get('Mandatory')?.enable();
    }
  }
  private updateResponseTab() {
    Object.keys(this.responseTypeTabs).forEach((tabKey) => {
      if (tabKey === this.responseType) {
        const headerData = this.responseTypeTabs[tabKey]?.split('|');
        if (headerData && headerData.length > 0) {
          this.tabSetConfig = headerData.map((tabName, index) => {
            return { tabTitle: tabName, id: index };
          });
        }
      }
    });
  }

  public isMandatoryFieldDisabled(rowData) {
    let isDisabled: boolean = false;
    isDisabled =
      this.fieldTabService?.checkRDEDBFormFields(rowData, this.isRDE, this.rdeFormMandatoryFields) ||
      rowData?.value?.SystemField;
    return isDisabled;
  }

  public isReadOnlyDisabled(resType: string): boolean {
    let isReadOnlyEnabled: boolean = false;
    isReadOnlyEnabled =
      this.isInquiryMode || this.formDefinitionService?.checkValidity(resType, 'ExcludeFromMandatory');
    return isReadOnlyEnabled;
  }
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.selectedResponse?.currentValue) {
      this.responseType = changes?.selectedResponse?.currentValue?.responseType;
      this.tabSetConfig = [];
      if (this.responseTypeTabs) {
        this.updateResponseTab();
      }
      this.checkMandatoryField();
    }
  }

  checkSubTabshow(tabName) {
    return this.tabSetConfig.length > 0 && this.tabSetConfig.filter((tab) => tab.tabTitle === tabName).length > 0;
  }
  tabSelect(selectedTab?: string) {
    let errortabs = this.fieldTabService?.validateTab(this.tabSetConfig, this.defGridRowData);
    const errorTabsList = this.tabElemnt?.nativeElement?.querySelectorAll('.midastab-invalid');
    errorTabsList.forEach((list) => {
      list.classList.remove(`midastab-invalid`);
    });

    if (errortabs?.length > 0) {
      let i = 0;

      errortabs?.forEach((tab) => {
        this.tabElemnt?.nativeElement
          ?.querySelector(`#${tab?.tabTitle}-link`)
          ?.parentElement?.classList?.add(`midastab-invalid`);
        // eslint-disable-next-line @typescript-eslint/no-unused-expressions
        if (i === 0 && selectedTab === undefined) {
          this._headingTab.tabs[tab?.id].active = true;
          i++;
        }
      });
    }
  }
  tabName(index, item) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return item?.index;
  }
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
