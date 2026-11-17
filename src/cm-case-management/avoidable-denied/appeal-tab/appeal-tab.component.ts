import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnInit,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { AbstractControl, FormArray, FormGroup, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';

import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { SubSink } from 'subsink';
import { delay, filter, tap } from 'rxjs';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';
import { GridComponent } from '../grid/grid.component';
@Component({
  selector: 'cm-appeal-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './appeal-tab.component.html',
  styleUrl: './appeal-tab.component.scss',
  imports: [CmCoreModule, GridComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AppealTabComponent implements AfterViewInit, OnChanges, OnInit, OnDestroy {
  @Input() theForm: FormGroup;
  @Input() theAppealForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isNotEmptyForm: boolean;
  @Input() isTabSelected: boolean = false;
  public tableData: Array<customTable>;
  @ViewChild('appealComments') private appealComments: CommentComponent;
  public spellCheckerInit = false;

  public tableParam: pTableParameters;
  expandedRowIndex = {};
  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;
  public isTabDevice: boolean = false;
  private subSink = new SubSink();
  currentIndex: number = -1;
  public visibleAppeal: boolean = true;

  constructor(
    protected authenticationService: AuthenticationService,
    private uiControlService: UIControlComponentService,
    public coreService: CoreService,
    private cmCaseManagementService: CmCaseManagementService,
    private commonProperties: CommonPropertiesService
  ) {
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
          headerCssClass: this.isTabDevice ? 'status-width' : 'col-3',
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
        formControl: 'AppealCommentsRef',
        rowCssClass: 'appeal-comments',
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
      SelectionRequired: false,
      headerConfigSort: [
        { field: 'DateOfAppeal', dataType: 'date' },
        { field: 'AppealStatus', dataType: 'string', isDictionary: true },
      ],
      tableHeight: '230px',
      heightPro: '230px',
      deleteTitle: 'appeal?',
    };
  }
  /** Releases subscriptions on destroy. `commonProperties.inlineError` is a root BehaviorSubject, so an
   *  unreleased subscription keeps this tab, and the whole host form's view, alive for the session (AB#1804621). */
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  ngOnInit(): void {
    this.getSecureComments();
  }
  ngAfterViewInit(): void {
    this.subSink.sink = this.commonProperties.inlineError.pipe(filter(() => this.isTabSelected)).subscribe((data) => {
      const controls = this.theAppealForm as unknown as FormArray;
      if (data && this.theAppealForm.status === 'VALID') {
        controls?.at(this.currentIndex)?.get('AppealStatusComments')?.setErrors({ incorrect: true });
      } else if (!data && this.theAppealForm.status === 'INVALID') {
        controls?.at(this.currentIndex)?.get('AppealStatusComments')?.setErrors(null);
      }
    });
    this.getTabInfo();
  }

  ngOnChanges() {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.Appeals;
  }
  public setExpandedRowFromStore(selectedObject) {
    this.cmCaseManagementService.customGridState.Appeals = selectedObject;
    this.setCommentsTemplate(selectedObject?.ID);
  }

  public setCommentsTemplate(index) {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.AvoidableDeniedDaysAppealStatusComments,
      templateFunction: 'AvoidableDeniedDaysAppealStatusComments',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'AppealStatusComments' + index,
    });
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities?.validationError(validate);
  }

  public checkSpelling(): void {
    if (!this.spellCheckerInit) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
    const controls = this.theAppealForm as unknown as FormArray;
    const newComment = this.appealComments?.commentForm?.controls?.NewComment?.value;
    const commentControls = (this.appealComments?.commentForm?.controls?.OldComment as UntypedFormArray)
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
        ?.get('AppealCommentsRef')
        .setValue(Utilities.updateCommentValue(oldComment?.value?.CommentText));
    } else {
      controls?.at(this.currentIndex)?.get('AppealCommentsRef').setValue(Utilities.updateCommentValue(newComment));
    }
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
  getSelectedRowIndex(event: number) {
    this.currentIndex = event;
  }
  private getTabInfo(): void {
    this.subSink.sink = this.cmCaseManagementService
      .getIsTabSwitched()
      .pipe(
        filter((value) => value === 'Appeal'),
        tap(() => {
          this.visibleAppeal = false;
        }),
        delay(0)
      )
      .subscribe(() => {
        this.visibleAppeal = true;
        this.setCommentsTemplate(this.currentIndex);
      });
  }
}
