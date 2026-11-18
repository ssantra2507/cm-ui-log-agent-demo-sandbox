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
  ChangeDetectorRef,
  inject,
  NgZone,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Dictionary, MidasFunctions } from 'projects/cm-midas-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { FormGroup } from '@angular/forms';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { SubSink } from 'subsink';
import { BsModalService } from 'ngx-bootstrap/modal';
import { YesNoResponseTypes } from 'src/cm-model/form-definition';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { ResponseTypeSubtabConfigTestIds } from './response-type-subtab-config.testids';

/** The response types legacy gives the Single/Multi-Select tab (`UserFormDefinition.vb:7610`). */
const SelectResponseTypes = ['SELECT MULTIPLE', 'SELECT SINGLE', 'DROP DOWN SINGLE SELECT'];

export interface TabConfig {
  tabTitle: string;
  id: number;
  active: boolean;
}
@Component({
  standalone: false,
  selector: 'cm-app-response-type-subtab-config',
  templateUrl: './response-type-subtab-config.component.html',
  styleUrls: ['./response-type-subtab-config.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseTypeSubtabConfigComponent implements OnInit, OnChanges, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = ResponseTypeSubtabConfigTestIds;


  @Input() defGridRowData: FormGroup;
  @Input() isInquiryMode;
  @Input() index;
  @Input() selectedResponse;
  /** Whether this row's Member Of container is a GRID. Drives dropping Explorer from the Yes/No family's
   * tab set — see `YesNoResponseTypes`. */
  @Input() isMemberOfGrid = false;
  @ViewChild('tabElemnt', { read: ElementRef }) tabElemnt: ElementRef;
  @ViewChild('tabElemnt') private _headingTab: TabsetComponent;
  private functionCode;
  private isRDE: boolean = false;
  private rdeFormMandatoryFields;
  private isESD = false;
  /** Medical Records Definition (`MRS`): legacy `FocusDefinition.vb`'s Single/Multi-Select tab, not `UserFormDefinition`'s. */
  public isMrs = false;
  public tabSetConfig = [];
  /** An RDE database TEXT row: the Text tab's inputs are read-only (L-F9) — see `updateResponseTab`. */
  public isTextTabReadonly = false;
  private responseType;
  private responseTypeTabs;
  private selectedTerm;
  private subSink = new SubSink();
  /** Keyoti spell-check iframe documents already given a scrollbar-cursor listener. */
  private hookedIframeDocs = new WeakSet<Document>();
  /** Removes every iframe-document listener on destroy. */
  private iframeListenerAbort = new AbortController();
  private readonly ngZone = inject(NgZone);
  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);

  constructor(
    private formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService,
    private route: ActivatedRoute,
    private rdeService: RdeService,
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef
  ) {
    // Both pointer handlers only touch the DOM. As @HostListeners every mouse move over the panel ran a full app
    // tick, so bind them outside the zone; the abort signal removes them on destroy.
    const host = this.hostRef.nativeElement;
    const opts = { signal: this.iframeListenerAbort.signal };
    this.ngZone.runOutsideAngular(() => {
      host.addEventListener('mousemove', (e: MouseEvent) => this.onTextareaMouseMove(e), opts);
      host.addEventListener('mouseover', (e: MouseEvent) => this.onSpellCheckIframeMouseOver(e), opts);
    });
  }

  /** A ::-webkit-scrollbar-styled scrollbar takes the textarea's I-beam cursor and ignores `cursor` itself,
   * so flag the textarea while the pointer is past its client box (i.e. over the scrollbar track/thumb). */
  onTextareaMouseMove(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target?.matches('#cm_dataEntryPrompt textarea.form-control, #cm_criteriaInstructions textarea.form-control')) {
      return;
    }
    const onScrollbar = event.offsetX >= target.clientWidth || event.offsetY >= target.clientHeight;
    target.classList.toggle('scrollbar-hover', onScrollbar);
  }

  /** Once focused, Keyoti spell-as-you-type swaps the textarea for an editable `<iframe>` whose mouse events never
   * reach the host listener above, so hook the iframe's own document the first time the pointer enters it. */
  onSpellCheckIframeMouseOver(event: MouseEvent): void {
    const iframe = event.target as HTMLIFrameElement;
    if (iframe?.tagName !== 'IFRAME' || !iframe.closest('#cm_dataEntryPrompt, #cm_criteriaInstructions')) {
      return;
    }
    const doc = iframe.contentDocument;
    if (!doc || this.hookedIframeDocs.has(doc)) {
      return;
    }
    this.hookedIframeDocs.add(doc);
    doc.addEventListener('mousemove', (e: MouseEvent) => {
      // Only <html>/<body> own the iframe's scrollbar; inline text nodes report clientWidth 0.
      const el = e.target as HTMLElement;
      const isScrollOwner = el === doc.documentElement || el === doc.body;
      const onScrollbar = isScrollOwner && (e.offsetX >= el.clientWidth || e.offsetY >= el.clientHeight);
      doc.documentElement.style.cursor = onScrollbar ? 'default' : '';
      if (doc.body) {
        doc.body.style.cursor = onScrollbar ? 'default' : '';
      }
    }, { signal: this.iframeListenerAbort.signal });
  }

  ngOnInit(): void {
    // AB#1778938: a create from the combined RDE listing runs under `RDED` until the type is picked, and the
    // editor then swaps the code with `location.go`, which leaves this route snapshot on `RDED`. Under `RDED`
    // the panel resolves no tab set and renders blank, so take the code the editor resolved instead.
    const routeCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.functionCode =
      routeCode === MidasFunctions.RDED ? (this.fieldTabService?.functionCode ?? routeCode) : routeCode;
    this.isRDE = this.fieldTabService.isRDEForm(this.functionCode);
    this.rdeFormMandatoryFields = this.rdeService.getRDEFormTypeMandatoryFields(this.functionCode);
    this.isESD = this.functionCode === MidasFunctions.ESD;
    this.isMrs = this.functionCode === MidasFunctions.MRS;
    this.responseType = this.defGridRowData?.get('ResponseValidation')?.get('Name')?.value;

    const responseTypeKey =
      this.functionCode === 'FD' && this.fieldTabService.formType ? this.fieldTabService.formType : this.functionCode;
    this.responseTypeTabs = this.formDefinitionService?.getResponseTypeSubtabConfig(responseTypeKey, this.isRDE);
    this.updateResponseTab();
    this.checkMandatoryField();
    this.subSink.sink = this.formDefinitionService?.customization$?.subscribe(() => {
      this.selectMultple();
    });
    this.subSink.sink = this.fieldTabService?.selectTerm?.subscribe((data) => {
      this.selectedTerm = data;
    });
  }

  private checkMandatoryField() {
    if (this.isMandatoryFieldDisabled(this.defGridRowData) || this.isReadOnlyDisabled(this.responseType)) {
      this.defGridRowData?.get('Mandatory')?.disable();
    } else if (!this.isRDE) {
      // RDE: the Fields tab owns Required's lock (a required DB field is always checked and disabled), and
      // this panel's cached required list may be empty, so re-enabling here could unlock that row.
      this.defGridRowData?.get('Mandatory')?.enable();
    }
  }
  private updateResponseTab() {
    Object.keys(this.responseTypeTabs).forEach((tabKey) => {
      if (tabKey === this.responseType) {
        let headerData = this.responseTypeTabs[tabKey]?.split('|');
        if (this.isMemberOfGrid && YesNoResponseTypes.includes(this.responseType)) {
          headerData = headerData?.filter((tabName) => tabName !== 'Explorer');
        }
        // L-F9, legacy `UserFormDefinition.vb:7577-7589`: an RDE module field (and an RDEEHE 3-part sub-field)
        // takes its text format from the database, so legacy removes the Text tab. A user field keeps it.
        if (this.isRDE && this.responseType === 'TEXT' && this.isRdeModuleField()) {
          headerData = headerData?.filter((tabName) => tabName !== 'Text');
        }
        this.isTextTabReadonly = this.isRDE && this.responseType === 'TEXT' && this.isRdeDbField();
        // Legacy `:7773-7779`: the RDE module field `Facility` (Facility dictionary) has no Single/Multi-Select
        // tab. A user field that uses the Facility dictionary keeps it.
        if (this.isRDE && SelectResponseTypes.includes(this.responseType) && this.isRdeFacilityModuleField()) {
          headerData = headerData?.filter((tabName) => tabName !== 'Single/Multi-Select');
        }
        if (headerData && headerData.length > 0) {
          // The remembered tab can have been filtered out of this tab set — Explorer disappears once the row
          // is a member of a GRID. Falling back to the first tab keeps one tab selected; without it every
          // `active` below is false and the tabset renders with nothing open.
          const subTabKey = this.defGridRowData?.get('subTabKey');
          if (subTabKey?.value && !headerData.includes(subTabKey.value)) {
            subTabKey.setValue(headerData[0], { emitEvent: false });
          }
          const activeTab = subTabKey?.value;
          this.tabSetConfig = headerData.map((tabName, index) => {
            return {
              tabTitle: tabName,
              id: index,
              active: activeTab ? tabName === activeTab : index === 0,
            };
          });
        }
      }
    });
  }

  private isRdeModuleField(): boolean {
    const kind = this.fieldTabService?.rdeFieldKind(this.defGridRowData, this.functionCode);
    return kind === 'module' || kind === 'ehSub';
  }

    /** Same test as the Fields tab's `isRdeDbRow`: anything that is not a formatting row. */
  private isRdeDbField(): boolean {
    return this.fieldTabService?.rdeFieldKind(this.defGridRowData, this.functionCode) !== 'formatting';
  }

  private isRdeFacilityModuleField(): boolean {
    return (
      this.fieldTabService?.rdeFieldKind(this.defGridRowData, this.functionCode) === 'module' &&
      this.defGridRowData?.get('DictionaryNumber')?.value === Dictionary.Facility501
    );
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
    } else if (changes?.isMemberOfGrid && !changes?.isMemberOfGrid?.firstChange && this.responseTypeTabs) {
      this.updateResponseTab();
    }
  }

  checkSubTabshow(tabName) {
    return this.tabSetConfig.length > 0 && this.tabSetConfig.filter((tab) => tab.tabTitle === tabName).length > 0;
  }

  updateTabConfigs(tabConfigs: TabConfig[], mappings: { [key: string]: string }): TabConfig[] {
    return tabConfigs?.map((item) => {
      const updatedTabTitle = mappings[item.tabTitle];
      return updatedTabTitle ? { ...item, tabTitle: updatedTabTitle } : item;
    });
  }

  tabSelect(selectedTab?: string) {
    this.defGridRowData.get('subTabKey')?.setValue(selectedTab);

    const tabTitleMappings = {
      Categorical: 'CategoricalFields',
      'Radio Group': 'RadioGroups',
      Computed: 'ComputedFields',
    };

    const updatedTabSetConfig = this.updateTabConfigs(this.tabSetConfig, tabTitleMappings);

    let errortabs = this.fieldTabService?.validateTab(updatedTabSetConfig, this.defGridRowData);
    const errorTabsList = this.tabElemnt?.nativeElement?.querySelectorAll('.midastab-invalid');
    errorTabsList?.forEach((list) => {
      list.classList.remove(`midastab-invalid`);
    });

    errortabs = this.updateTabConfigs(errortabs, {
      CategoricalFields: 'Categorical',
      RadioGroups: 'RadioGroup',
      ComputedFields: 'Computed',
    });

    if (errortabs?.length > 0) {
      let i = 0;
      this.fieldTabService?.tabvalid?.next(true);
      errortabs?.forEach((tab) => {
        this.tabElemnt?.nativeElement
          ?.querySelector(`#${tab?.tabTitle?.replace('/', '-')}-link`)
          ?.parentElement?.classList?.add(`midastab-invalid`);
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
    this.iframeListenerAbort.abort();
  }
  selectMultple() {
    this.fieldTabService?.tabvalid?.next(true);
    let selectedTerm = this.defGridRowData?.get('DictTermsToUse').value;
    const message =
      'No Subcriteria terms have been entered for ' + this.defGridRowData?.get('Criteria')?.value + '.';
    let subCriteria: boolean = false;
    // MRS has no Terms and no required Subcriteria (legacy `FocusDefinition.vb:2556`), so nothing to warn about.
    if (!this.isMrs && selectedTerm === 'Selected') {
      subCriteria = this.subCriteriaNullCkeck('SubCriteria');
    }
    if (!this.isMrs && selectedTerm === 'BeginEnd') {
      subCriteria =
        this.subCriteriaNullCkeck('SubCriteriaBeginWith') || this.subCriteriaNullCkeck('SubCriteriaEndWith');
    }
    // Elapsed rows deliberately raise nothing here. The three elapsed tabs state the requirement in place
    // — see `ELAPSED_RANGE_REQUIRED_MESSAGE` on `ElapsedComponent` — so an incomplete start/end range is
    // something the designer has already been told about and is free to leave that way. This used to
    // interrupt with "No start/end … defined for X" in a modal on every response-type change.
    if (subCriteria && this.selectedTerm && this.defGridRowData?.status !== 'INVALID') {
      this.fieldTabService?.selectMultiple?.next(true);
      this.fieldTabService?.selectTerm?.next(false);
      const modalOptions = this.formDefinitionService.modalWindowConfig(message, false);
      modalOptions.ignoreBackdropClick = true;
      const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

      let removeData = this.modalService?.onHide?.subscribe(() => {
        if (this.fieldTabService?.modalServiceResposeCheck(responseTypeChangeModelRef)) {
          this.fieldTabService?.tabvalid?.next(false);
          this.fieldTabService?.selectMultiple?.next(false);

          this.cdRef.detectChanges();
          removeData.unsubscribe();
        }
      });
    } else {
      if (this.defGridRowData?.status !== 'INVALID') {
        this.fieldTabService?.tabvalid?.next(false);
      }

      this.tabSelect();
    }
  }

  subCriteriaNullCkeck(selectedValue) {
    let hasvalue: boolean = true;
    // eslint-disable-next-line no-unsafe-optional-chaining
    for (const item of this.defGridRowData?.get(selectedValue)?.value) {
      if (typeof item[selectedValue]?.Name !== 'undefined') {
        return false;
      }
    }
    return hasvalue;
  }
}
