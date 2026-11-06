import { CommonModule, formatDate } from '@angular/common';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  HostBinding,
  HostListener,
  Input,
  OnDestroy,
  OnChanges,
  OnInit,
  Output,
  Renderer2,
  ViewChild,
  effect,
  EffectRef,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
} from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';
import { isIOSDevice, ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Router } from '@angular/router';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SubSink } from 'subsink/dist/subsink';
import { ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { debounceTime, filter, of, switchMap } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

interface DocumentListResponse {
  Items: unknown[];
  PageCount: number;
}

@Component({
  selector: 'cm-app-document-list',
  standalone: true,
  imports: [ReactiveFormsModule, GridComponent, CommonModule, CmCoreModule, TooltipModule],
  templateUrl: './document-list.component.html',
  styleUrl: './document-list.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DocumentListComponent implements OnInit, OnChanges, OnDestroy {
  @Input() theForm: FormGroup;
  @Input() popOutStatus: boolean;
  @Output() pageChange = new EventEmitter<{ totalPages: number; currentPage: number }>();
  @Input() patientOID: number;
  @Input() encounterOID: number;
  @Input() formOID: number;
  @Input() episodeOID: number;
  @Input() documentLength: number;
  @Input() functionCode;
  @Input() isInquiryMode: boolean;
  @Input() nonPatientName: string = null;
  @Input() extID: string;
  // using these dummyvariables to show the behavior of grid data on search and clear action button
  // will be removed once we integrate actual api based on document, group document , function, patient and encounter
  @Input() docListUtilityPayload: ReporTrackDocumentListQuery;
  @Input() isDocListUtility: boolean = false;
  discardCleanupFromUtility: boolean = false;
  @Input() styleGrid: boolean = false;
  @Input() typeOfSelection: string;
  @HostBinding('class.style-grid') get isStyleGrid() {
    return this.styleGrid;
  }
  isTabDevice: boolean;
  currentPage: number = 1;
  public subSink = new SubSink();
  @ViewChild('documentComment') private documentComment: CommentComponent;
  @ViewChild(GridComponent) public gridComponent: GridComponent;
  public tableParam: pTableParameters;
  currentIndex: number = -1;
  lastValidCurrentIndex: number = -1;
  expandedRowIndex = {};
  expandedRow: boolean = false;
  public commentOverride: boolean = false;
  public spellCheckerInit = false;
  public tableData: Array<customTable>;
  public secureDocumentComments: boolean = true;
  public allowDelete: boolean = false;
  public valueData: ReporTrackDocumentListQuery;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  attachModalRef: BsModalRef;
  public messageRef: BsModalRef<MessageComponent>;
  public Closed: boolean;
  private storageKey: string;
  public sortField: string = '';
  public sortOrder: number = 1;
  public isPortrait: boolean = true;
  public isIpadAir: boolean = false;
  invalidDocumentOID: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  savedData: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  targetPage: any;
  listOfDocumentEffect: EffectRef;
  indexAndDocId: (string | number)[] = [-1, -1];
  expandedDocumentOID: number;
  isLoading: boolean = false;
  @HostBinding('class.style-resolution') get isStyleresolution() {
    return !this.isTabDevice && window.screen.height <= 864 && !this.popOutStatus && !this.styleGrid;
  }
  @HostBinding('class.style-resolution-popout') get isStyleresolutionpopout() {
    return !this.isTabDevice && window.screen.height <= 864 && !this.styleGrid;
  }
  constructor(
    protected authenticationService: AuthenticationService,
    private uiControlService: UIControlComponentService,
    public coreService: CoreService,
    private el: ElementRef,
    private renderer: Renderer2,
    private modalService: BsModalService,
    protected documentService: DocumentService,
    private router: Router,
    protected fb: UntypedFormBuilder,
    private customValidators: CMValidators,
    public breakpointObserver: BreakpointObserver,
    private sidebarCommentService: SidebarCommentsService
  ) {
    this.listOfDocumentEffect = effect(() => {
      const triggerListOfDocuments = this.coreService.listOfDocument();
      if (triggerListOfDocuments) {
        this.generateListOfDocuments(true);
      }
    });

    this.isTabDevice = isIOSDevice();
    if (this.isTabDevice && window.screen.width === 820 && window.screen.height === 1180) {
      this.isIpadAir = true;
    }
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Documents',
          headerCssClass: 'document-width-fix',
          isSortEnabled: true,
        },
        formControl: 'DocumentName',
      },
      {
        tableHeader: {
          headerName: 'Date generated',
          headerCssClass: 'width-fix',
          isSortEnabled: true,
        },
        formControl: 'SentDate',
      },
      {
        tableHeader: {
          headerName: 'Generated by',
          headerCssClass: 'generated-by',
          isSortEnabled: true,
        },
        formControl: 'SentBy',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'documentList',
      dataKey: 'value.FieldID',
      columnResizeMode: 'expand',
      lazy: true,
      scrollHeight: 518,
      selectionMode: 'single',
      compareSelectionBy: 'equals',
      reorderableColumns: true,
      editMode: '',
      rowExpandMode: 'single',
      expandableRows: true,
      emptyGridMessage: 'No data has been added.',
      SelectionRequired: false,
      heightPro: this.getTableHeight(),
      actionsButton: true,
      pagination: true,
      tooltipEnable: true,
      expandViewGrid: true,
      documentTotalCount: 1,
      documentList: true,
      currentPage: this.currentPage,
      isLoading: false,
      headerConfigSort: [
        { field: 'DocumentName', dataType: 'string' },
        { field: 'SentDate', dataType: 'date' },
        { field: 'SentBy', dataType: 'string', isDictionary: true },
      ],
    };
  }

  @HostListener('window:resize')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onResize() {
    this.breakpointObserver.observe(['(max-width: 1024px)']).subscribe((state: BreakpointState) => {
      this.isPortrait = state.matches ? true : false;
      this.tableParam = {
        ...this.tableParam,
        isPortrait: this.isPortrait,
        tableHeight: this.getTableHeight(),
      };
    });
  }
  ngOnChanges(): void {
    if (this.isDocListUtility) {
      this.tableParam = {
        ...this.tableParam,
        emptyGridMessage: 'No records to display',
        documentTotalCount: 4,
      };
      this.valueData = this.docListUtilityPayload;
      this.generateListOfDocuments(true);
    } else {
      this.tableParam = {
        ...this.tableParam,
        documentTotalCount: 10,
      };
    }
    if (this.isTabDevice || window.screen.height <= 864) {
      this.tableParam = {
        ...this.tableParam,
        tableHeight: this.getTableHeight(),
      };
    }
  }
  countOfList() {
    // Use documentgroupCount for Document Group from documentlist-utility, otherwise use documentCount
    const countObservable =
      this.isDocListUtility && this.typeOfSelection === 'Document Group'
        ? this.documentService?.documentgroupCount(this.valueData)
        : this.documentService?.documentCount(this.valueData,'CMDL');

    this.subSink.sink = countObservable.subscribe((res) => {
      if (res !== null) {
        if (this.isDocListUtility) {
          this.currentPage = this.valueData?.CurPage || 1;
        }
        this.tableParam = {
          ...this.tableParam,
          documentLength: res,
          currentPage: this.currentPage,
        };
        this.coreService.countOfDocument?.set(false);
      }
    });
  }
  ngOnInit(): void {
    this.storageKey = this.styleGrid
      ? `docList_CMDL`
      : `docList_${this.patientOID}_${this.encounterOID}_${this.formOID || this.episodeOID || this.extID || 0}`;
    this.tableParam.documentLength = this.documentLength;
    this.onResize();
    this.savedData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    this.targetPage = this.savedData.invalidPage || 1;
    this.subSink.sink = this.coreService.fileDirty.subscribe((res) => {
      if (res && !this.isInquiryMode) {
        const formArray = (this.theForm as unknown as FormArray)?.at(this.currentIndex) as FormGroup;
        formArray?.get('Files')?.markAsDirty();
        formArray?.get('Files')?.markAllAsTouched();
      }
    });
    let funCodes = this.functionCode?.endsWith('I')
      ? this.authenticationService.cmFunctions.getEditFromView(this.functionCode)
      : this.functionCode;
    let codeArray = Array.isArray(funCodes)
      ? funCodes
      : typeof funCodes === 'string' && funCodes.includes(',')
      ? funCodes.split(',').map((Arcodes) => Arcodes.trim())
      : [funCodes];

    const codes = ['FEE', 'FPE', 'FCI'];
    if (codes?.some((Comparecode) => String(funCodes)?.includes(Comparecode)) && codeArray.length > 1) {
      this.subSink.sink = this.coreService.focusFunctionCode.subscribe((funCode) => {
        funCodes = funCode;
      });
    }
    if (!this.isDocListUtility) {
      //changing the function code to entry function code to get the values of the list, still it will be opened in inquiry mode as we are making form readonly as per inquiry access and parallel lock mode access
      this.valueData = {
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        FunctionCode: funCodes?.trim(),
        PatientOID: this.patientOID,
        EncounterOID: this.encounterOID,
        FocusOID: this.formOID,
        CurPage: this.targetPage,
        PageSize: 10,
        Product: 'Angular',
        NonPatientName: this.nonPatientName,
      };
      this.generateListOfDocuments(true);
    }
    this.currentPage = this.targetPage;
    this.subSink.sink = this.sidebarCommentService.getDocumentSidebarStatus().subscribe((state: boolean) => {
      if (!state) {
        this.storeCurrentPageData();
      }
    });
    this.subSink.sink = this.sidebarCommentService.getDocumentDetails().subscribe((details) => {
      if (details && typeof details === 'object' && 'discardCleanup' in details) {
        this.discardCleanupFromUtility = (details as { discardCleanup?: boolean }).discardCleanup ?? false;
      }
    });

    this.allowDelete = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'DLDEL',
      true,
      false,
      false,
      false
    );
  }

  generateListOfDocuments(forAddDocumentToList?: boolean) {
    let hasError = false;
    let observable$;
    if (this.typeOfSelection === 'Document Group') {
      observable$ = this.documentService?.documentGenerateGroupList(this.valueData);
    } else {
      observable$ = this.documentService?.documentGenerateList(this.valueData);
    }
    this.isLoading = true;
    this.tableParam = { ...this.tableParam, isLoading: true };
    this.subSink.sink = observable$.subscribe({
      next: (response) => {
        if (response) {
          this.tableParam.currentPage = this.currentPage;
          this.createFormArrayFromItems(response.Items);
          if (forAddDocumentToList) {
            this.countOfList();
            this.coreService.countOfDocument.set(true);
            this.coreService.listOfDocument.set(false);
          }
          this.restorePageData();
          if (this.gridComponent && this.currentIndex >= 0) {
            let collpaseIndex: number = -1;
            this.gridComponent.closeRowExpansion(collpaseIndex);
          }
          this.savedData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
          if (
            (this.savedData.invalidPage && this.savedData.invalidDocumentOID) ||
            this.savedData?.expandedDocumentOID?.[1]
          ) {
            setTimeout(() => {
              const formArray = this.theForm as unknown as UntypedFormArray;
              const targetIndex = formArray?.controls.findIndex(
                (control) =>
                  control.get('DocumentOID')?.value ===
                  (this.savedData.invalidDocumentOID || this.savedData?.expandedDocumentOID?.[1])
              );
              if (targetIndex >= 0) {
                this.gridComponent?.rowExpand(targetIndex, true);
                this.currentIndex = targetIndex;
                hasError = this.savedData.invalidDocumentOID ? true : false;
                this.navigateButtons(hasError);
              }
            }, 100);
          }
        }
        this.isLoading = false;
        this.tableParam = { ...this.tableParam, isLoading: false };
      },
      error: (err) => {
        console.error('Error loading document list:', err);
        this.isLoading = false;
        this.tableParam = { ...this.tableParam, isLoading: false };
      },
    });
  }

  private setCommentsTemplate(index) {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: false,
      templateFunction: '',
      inSidebar: true,
      showNewCommentLabel: true,
      id: 'DocumentComment' + index,
    });
  }
  public getSelectedRowIndex(event: number) {
    if (event !== undefined) {
      const invalidComment = this.validateDocumentComments(event);
      this.indexAndDocId = [Number(event), Number(invalidComment.documentOID)];
      if (this.storageKey) {
        const expandedDoc = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
        expandedDoc.expandedDocumentOID = this.indexAndDocId;
        sessionStorage.setItem(this.storageKey, JSON.stringify(expandedDoc));
      }
      if (invalidComment.hasError) {
        this.currentIndex = invalidComment.firstErrorIndex;
        this.setCommentsTemplate(this.currentIndex);
      } else {
        this.currentIndex = event;
        if (this.isTabDevice && this.lastValidCurrentIndex >= 0) {
          this.currentIndex = this.currentIndex >= 0 ? this.currentIndex : this.lastValidCurrentIndex;
        }
        if (this.currentIndex >= 0) {
          this.lastValidCurrentIndex = this.currentIndex;
          this.setCommentsTemplate(this.currentIndex);
        }
      }
      const wrapper = this.el.nativeElement.querySelector('.p-datatable .p-datatable-wrapper');
      if (wrapper && this.currentIndex >= 0) {
        this.expandedRow = true;
        if (this.isIpadAir && this.isTabDevice && this.isPortrait && !this.popOutStatus) {
          this.renderer.setAttribute(
            wrapper,
            'style',
            `overflow-y: visible !important; max-height: ${this.styleGrid ? '224px' : '245px'} !important`
          );
        } else if (this.isTabDevice && this.isPortrait && !this.popOutStatus) {
          this.renderer.setAttribute(
            wrapper,
            'style',
            `overflow-y: visible !important; max-height: ${this.styleGrid ? '224px' : '278px'} !important`
          );
        } else if (this.isTabDevice && this.popOutStatus) {
          this.renderer.setAttribute(wrapper, 'style', 'overflow-y: visible !important; max-height: 515px !important');
        } else if (this.isIpadAir && this.isTabDevice && !this.isPortrait && !this.popOutStatus) {
          this.renderer.setAttribute(
            wrapper,
            'style',
            `overflow-y: auto !important; max-height:  ${this.styleGrid ? '224px' : '440px'} !important`
          );
        } else if (!this.isIpadAir && this.isTabDevice && !this.isPortrait && !this.popOutStatus) {
          this.renderer.setAttribute(
            wrapper,
            'style',
            `overflow-y: auto !important; max-height: ${this.styleGrid ? '224px' : '545px'}!important`
          );
        } else {
          this.renderer.setAttribute(
            wrapper,
            'style',
            `overflow-y: visible !important; max-height: ${this.styleGrid ? '224px' : '505px'} !important`
          );
        }
      }
    }
  }

  public collapseAttempted() {
    const wrapper = this.el.nativeElement.querySelector('.p-datatable .p-datatable-wrapper');
    if (wrapper) {
      if (this.isIpadAir && this.isTabDevice && this.isPortrait && !this.popOutStatus) {
        this.renderer.setAttribute(wrapper, 'style', 'overflow-y: visible !important; max-height: 245px !important');
      } else if (this.isTabDevice && this.isPortrait && !this.popOutStatus) {
        this.renderer.setAttribute(
          wrapper,
          'style',
          `overflow-y: visible !important; max-height:${this.styleGrid ? '224px' : '278px'} !important`
        );
      } else if (this.isIpadAir && this.isTabDevice && !this.isPortrait && !this.popOutStatus && !this.styleGrid) {
        this.renderer.setAttribute(wrapper, 'style', 'overflow-y: auto !important; max-height: 440px !important');
      } else if (!this.isIpadAir && this.isTabDevice && !this.isPortrait && !this.popOutStatus && !this.styleGrid) {
        this.renderer.setAttribute(wrapper, 'style', 'overflow-y: auto !important; max-height: 546px !important');
      } else {
        this.renderer.setAttribute(
          wrapper,
          'style',
          `overflow-y: visible !important; max-height: ${
            this.styleGrid ? '224px' : this.styleGrid && this.isPortrait && this.currentIndex ? '505px' : '521px'
          } !important`
        );
      }
    }
  }
  public checkSpelling(): void {
    if (!this.spellCheckerInit) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
    const controls = this.theForm as unknown as FormArray;
    const newComment = this.documentComment?.commentForm?.controls?.NewComment?.value;
    const commentControls = (this.documentComment?.commentForm?.controls?.OldComment as UntypedFormArray)
      .controls as Array<UntypedFormGroup>;
    const splCharacter = String.fromCharCode(4);
    let oldComment = commentControls.find((element) => {
      return element?.value?.CommentText?.trim() !== '' ? element : null;
    });
    if (
      (!newComment?.trim() &&
        oldComment?.value?.CommentText &&
        !oldComment?.value?.CommentText?.startsWith(splCharacter)) ||
      (!newComment?.trim() && !oldComment?.value?.CommentText)
    ) {
      controls
        ?.at(this.currentIndex)
        ?.get('DocumentComment')
        .setValue(Utilities.updateCommentValue(oldComment?.value?.CommentText));
    } else {
      controls?.at(this.currentIndex)?.get('DocumentComment').setValue(Utilities.updateCommentValue(newComment));
    }
  }
  getSecureComments() {
    this.commentOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
  }

  private getCurrentRowForm(): FormGroup | null {
    return this.currentIndex >= 0 && this.theForm
      ? ((this.theForm as unknown as FormArray).at(this.currentIndex) as FormGroup)
      : null;
  }

  /** attachFiles */
  public AttachFiles() {
    const currentRowForm = this.getCurrentRowForm();
    if (currentRowForm) {
      const f = new Filefunctions();
      f.AttachFile(
        currentRowForm,
        this.attachModalRef,
        this.isInquiryMode || (this.isDocListUtility && currentRowForm.get('IsInquiryOnly')?.value),
        currentRowForm?.controls?.DocumentName.value,
        this.modalService,
        [],
        false,
        false,
        this.currentIndex
      );
    }
  }
  /** countFiles */
  public CountFiles(): number {
    const currentRowForm = this.getCurrentRowForm();
    return currentRowForm ? new Filefunctions().CountFiles(currentRowForm, this.currentIndex) : 0;
  }

  /** Handle page change event */
  public onPageChange(event?): void {
    if (this.gridComponent && (this.currentIndex >= 0 || this.savedData?.expandedDocumentOID?.[0]) >= 0) {
      let collpaseIndex: number = -1;
      this.gridComponent.closeRowExpansion(collpaseIndex);
    }
    this.currentIndex = -1;
    this.storeCurrentPageData();
    this.currentPage = event?.page || 1;
    this.valueData.CurPage = this.currentPage;
    this.valueData.PageSize = event?.rows || this.valueData?.PageSize || 1;
    this.sortOrder = 1;
    this.loadPageData();
  }

  /** Handle sort change event */
  public onSortChange(event): void {
    this.storeCurrentPageData();
    const invalidComment = this.validateDocumentComments();
    let currentDocumentOID = null;
    //if invalid character for a doc then findthe index of invalid docid even when clicked on other doc row
    const savedData = JSON.parse(sessionStorage.getItem(this.storageKey));
    const Form = this.theForm as unknown as UntypedFormArray;
    this.currentIndex = savedData.invalidDocumentOID
      ? Form.controls.findIndex((control) => control.get('DocumentOID')?.value === savedData.invalidDocumentOID)
      : this.currentIndex;
    // Get DocumentOID of currently expanded row
    const indexToUse = this.currentIndex >= 0 ? this.currentIndex : this.lastValidCurrentIndex;
    if (indexToUse >= 0) {
      const formArray = this.theForm as unknown as UntypedFormArray;
      currentDocumentOID = formArray.at(indexToUse).get('DocumentOID')?.value;
    }

    if (this.gridComponent) {
      this.currentIndex = !invalidComment.hasError ? -1 : this.currentIndex;
      this.gridComponent.closeRowExpansion(this.currentIndex);
    }

    this.sortField = event.field;
    this.sortOrder = this.sortOrder === 1 ? -1 : 1;
    this.applySorting();
    this.restorePageData();
    if (currentDocumentOID && invalidComment.hasError) {
      setTimeout(() => {
        const FormArr = this.theForm as unknown as UntypedFormArray;
        const docOID = savedData.invalidDocumentOID ? savedData.invalidDocumentOID : currentDocumentOID;
        const newIndex = FormArr.controls.findIndex((control) => control.get('DocumentOID')?.value === docOID);

        if (newIndex >= 0 && this.gridComponent) {
          this.gridComponent.rowExpand(newIndex, true);
          this.currentIndex = newIndex;
        }
      }, 100);
    }
  }

  private loadPageData(): void {
    let observable$;
    if (this.typeOfSelection === 'Document Group') {
      observable$ = this.documentService?.documentGenerateGroupList(this.valueData);
    } else {
      observable$ = this.documentService?.documentGenerateList(this.valueData);
    }
    this.isLoading = true;
    this.tableParam = { ...this.tableParam, isLoading: true };
    this.subSink.sink = observable$.subscribe({
      next: (response) => {
        if (response) {
          this.tableParam.currentPage = this.currentPage;
          this.createFormArrayFromItems(response.Items);
          let onPageSort = 1;
          this.applySorting(onPageSort);
          this.restorePageData();
        }
        this.isLoading = false;
        this.tableParam = { ...this.tableParam, isLoading: false };
      },
      error: (err) => {
        console.error('Error loading page data:', err);
        this.isLoading = false;
        this.tableParam = { ...this.tableParam, isLoading: false };
      },
    });
  }

  private applySorting(sortOrder?): void {
    if (sortOrder) {
      this.sortOrder = sortOrder;
    }
    if (this.sortField && this.sortOrder) {
      const formArray = this.theForm as unknown as UntypedFormArray;
      const sortEvent = { field: this.sortField, order: this.sortOrder };
      Utilities.customSort(sortEvent, formArray.controls, this.tableParam.headerConfigSort);
    }
  }

  private createFormArrayFromItems(items): void {
    const formArray = this.theForm as unknown as UntypedFormArray;
    formArray?.clear();

    items?.forEach((item, index) => {
      const filesArray = this.fb.array(
        item?.Files && item.Files.length > 0
          ? item.Files.map((file) => this.fb.group({ File: file }))
          : [this.fb.group({ File: { OID: 0, Code: '', Name: '' } })]
      );

      const formGroup = this.fb.group({
        FieldID: [index],
        DocumentName: [item?.Document?.Name || ''],
        SentDate: [formatDate(item?.SentDate, 'MM/dd/yyyy', 'en') || ''],
        SentBy: [item.SentBy || ''],
        DocumentComment: [item.Comment || '', [this.customValidators.noInvalidCacheCharacters()]],
        DocumentOID: [item?.OID || 0],
        Files: filesArray,
        Document: [item?.Document || ''],
        DisplayFields: [item?.KeyData || ''],
        Function: [item?.FunctionCode || ''],
        Patient: [item?.Patient?.Name || ''],
        Encounter: item?.Encounter?.Name ? [formatDate?.(item?.Encounter?.Name, 'MM/dd/yyyy', 'en') ?? ''] : [''],
        IsInquiryOnly: [item?.IsInquiryOnly ?? false],
      });
      formArray?.push(formGroup);
    });
  }
  private getTableHeight(): string {
    const height = window.innerHeight;
    switch (true) {
      case height === 1080:
        return '62.4vw';
      case this.isTabDevice && this.styleGrid:
        return '224px';
      case this.isIpadAir && this.isTabDevice && this.isPortrait && !this.popOutStatus:
        return '245px';
      case this.isTabDevice && this.isPortrait && !this.popOutStatus && !this.styleGrid:
        return '278px';
      case this.isIpadAir && this.isTabDevice && !this.isPortrait && !this.popOutStatus && !this.styleGrid:
        return '440px';
      case !this.isIpadAir && this.isTabDevice && !this.isPortrait && !this.popOutStatus && !this.styleGrid:
        return '546px';
      case !this.isTabDevice && !this.popOutStatus && window.screen.height <= 864:
        return !this.styleGrid ? '420px' : '';
      case this.isTabDevice && this.expandedRow:
        return '515px';
      default:
        return '521px';
    }
  }

  openPDF(grid) {
    let baseHref = window.location?.href?.substring(0, window.location.href.indexOf('#'));

    const pdfViewerUrl = `${baseHref}#/pdf-viewer?id=${encodeURIComponent(
      grid.value.Document?.OID
    )}&name=${encodeURIComponent(grid.value.Document?.Name)}`;

    window.open(pdfViewerUrl, '_blank');
  }
  private close(): void {
    this.attachModalRef.hide();
  }

  private openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    buttons: ModalResponseButton[],
    index: number
  ): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (this.messageRef.content.formsaved) {
          if (this.messageRef.content.value === 'Cancel') {
            this.Closed = true;
            this.close();
          }
          if (this.messageRef.content.value === 'Delete') {
            const observable$ =
              this.typeOfSelection === 'Document Group'
                ? this.documentService?.documentGenerateGroupList(this.valueData)
                : this.documentService?.documentGenerateList(this.valueData);

            this.isLoading = true;
            this.tableParam = { ...this.tableParam, isLoading: true };
            this.subSink.sink = this.coreService
              .documentListDelete(index)
              .pipe(
                filter(Boolean),
                switchMap(() => observable$)
              )
              .subscribe({
                next: (response: DocumentListResponse) => {
                  if (!response) return;

                  const newTotalPages = response.PageCount;
                  const targetPage = this.currentPage > newTotalPages ? Math.max(1, newTotalPages) : this.currentPage;

                  if (this.gridComponent && this.currentIndex >= 0) {
                    this.gridComponent.closeRowExpansion(this.currentIndex);
                  }
                  this.currentIndex = -1;

                  // update params
                  this.tableParam = {
                    ...this.tableParam,
                    currentPage: targetPage,
                    documentLength: this.documentLength - 1,
                  };
                  this.documentLength = this.tableParam.documentLength;

                  if (targetPage !== this.currentPage) {
                    this.currentPage = targetPage;
                    this.valueData.CurPage = targetPage;
                    this.onPageChange({ page: targetPage, rows: this.isDocListUtility ? 4 : 10 });
                  } else {
                    this.createFormArrayFromItems(response.Items);
                  }
                  this.restorePageData();
                  this.coreService.countOfDocument.set(true);
                  this.isLoading = false;
                  this.tableParam = { ...this.tableParam, isLoading: false };
                },
                error: (err) => {
                  console.error('failed', err);
                  this.isLoading = false;
                  this.tableParam = { ...this.tableParam, isLoading: false };
                },
              });
          }
        }
      }
    });
  }

  deleteFile(grid) {
    const documentOID = grid?.value?.DocumentOID;
    this.openMessage(
      'Delete Document',
      `This will delete <b>${grid?.value?.DocumentName}</b>. Would you like to proceed ?`,
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete document', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      documentOID
    );
  }

  get getColumnClass(): string {
    if (this.isPortrait && !this.styleGrid) {
      return 'date-generate';
    }
    return ['Document', 'Document Group'].includes(this.typeOfSelection) ? 'col-4' : 'col-6';
  }

  isLastRow(index: number): boolean {
    const formArray = this.theForm as unknown as UntypedFormArray;
    return index >= formArray.length - 4 && formArray.length > 0;
  }

  validateDocumentComments(index?: number): {
    hasError: boolean;
    firstErrorIndex: number;
    documentOID?: number | null;
  } {
    const formArray = this.theForm as unknown as UntypedFormArray;
    let hasError = false;
    let firstErrorIndex = -1;

    if (!formArray || !formArray.length) {
      return { hasError, firstErrorIndex, documentOID: null };
    }

    for (let i = 0; i < formArray.length; i++) {
      const documentCommentControl = formArray.at(i).get('DocumentComment');
      this.expandedDocumentOID = formArray.at(i).get('DocumentOID')?.value;
      if (documentCommentControl) {
        documentCommentControl.updateValueAndValidity();
        if (documentCommentControl.invalid) {
          hasError = true;
          if (firstErrorIndex === -1) {
            firstErrorIndex = i;
          }
        } else if (index === i) {
          return { hasError: false, firstErrorIndex: -1, documentOID: this.expandedDocumentOID };
        }
      }
    }

    return { hasError, firstErrorIndex, documentOID: this.expandedDocumentOID };
  }

  public storeCurrentPageData(): void {
    if (!this.storageKey) return;
    const formArray = this.theForm as unknown as UntypedFormArray;
    if (this.styleGrid && (!formArray || !formArray.length)) return;
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    const validation = this.validateDocumentComments();

    existingData.expandedDocumentOID = [-1, -1];

    this.saveAndDeleteIterate(formArray, existingData, false);

    if (validation.hasError && validation.firstErrorIndex >= 0) {
      const formArrays = this.theForm as unknown as UntypedFormArray;
      this.invalidDocumentOID = formArrays.at(validation.firstErrorIndex).get('DocumentOID')?.value;

      existingData.invalidPage = this.currentPage;
      existingData.invalidDocumentOID = this.invalidDocumentOID;
    } else {
      this.saveAndDeleteIterate(formArray, existingData, true);
      delete existingData.invalidPage;
      delete existingData.invalidDocumentOID;
    }
    if (!this.discardCleanupFromUtility) {
      sessionStorage.setItem(this.storageKey, JSON.stringify(existingData));
    }
  }
  public saveDocumentList() {
    if (!this.storageKey) {
      return of(null);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const allDocumentItems = new Map<number, any>();
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        Object.entries(documentData)
          .filter(
            ([docOID]) =>
              docOID !== 'expandedDocumentOID' && docOID !== 'invalidPage' && docOID !== 'invalidDocumentOID'
          )
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .forEach(([docOID, data]: [string, any]) => {
            const currentFiles = data.Files && Array.isArray(data.Files) ? this.extractFiles(data.Files) : [];
            allDocumentItems.set(Number(docOID), {
              DocumentOID: Number(docOID),
              DocumentName: data.DocumentName ?? '',
              Comment: data.DocumentComment ?? '',
              Files: currentFiles,
              OID: Number(docOID),
              ChosenSubOID: 0,
            });
          });
      }
    }
    const documentListArray = this.theForm as unknown as UntypedFormArray;
    if (documentListArray?.length > 0) {
      const currentPageData = documentListArray.controls
        .map((control) => {
          const documentOID = Number(control.get('DocumentOID')?.value) || 0;
          const comment = control.get('DocumentComment')?.value?.trim() || null;
          const documentName = control.get('DocumentName')?.value || '';
            const filesArray = control.get('Files') as UntypedFormArray;
          const currentFiles =
            filesArray?.controls.length > 0
              ? this.extractFiles(filesArray.controls.map((ctrl) => ctrl.value.File as unknown))
              : [];
          return {
            control,
            item: {
              DocumentOID: documentOID,
              DocumentName: documentName,
              Comment: comment,
              Files: currentFiles,
              OID: documentOID,
              ChosenSubOID: 0,
            },
          };
        })
        .filter(({ control }) => {
          if (!control) return false;
          const commentControl = control.get('DocumentComment');
          const fileControl = control.get('Files');
          return (commentControl?.dirty || fileControl?.touched) ?? false;
        });
      currentPageData.forEach(({ item }) => {
        allDocumentItems.set(item.DocumentOID, item);
      });
    }
    this.storeCurrentPageData();
    const documentListItems = Array.from(allDocumentItems.values()).filter((item) => {
      const hasComment = item.Comment && item.Comment.trim().length > 0;
      const hasFiles =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        item.Files && item.Files.length > 0 && item.Files.some((f: any) => f.File?.OID && f.File.OID > 0);
      return hasComment || hasFiles;
    });
    if (documentListItems.length > 0) {
      const payload = { objItem: documentListItems };
      return this.documentService.documentCMDocListUIUX(payload).pipe(
        switchMap((response) => {
          return of(response);
        })
      );
    }
    return of(null);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  extractFiles(files: any[]): any[] {
    return files
      .map((file) => {
        const fileOID = file?.File?.File?.OID || file?.File?.OID || file?.OID;
        if (fileOID > 0) {
          return {
            File: {
              Name: file?.File?.File?.Name || file?.File?.Name || file?.Name,
              OID: fileOID,
            },
          };
        }
        return null;
      })
      .filter(Boolean); // Removes null values
  }

  saveAndDeleteIterate(formArray, existingData, deleteOrSave?: boolean) {
    formArray?.controls.forEach((control) => {
      const docOID = control.get('DocumentOID')?.value;
      const comment = control.get('DocumentComment')?.value;
      const files = control.get('Files')?.value;
      const documentName = control.get('DocumentName')?.value;
      const valuechange = control.get('DocumentComment')?.dirty;
      if (docOID && !deleteOrSave) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const liveFiles = ((files ?? []) as Array<any>).filter((f) => f?.File?.OID > 0);
        if (valuechange || liveFiles.length > 0) {
          if (!valuechange) {
            control.get('Files').markAsDirty();
            control.get('Files').markAllAsTouched();
          }
          existingData[docOID] = {
            DocumentComment: comment,
            DocumentName: documentName,
            Files: liveFiles,
          };
        } else if (existingData[docOID]) {
          // every attachment was removed and the comment was not edited: clear the stored file
          // snapshot (keeping any already-saved comment) so restorePageData cannot re-add a
          // deleted file that the server no longer returns.
          existingData[docOID] = {
            ...existingData[docOID],
            DocumentName: documentName,
            Files: [],
          };
        }
      } else if (docOID === existingData.invalidDocumentOID && deleteOrSave) {
        if (!comment) {
          delete existingData[existingData.invalidDocumentOID];
        }
      }
    });
  }

  private saveInvalidPageData(): void {
    if (!this.storageKey) return;
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    const validation = this.validateDocumentComments();

    if (validation.hasError && validation.firstErrorIndex >= 0) {
      const formArray = this.theForm as unknown as UntypedFormArray;
      const invalidDocumentOID = formArray.at(validation.firstErrorIndex).get('DocumentOID')?.value;

      existingData.invalidPage = this.currentPage;
      existingData.invalidDocumentOID = invalidDocumentOID;
    }

    sessionStorage.setItem(this.storageKey, JSON.stringify(existingData));
  }

  private clearInvalidPageData(): void {
    if (!this.storageKey) return;
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');

    delete existingData.invalidPage;
    delete existingData.invalidDocumentOID;

    sessionStorage.setItem(this.storageKey, JSON.stringify(existingData));
  }

  private restorePageData(currentPage: number = 1): void {
    this.currentPage = !this.currentPage ? currentPage : this.currentPage;
    if (!this.storageKey) return;
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      const formArray = this.theForm as unknown as UntypedFormArray;
      formArray?.controls.forEach((control) => {
        const docOID = control.get('DocumentOID')?.value;
        const data = documentData[docOID];
        if (data) {
          control.get('DocumentComment')?.setValue(data.DocumentComment);
          if (data.Files) {
            const filesArray = control.get('Files') as UntypedFormArray;
            filesArray.clear();
            data.Files.forEach((file) => {
              filesArray.push(this.fb.group({ File: file.File || file }));
            });
          }
        }
      });
    }
  }

  PaginatorButtons(event?): void {
    const inputElement = event?.target;
    if (inputElement) {
      this.subSink.sink = of({})
        .pipe(debounceTime(500))
        .subscribe(() => this.updatePaginatorState(event));
    }
  }

  private updatePaginatorState(event?): void {
    let hasError = false;
    this.currentPage = this.currentPage ? this.currentPage : 1;
    if (event?.target?.value) {
      const validator = this.customValidators.noInvalidCacheCharacters();
      const control = new FormControl(event.target.value);
      hasError = !!validator(control);
    }
    this.sidebarCommentService.doclistComments.next(hasError);
    const validation = this.validateDocumentComments();
    if (validation.hasError || hasError) {
      this.saveInvalidPageData();
    } else {
      this.clearInvalidPageData();
    }
    this.navigateButtons(hasError);
  }

  navigateButtons(hasError) {
    const paginatorButtons = this.el.nativeElement.querySelectorAll('sympl-page-navigator button');
    const numberFields = this.el.nativeElement.querySelectorAll('sympl-number-field input');
    const firstPageBtn = this.el.nativeElement.querySelector('.sympl-page-navigator__first-page');
    const prevPageBtn = this.el.nativeElement.querySelector('.sympl-page-navigator__previous-page');
    const nextPageBtn = this.el.nativeElement.querySelector('.sympl-page-navigator__next-page');
    const lastPageBtn = this.el.nativeElement.querySelector('.sympl-page-navigator__last-page');

    paginatorButtons.forEach((button) => {
      if (hasError) {
        this.renderer.setStyle(button, 'pointer-events', 'none');
        this.renderer.setStyle(button, 'opacity', '0.5');
        this.renderer.setAttribute(button, 'disabled', 'true');
      } else {
        this.renderer.removeStyle(button, 'pointer-events');
        this.renderer.removeStyle(button, 'opacity');
        this.renderer.removeAttribute(button, 'disabled');
        if (this.currentPage === 1) {
          if (firstPageBtn) this.renderer.setAttribute(firstPageBtn, 'disabled', 'true');
          if (prevPageBtn) this.renderer.setAttribute(prevPageBtn, 'disabled', 'true');
        }
        if (this.currentPage === this.tableParam.documentTotalCount) {
          if (nextPageBtn) this.renderer.setAttribute(nextPageBtn, 'disabled', 'true');
          if (lastPageBtn) this.renderer.setAttribute(lastPageBtn, 'disabled', 'true');
        }
      }
    });

    numberFields.forEach((input) => {
      if (hasError) {
        this.renderer.setAttribute(input, 'disabled', 'true');
        this.renderer.setStyle(input, 'opacity', '0.5');
      } else {
        this.renderer.removeAttribute(input, 'disabled');
        this.renderer.removeStyle(input, 'opacity');
      }
    });
  }

  ngOnDestroy(): void {
    this.storeCurrentPageData();
    this.subSink.unsubscribe();
    this.listOfDocumentEffect.destroy();
  }
}
