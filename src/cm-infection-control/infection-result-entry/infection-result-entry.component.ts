import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  EpisodeLUResults,
  EpisodeLUResultsEpisode,
  MidasFunctions,
  MicrobiologyResults,
  MicrobiologyResultsExtendedScreenTuple,
} from 'projects/cm-midas-api';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { MicrobiologyStorageEntity, MicrobiologyTabs } from 'src/cm-model/infection-control';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { InfectionControlService } from 'src/cm-services/infection-control/infection-control.service';
import { InfectionAttachedDialogComponent } from '../infection-attached-dialog/infection-attached-dialog.component';
import { filter, map } from 'rxjs/operators';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { ModuleInfo } from 'src/cm-model/documen-generate';

@Component({
  standalone: false,
  selector: 'cm-app-infection-result-entry',
  templateUrl: './infection-result-entry.component.html',
  styleUrls: ['./infection-result-entry.component.scss'],
})
export class InfectionResultEntryComponent
  extends ModuleComponent<MicrobiologyResults, MicrobiologyStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  showDetailView = false;
  resultsList: MicrobiologyResults[] = [];
  selectedResult: MicrobiologyResults = null;
  isInterfaced = false;
  showInterfaceTab = false;
  showResponsesTab = false;
  canCreateInfection = false;
  canViewAttached = false;
  MicrobiologyTabs = MicrobiologyTabs;
  loadedUserFields = false;
  microResultForm: UntypedFormGroup;
  moduleInfo: ModuleInfo;

  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private infectionControlService: InfectionControlService,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected encounterService: EncounterService,
    protected rulesService: RulesService,
    protected toastService: ToastNotificationService,
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.InfectionResult,
      helpService,
      toastService,
    );
    this.microResultForm = this.theForm;
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.createForm();
  }

  async ngOnInit(): Promise<void> {
    this.isInquiryMode = this.route.snapshot.paramMap.get('FunctionCode') === MidasFunctions.MICI;
    this.canCreateInfection = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'IE', true, false, true, false
    );
    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    await this.beforeOnInit();
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();
  }

  ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** Required abstract implementation: save the form */
  public saveForm(): void {
    this.saveResult();
  }

  /** Required abstract implementation: clean up form on close */
  protected cleanUpForm(): void {
    this.showDetailView = false;
    this.selectedResult = null;
    this.resultsList = [];
  }

  /** Required abstract implementation: get data for session storage */
  protected getDataToStore(): MicrobiologyStorageEntity | string {
    return {
      theData: this.selectedResult,
      extScreenData: null,
      patient: this.patient,
    } as MicrobiologyStorageEntity;
  }

  /** Restore component state from pill session storage */
  protected assignDataFromStorage(storedData: MicrobiologyStorageEntity): void {
    if (!storedData) return;
    this.patient = storedData.patient;
    this.patientService?.setPatient(this.patient);
    this.selectedResult = storedData.theData;
    this.theData = this.selectedResult;

    if (this.selectedResult) {
      this.isInterfaced = !!this.selectedResult.InterfaceTransaction;
      this.showInterfaceTab = this.isInterfaced;
      this.showResponsesTab = !!(this.selectedResult.Response && this.selectedResult.Response.length > 0);
      this.canViewAttached = this.canCreateInfection && !!this.selectedResult.AttachImportFlag;
      this.populateForm();
      this.showDetailView = true;
    }
  }

  /** Override: load data after patient lookup — shows episode selection popup */
  protected loadTheData(): void {
    const episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID')) || 0;

    if (episodeOID > 0) {
      this.loadResultByOID(episodeOID);
    } else {
      this.loadSelectionGrid();
    }
  }

  /** Get tab references for validation mapping */
  getTabReferences(): { ByField: {}; ByTab?: {} } {
    return {
      ByField: {
        ResultID: 'General',
        CollectDate: 'General',
        CollectTime: 'General',
        ReceivedDate: 'General',
        ReceivedTime: 'General',
      },
    };
  }

  private createForm(): UntypedFormGroup {
    return this.fb.group({
      GeneralTab: this.fb.group({
        ResultID: [''],
        CollectDate: [''],
        CollectTime: [''],
        CollectLocation: [null],
        CollectRoom: [''],
        CultureSite: [''],
        CultureSource: [null],
        DiagnosticTest: [null],
        OrderingProvider: [null],
        OrderNumber: [''],
        ReceivedDate: [''],
        ReceivedTime: [''],
        ResultReviewStatus: [null],
        ResultStatus: [{ value: '', disabled: true }],
        StatusDate: [{ value: '', disabled: true }],
        StatusTime: [{ value: '', disabled: true }],
      }),
      OrganismsTab: this.fb.group({
        Organisms: this.fb.array([]),
      }),
      CommentsTab: this.fb.group({
        Comments: [''],
      }),
    });
  }

  loadSelectionGrid(): void {
    this.isLoading = true;
    this.showDetailView = false;
    const encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));

    if (!encounterOID || encounterOID <= 0) {
      this.isLoading = false;
      if (!this.isInquiryMode) {
        this.addNewResult();
      }
      return;
    }

    this.subSink.sink = this.infectionControlService.getMicroResults(encounterOID).subscribe({
      next: (response) => {
        this.resultsList = response?.Results || [];
        this.isLoading = false;
        if (this.resultsList.length > 0) {
          this.openMicroEpisodeSelection();
        } else if (!this.isInquiryMode) {
          this.addNewResult();
        }
      },
      error: () => {
        this.isLoading = false;
        // API may not be implemented yet — treat as no results
        if (!this.isInquiryMode) {
          this.addNewResult();
        }
      },
    });
  }

  /** Opens the episode selection popup with microbiology results mapped to episode format */
  private openMicroEpisodeSelection(): void {
    const episodeResults: EpisodeLUResults = {
      FunctionCode: this.functionCode,
      PatientOID: Number(this.route.snapshot.paramMap.get('PatientOID')),
      EncounterOID: Number(this.route.snapshot.paramMap.get('EncounterOID')),
      Caption: 'Microbiology Results',
      ColumnHeaders: ['Collect Date/Time', 'Test', 'Culture Source', 'Organism', 'Status', 'Last Update', 'Review Status'],
      Episodes: this.resultsList.map((r) => ({
        OID: r.OID,
        Fields: [
          r.CollectDate ? `${r.CollectDate} ${r.CollectTime || ''}`.trim() : '',
          r.DiagnosticTest?.Name || '',
          r.CultureSource?.Name || '',
          r.Organisms?.map((o) => o.Organism?.Name).filter(Boolean).join(', ') || '',
          r.ResultStatus || '',
          r.ResultStatusDate ? `${r.ResultStatusDate} ${r.ResultStatusTime || ''}`.trim() : '',
          r.ResultReviewStatus?.Name || '',
        ],
        IsSecured: false,
      } as EpisodeLUResultsEpisode)),
    };

    const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
      {
        episoderesult: episodeResults,
        encounter: null,
        patient: null,
        nonpatient: null,
        toggleformsflag: false,
        isSearchyByQMNo: false,
      },
      'episode-search-form'
    );

    const episodeModal = this.modalService.show(EpisodeselectComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (episodeModal.content.formResult) {
        if (episodeModal.content.formResult === 'NEW') {
          this.addNewResult();
        } else {
          const selectedOID = (episodeModal.content.formResult as EpisodeLUResultsEpisode)?.OID;
          if (selectedOID) {
            this.loadResultByOID(selectedOID);
          }
        }
      }
    });
  }

  loadResultByOID(oid: number): void {
    this.isLoading = true;
    const encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));

    this.subSink.sink = this.infectionControlService.getMicroResult(encounterOID, oid, this.isInquiryMode).subscribe({
      next: (response) => {
        this.onResultLoaded(response);
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  onResultSelected(result: MicrobiologyResults): void {
    if (!result?.OID) return;
    const encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));

    this.isLoading = true;
    this.subSink.sink = this.infectionControlService.getMicroResult(encounterOID, result.OID, this.isInquiryMode).subscribe({
      next: (response) => {
        this.onResultLoaded(response);
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  private onResultLoaded(response: MicrobiologyResultsExtendedScreenTuple): void {
    this.selectedResult = response?.Data;
    this.theData = this.selectedResult;

    if (!this.selectedResult) return;

    this.isInterfaced = !!this.selectedResult.InterfaceTransaction;
    this.showInterfaceTab = this.isInterfaced;
    this.showResponsesTab = !!(this.selectedResult.Response && this.selectedResult.Response.length > 0);
    this.canViewAttached = this.canCreateInfection && !!this.selectedResult.AttachImportFlag;

    this.showDetailView = true;
    this.cd.detectChanges();
    this.populateForm();
    this.cd.detectChanges();
    this.registerForSidebarComments();

    if (response?.ExtScreenData) {
      this.loadedUserFields = true;
    }
  }

  private populateForm(): void {
    const result = this.selectedResult;
    if (!result) return;

    const generalTab = this.microResultForm.get('GeneralTab');
    generalTab.patchValue({
      ResultID: result.ResultID || '',
      CollectDate: result.CollectDate || '',
      CollectTime: result.CollectTime || '',
      CollectLocation: result.CollectLocation || null,
      CollectRoom: result.CollectRoom || '',
      CultureSite: result.CultureSite || '',
      CultureSource: result.CultureSource || null,
      DiagnosticTest: result.DiagnosticTest || null,
      OrderingProvider: result.OrderingProvider || null,
      OrderNumber: result.OrderNumber || '',
      ReceivedDate: result.ReceivedDate || '',
      ReceivedTime: result.ReceivedTime || '',
      ResultReviewStatus: result.ResultReviewStatus || null,
      ResultStatus: result.ResultStatus || '',
      StatusDate: result.ResultStatusDate || '',
      StatusTime: result.ResultStatusTime || '',
    });

    const commentsTab = this.microResultForm.get('CommentsTab');
    commentsTab.patchValue({
      Comments: result.Comments || '',
    });

    if (this.isInterfaced) {
      generalTab.disable();
      generalTab.get('ResultReviewStatus').enable();
      commentsTab.enable();
    } else {
      generalTab.enable();
      generalTab.get('ResultStatus').disable();
      generalTab.get('StatusDate').disable();
      generalTab.get('StatusTime').disable();
    }

    if (!this.isInterfaced && !this.isInquiryMode) {
      generalTab.get('ResultID').setValidators([Validators.required]);
    } else {
      generalTab.get('ResultID').clearValidators();
    }
    generalTab.get('ResultID').updateValueAndValidity();
  }

  addNewResult(): void {
    this.isLoading = true;
    this.subSink.sink = this.infectionControlService.getNextMicroResultID().subscribe({
      next: (nextId) => {
        this.initNewResult(nextId || '');
      },
      error: () => {
        // API may not be deployed yet — still show the form with empty ID
        this.initNewResult('');
      },
    });
  }

  private initNewResult(resultId: string): void {
    this.selectedResult = {
      OID: 0,
      PatientOID: Number(this.route.snapshot.paramMap.get('PatientOID')),
      EncounterOID: Number(this.route.snapshot.paramMap.get('EncounterOID')),
      ResultID: resultId,
      Organisms: [],
      Response: [],
      AttachedEpisodes: [],
      ImportedEpisodes: [],
    } as MicrobiologyResults;

    this.theData = this.selectedResult;
    this.isInterfaced = false;
    this.showInterfaceTab = false;
    this.showResponsesTab = false;
    this.canViewAttached = false;

    this.populateForm();
    this.showDetailView = true;
    this.registerForSidebarComments();
    this.isLoading = false;
  }

  saveResult(): void {
    if (this.microResultForm.invalid) {
      this.submittedInvalid = true;
      return;
    }

    this.isLoading = true;
    const formData = this.buildSavePayload();

    this.subSink.sink = this.infectionControlService.setMicroResult(formData).subscribe({
      next: (success) => {
        if (success) {
          this.isDirty = false;
          this.toastService.successToast();
          this.loadSelectionGrid();
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  saveAndClose(): void {
    if (this.microResultForm.invalid) {
      this.submittedInvalid = true;
      return;
    }

    this.isLoading = true;
    const formData = this.buildSavePayload();

    this.subSink.sink = this.infectionControlService.setMicroResult(formData).subscribe({
      next: (success) => {
        if (success) {
          this.isDirty = false;
          this.toastService.successToast();
          this.cancelForm(this.theForm, this.theData);
        }
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  validateForm(event: string): void {
    this.saveResult();
  }

  private buildSavePayload(): MicrobiologyResultsExtendedScreenTuple {
    const general = this.microResultForm.get('GeneralTab').getRawValue();
    const comments = this.microResultForm.get('CommentsTab').value;

    const data: MicrobiologyResults = {
      ...this.selectedResult,
      ResultID: general.ResultID,
      CollectDate: general.CollectDate,
      CollectTime: general.CollectTime,
      CollectLocation: general.CollectLocation,
      CollectRoom: general.CollectRoom,
      CultureSite: general.CultureSite,
      CultureSource: general.CultureSource,
      DiagnosticTest: general.DiagnosticTest,
      OrderingProvider: general.OrderingProvider,
      OrderNumber: general.OrderNumber,
      ReceivedDate: general.ReceivedDate,
      ReceivedTime: general.ReceivedTime,
      ResultReviewStatus: general.ResultReviewStatus,
      Comments: comments.Comments,
    };

    return { Data: data };
  }

  viewAttachedEpisodes(): void {
    const result = this.selectedResult;
    if (!result?.AttachedEpisodes?.length) return;

    const initialState = {
      attachedEpisodes: result.AttachedEpisodes,
      importedEpisodes: result.ImportedEpisodes ?? [],
      patientInfo: this.patient?.Info?.Name ?? '',
    };

    const modalRef = this.modalService.show(InfectionAttachedDialogComponent, {
      initialState,
      class: 'modal-md',
    });

    const subscription = this.modalService.onHidden.subscribe(() => {
      subscription.unsubscribe();
      const episodeOID = modalRef.content?.selectedEpisodeOID;
      if (episodeOID > 0) {
        this.router.navigate([
          '/InfectionControl',
          'II',
          this.patient?.Info?.PatientOID || 0,
          this.patient?.Info?.EncounterOID || 0,
          episodeOID,
        ]);
      }
    });
  }

  cancelResult(): void {
    if (this.showDetailView) {
      this.showDetailView = false;
      this.isDirty = false;
      this.loadSelectionGrid();
    } else {
      this.cancelForm(this.theForm, this.theData);
    }
  }

  createInfectionEpisode(): void {
    this.saveResult();
  }

  onTabSelect(event: any): void {
    super.onTabSelect(event);
    if (event?.heading === 'User Fields' && !this.loadedUserFields) {
      this.loadedUserFields = true;
    }
  }

  toggleCommentSidebar(): void {
    const commentsCtrl = this.microResultForm?.get('CommentsTab.Comments');
    if (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid) {
      return;
    }
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && commentsCtrl?.valid) ||
      this.isInquiryMode
    ) {
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
  }

  registerForSidebarComments(): void {
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              commentsData: this.microResultForm?.get('CommentsTab.Comments')?.value,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: !!this.microResultForm?.get('CommentsTab.Comments')?.value,
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.microResultForm?.get('CommentsTab.Comments')?.patchValue(commentsData);
        this.microResultForm?.updateValueAndValidity();
      });
  }
}
