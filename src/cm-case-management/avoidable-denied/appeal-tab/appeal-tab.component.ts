import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictFilter, Dictionary, HCMConcurrentReview, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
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
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() theFormAppeal: FormGroup;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable>;

  public tableParam: pTableParameters;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;
  public isPortrait: boolean = false;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    private uiControlService: UIControlComponentService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Date',
          headerCssClass: 'col-md-2',
          isSortEnabled: true,
        },
        formControl: 'DateOfAppeal',
      },
      {
        tableHeader: {
          headerName: 'Status',
          headerCssClass: 'col-md-2',
          isSortEnabled: true,
        },
        formControl: 'AppealStatus',
      },
      {
        tableHeader: {
          headerName: 'Entered by',
          headerCssClass: 'col-md-2',
        },
        formControl: 'AppealEnteredBy',
      },
      {
        tableHeader: {
          headerName: 'Comments',
          headerCssClass: 'col-md-5',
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
      editEntry:'Edit appeal',
      headerConfigSort:[
        { field: 'DateOfAppeal', dataType: 'date' },
        { field: 'AppealStatus', dataType: 'string', isDictionary: true },
      ]
    };
  }
  ngOnInit(): void {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.AvoidableDeniedDaysAppealStatusComments,
      templateFunction: 'AvoidableDeniedDaysAppealStatusComments',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'AppealStatusComments',
    });
    this.capturePotrait();
  }
  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
  private capturePotrait() {
    if (isIOSDevice() && window?.innerWidth < window?.innerHeight) {
      this.isPortrait = true;
    } else {
      this.isPortrait = false;
    }
  }
}