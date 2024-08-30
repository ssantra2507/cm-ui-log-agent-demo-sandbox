import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictFilter, Dictionary, HCMConcurrentReview } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from '../grid/grid.component';
@Component({
  selector: 'cm-appeal-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './appeal-tab.component.html',
  styleUrl: './appeal-tab.component.scss',
  imports: [CmCoreModule, CommonModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AppealTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnDestroy, AfterViewInit, OnChanges
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable>;

  public tableParam: pTableParameters;
  expandedRowIndex = -1;
  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;
  public isTabDevice: boolean = false;

  constructor(
    protected modalService: BsModalService,
    protected authenticationService: AuthenticationService,
    private uiControlService: UIControlComponentService,
    public coreService: CoreService,
    public cdRef: ChangeDetectorRef,
    private cmCaseManagementService: CmCaseManagementService
  ) {
    super(modalService, cdRef);
    this.isTabDevice = isIOSDevice();
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Date',
          headerCssClass: 'appeal-date-fix',
          isSortEnabled: true,
        },
        formControl: 'DateOfAppeal',
      },
      {
        tableHeader: {
          headerName: 'Status',
          headerCssClass: 'col-3',
          isSortEnabled: true,
        },
        formControl: 'AppealStatus',
      },
      {
        tableHeader: {
          headerName: 'Entered by',
          headerCssClass: 'col-3',
        },
        formControl: 'AppealEnteredBy',
      },
      {
        tableHeader: {
          headerName: 'Comments',
          headerCssClass: '',
        },
        formControl: 'AppealStatusComments',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'Appeals',
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      columnResizeMode: 'expand',
      responsiveLayout: 'scroll',
      scrollable: true,
      lazy: true,
      selectionMode: 'single',
      compareSelectionBy: 'equals',
      reorderableColumns: true,
      editMode: '',
      rowExpandMode: 'single',
      expandableRows: true,
      emptyGridMessage: 'No data has been added.',
      addText: 'Add appeal',
      editText: 'Edit appeal',
      deleteText: 'appeal',
      headerConfigSort: [
        { field: 'DateOfAppeal', dataType: 'date' },
        { field: 'AppealStatus', dataType: 'string', isDictionary: true },
      ],
      tableHeight: '272px',
      heightPro: '272px',
      deleteTitle: 'appeal?',
    };
  }
  ngOnInit(): void {
  }

  ngOnChanges() {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.Appeals;
  }

  public setExpandedRowFromStore(index) {
    this.cmCaseManagementService.customGridState.Appeals = index;
    this.setCommentsTemplate(index);
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private setCommentsTemplate(index) {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.AvoidableDeniedDaysAppealStatusComments,
      templateFunction: 'AvoidableDeniedDaysAppealStatusComments',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'AppealStatusComments',
    });
  }

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
  /** Get the various flags that indicate whether comments are secured */
  getSecureComments() {
    this.commentOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.coreService
      ?.getSecureComment('HCMAVOIDDENIEDDAYS_AVOIDABLEDENIEDDAYS_APPEALS.APPEALSTATUSCOMMENTS')
      .subscribe({
        next: (response) => {
          this.securePayerComments = response?.Secured;
        },
        error: (err) => console.log(err),
      });
  }
}
