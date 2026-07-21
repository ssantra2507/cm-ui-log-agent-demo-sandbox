import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, OnDestroy, ChangeDetectionStrategy, inject, signal, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SubSink } from 'subsink';
import { switchMap, tap, catchError, map } from 'rxjs/operators';
import { of, EMPTY, Observable } from 'rxjs';
import { saveAs } from 'file-saver';
import { Utilities } from 'src/cm-core/classes/utilities';

import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenitemsService, closePillEventData } from 'src/cm-services/app/openitems.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { ReportDataTransferService, PreCheckRequest, PreCheckResponse, FacilityDto, FileGetFromDiskResponse } from 'src/cm-services/reporting/report-data-transfer.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { DatavisionNode, DatavisionNavigatorState } from 'src/cm-model/datavision-navigator';
import { GetTabularReportRequest } from 'projects/cm-midas-api/model/getTabularReportRequest';
import { LoaderComponent } from 'src/cm-app/app/ui/spinner/loader.component';

interface ReportDataTransferState extends DatavisionNavigatorState {
  formData?: unknown;
  selectedNode?: DatavisionNode;
  isMacroMode?: boolean;
  isIndicatorReadonly?: boolean;
}

@Component({
  selector: 'cm-app-report-data-transfer',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, LoaderComponent],
  templateUrl: './report-data-transfer.component.html',
  styleUrl: './report-data-transfer.component.scss'
})
export class ReportDataTransferComponent extends OpenComponent<ReportDataTransferState> implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private navRouter = inject(Router);
  private fb = inject(FormBuilder);
  private validators = inject(CMValidators);
  private service = inject(ReportDataTransferService);
  private toastService = inject(ToastNotificationService);
  private authService = inject(AuthenticationService);
  private patientService = inject(PatientService);

  protected subSink = new SubSink();

  /** When true, this component is embedded as a tab (Indicator Landing) and must not manage its own footer pill. */
  @Input() embedded = false;
  /** DataVision node used to pre-fill/lock the indicator when embedded (host persists this across pill switches). */
  private _selectedNode?: DatavisionNode;
  @Input() set selectedNode(node: DatavisionNode | undefined) {
    this._selectedNode = node;
    // Immediately refill indicator when the input changes (reactive to parent updates)
    if (this.embedded && node) {
      this.prefillIndicator(node);
    }
  }
  get selectedNode(): DatavisionNode | undefined {
    return this._selectedNode;
  }

  functionCode: string = 'QIND';
  pageTitle = signal<string>('Report Data Transfer');
  isIndicatorReadonly = signal(false);
  isMacroMode = signal(false);
  isCompiling = signal(false);
  progress = signal(0);
  hasAllFacilitiesPermission = signal(true);
  submittedForm = signal(false);

  reportForm!: FormGroup;
  monthYearConfig: Partial<BsDatepickerConfig> = {
    dateInputFormat: 'MM/YYYY',
    minMode: 'month',
  };

  multiSelectData = {
    facilities: []
  };

  userOID = 0;
  sessionID = 0;
  userName = '';

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService = null,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    if (!this.embedded) {
      this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as string || 'QIND';
      // Clear any patient context carried over from a prior page (e.g. Risk Event) so its
      // patient banner does not bleed into this standalone reporting page.
      this.patientService.clearPatient();
    }

    const user = this.authService.getUser();
    this.userOID = user?.OID || 0;
    this.sessionID = this.authService.getSessionId() || 0;
    this.userName = user?.Name || '';

    this.initializeForm();

    if (this.embedded) {
      // Embedded as the Report Data Transfer tab in Indicator Landing.
      // That page owns the footer pill/state; this instance is always plain "Report Data Transfer" mode.
      this.isMacroMode.set(false);
      this.pageTitle.set('Report Data Transfer');
      // Pre-fill (and lock) the indicator. Prefer the host-provided node (survives pill switches),
      // fall back to router state on the very first navigation. Now that form is initialized, we can safely prefill.
      this.prefillIndicator(this.selectedNode ?? (history.state?.selectedNode as DatavisionNode));
      return;
    }

    // Standalone route (/reporting/report-data-transfer/:FunctionCode) - only reached for Report Toolpack.
    const selectedNode = history.state?.selectedNode as DatavisionNode;
    const isMacroFromRouter = history.state?.isMacro ?? true;
    const hasRouterState = 'isMacro' in (history.state || {});

    this.isMacroMode.set(isMacroFromRouter);
    this.pageTitle.set(isMacroFromRouter ? 'Report Tool Pack' : 'Report Data Transfer');

    // footerItemIndex (needed by getStoredData) is only set once initializePill() runs
    this.initializePill();

    // Subscribe to pill close event to clean up when user closes the pill
    this.subscribeToPillClose();

    if (hasRouterState) {
      this.prefillIndicator(selectedNode);
      return;
    }

    // Returning to an existing pill (e.g. clicked its footer tab) - restore saved state
    const stored = this.getStoredData();
    if (stored && stored.isMacroMode !== undefined && stored.isMacroMode !== null) {
      this.isMacroMode.set(stored.isMacroMode);
      this.pageTitle.set(stored.isMacroMode ? 'Report Tool Pack' : 'Report Data Transfer');
    }
    if (stored?.formData) {
      this.reportForm.patchValue(stored.formData);
    }
    // Keep the indicator locked when it was pre-filled from a DataVision node
    if (stored?.isIndicatorReadonly) {
      this.isIndicatorReadonly.set(true);
    }
  }

  private initializeForm(): void {
    this.reportForm = this.fb.group({
      indicator: [{ OID: 0, Name: '' }, [this.validators.dictionaryRequiredValidator()]],
      startMonth: ['', [Validators.required, this.validators.monthYearSyntaxValidator('Start Month')]],
      endMonth: ['', [Validators.required, this.validators.monthYearSyntaxValidator('End Month')]],
      allFacilitiesCheckBox: [false],
      facilities: this.fb.array([], [this.validators.multiDictionaryRequiredValidator('facility')])
    }, { validators: [this.validators.monthRangeValidator] });
  }

  private prefillIndicator(selectedNode: DatavisionNode | undefined): void {
    if (!this.reportForm) {
      return;
    }
    // Levels that carry a concrete indicator (matches DatavisionActionVisibilityService where the report buttons appear)
    const indicatorLevels = ['RATE', 'R', 'INDICATOR', 'I', 'USERSELECTABLE', 'USER SELECTABLE', 'U', 'INTERMEDIATE'];
    const level = selectedNode?.Level?.toUpperCase()?.trim() || '';
    if (selectedNode && indicatorLevels.includes(level) && selectedNode.Indicator?.OID) {
      this.reportForm.patchValue({
        indicator: { OID: selectedNode.Indicator?.OID || 0, Name: selectedNode.Description || '' }
      });
      this.isIndicatorReadonly.set(true);
    }
  }

  private initializePill(): void {
    const isMacro = this.isMacroMode();
    const pillMode = isMacro ? 'RTK' : 'RDT';
    const pillTitle = isMacro ? 'Report Tool Pack' : 'Report Data Transfer';
    this.getOrInitializePill({
      Name: pillTitle,
      Description: pillTitle,
      Route: `/reporting/report-data-transfer/${this.functionCode}`,
      componentKey: `${pillMode}|${this.functionCode}|0|0`
    });
  }

  get facilitiesArray(): FormArray {
    return this.reportForm.get('facilities') as FormArray;
  }

  onSelectAllChange(event: Event): void {
    const isChecked = (event.target as HTMLInputElement)?.checked;
    const facilitiesControl = this.reportForm.get('facilities');

    if (isChecked) {
      facilitiesControl?.clearValidators();
      facilitiesControl?.setErrors(null);
    } else {
      facilitiesControl?.setValidators([this.validators.multiDictionaryRequiredValidator('facility')]);
    }
    facilitiesControl?.updateValueAndValidity();
  }

  onCompile(): void {
    this.submittedForm.set(true);

    if (this.reportForm.invalid) {
      this.toastService.genericToast('Validation Error', 'Please fill all required fields correctly', 'warning');
      return;
    }

    this.isCompiling.set(true);
    this.progress.set(0);
    this.subSink.sink = this.performCompileFlow().subscribe();
  }

  private performCompileFlow(): Observable<unknown> {
    const request = this.buildPreCheckRequest();

    return of(undefined).pipe(
      switchMap(() => this.service.preCheckReport(request)),
      tap((result: PreCheckResponse) => this.handlePreCheckResponse(result)),
      switchMap(() => this.service.reportDataTsfr(request)),
      tap((result) => this.validateTsfrResponse(result)),
      switchMap((tsfResult) => this.checkReportStatus(tsfResult)),
      switchMap((tsfResult) => this.getFileFromDisk(tsfResult)),
      switchMap(({ fileResult, tsfResult }) => this.downloadExcelFile(fileResult, tsfResult)),
      tap(({ blob, dataFileName }) => this.processDownloadedFile(blob, dataFileName)),
      catchError((error) => this.handleError(error))
    );
  }

  private handlePreCheckResponse(result: PreCheckResponse): void {
    if (result?.MessageError) {
      throw new Error(result.MessageError);
    }
    if (result?.MessageAsk) {
      this.toastService.genericToast('Confirm', result.MessageAsk, 'warning');
    }
    this.progress.set(20);
  }

  private validateTsfrResponse(result: { Filename?: string; ReportID?: number; MessageError?: string; MessageWarning?: string }): void {
    if (result?.MessageError) {
      throw new Error(result.MessageError);
    }
    if (!result?.Filename) {
      throw new Error('No filename returned from ReportDataTsfr');
    }
    this.progress.set(40);
  }

  private checkReportStatus(tsfResult: { ReportID?: number; Filename?: string }): Observable<{ ReportID?: number; Filename?: string }> {
    if (!tsfResult.ReportID) {
      return of(tsfResult);
    }

    return this.service.reportCheckStatus(tsfResult.ReportID).pipe(
      tap((statusResult) => {
        if (statusResult?.MessageError) {
          console.error('ReportCheckStatus error:', statusResult.MessageError);
        }
      }),
      catchError((error) => {
        console.warn('ReportCheckStatus failed, continuing anyway:', error);
        return of(null);
      }),
      map(() => tsfResult)
    );
  }

  private getFileFromDisk(tsfResult: { Filename?: string }): Observable<{ fileResult: FileGetFromDiskResponse; tsfResult: { Filename?: string } }> {
    if (!tsfResult.Filename) {
      throw new Error('No filename available');
    }
    return this.service.fileGetFromDisk(tsfResult.Filename).pipe(
      tap(() => this.progress.set(60)),
      map((fileResult) => ({ fileResult, tsfResult }))
    );
  }

  private downloadExcelFile(fileResult: FileGetFromDiskResponse, tsfResult: { Filename?: string }): Observable<{ blob: Blob; dataFileName: string }> {
    return this.service.getExcelFieldInfo().pipe(
      catchError(() => of(null)),
      tap(() => this.progress.set(80)),
      switchMap(() => {
        if (fileResult.FileStream || fileResult.FileData) {
          return this.decodeBase64ToBlob(fileResult, tsfResult);
        }
        const filePath = fileResult.OriginalFilename || fileResult.FilePath || fileResult.Name || tsfResult.Filename;
        const dataFileName = fileResult.Name || tsfResult.Filename || 'Report.xls';
        return this.service.downloadFile(filePath).pipe(
          map((blob) => ({ blob, dataFileName }))
        );
      })
    );
  }

  private decodeBase64ToBlob(fileResult: FileGetFromDiskResponse, tsfResult: { Filename?: string }): Observable<{ blob: Blob; dataFileName: string }> {
    const base64Data = fileResult.FileStream || fileResult.FileData;
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'application/vnd.ms-excel' });
    const dataFileName = fileResult.Name || tsfResult.Filename || 'Report.xls';
    return of({ blob, dataFileName });
  }

  private processDownloadedFile(blob: Blob, dataFileName: string): void {
    if (this.isMacroMode()) {
      this.progress.set(90);
      this.downloadMacroFile();
      return;
    }

    // Convert blob to text and parse for Utilities.exportToExcelFile
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter((line) => line.trim());
        const colHeaderIndex = lines.findIndex((line) => line.includes('\t'));
        const metaLines = colHeaderIndex > 0 ? lines.slice(0, colHeaderIndex) : [];
        const tabLines = colHeaderIndex >= 0 ? lines.slice(colHeaderIndex) : lines;

        // Determine column count from header line
        const colCount = Math.max((tabLines[0] || '').split('\t').length, 7);
        const blank = () => Object.fromEntries(Array.from({ length: colCount }, (_, i) => [`col${i}`, '']));
        const metaRow = (line: string) => ({ col0: line.trim(), ...Object.fromEntries(Array.from({ length: colCount - 1 }, (_, i) => [`col${i + 1}`, ''])) });
        const splitRow = (line: string) => Object.fromEntries(line.split('\t').map((c, i) => [`col${i}`, c.trim()]));

        const excelData = [
          blank(),                              // Row 1: blank at top
          ...metaLines.map(metaRow),            // Indicator, Start/End, facility name(s) in col A only
          blank(),                              // blank gap after last facility
          ...tabLines.map(splitRow),            // Column headers + data rows (tab-split)
        ];

        const fileName = dataFileName.toUpperCase().endsWith('.FIL')
          ? dataFileName.substring(0, dataFileName.length - 4) + '.xlsx'
          : dataFileName || `Report_${Date.now()}.xlsx`;

        Utilities.exportToExcelFile(excelData, fileName);

        this.progress.set(100);
        this.isCompiling.set(false);
        this.toastService.genericToast('Success', 'Excel file downloaded successfully', 'success');
      } catch (error) {
        console.error('Error processing Excel file:', error);
        // Fallback: download blob as-is
        const fileName = dataFileName.toUpperCase().endsWith('.FIL')
          ? dataFileName.substring(0, dataFileName.length - 4) + '.xls'
          : dataFileName || `Report_${Date.now()}.xls`;
        saveAs(blob, fileName);
        this.progress.set(100);
        this.isCompiling.set(false);
        this.toastService.genericToast('Success', 'Excel file downloaded successfully', 'success');
      }
    };
    reader.readAsText(blob);
  }

  private handleError(error: Error): Observable<never> {
    console.error('Error in performCompileFlow:', error);
    this.isCompiling.set(false);
    this.progress.set(0);
    this.toastService.genericToast('Error', `Report generation failed: ${error.message}`, 'error');
    return EMPTY;
  }

  private buildPreCheckRequest(): PreCheckRequest {
    const formValue = this.reportForm.value;
    const facilities = this.extractFacilities(formValue);

    return {
      Facilities: facilities,
      AllFacilities: formValue.allFacilitiesCheckBox,
      IndicatorOID: formValue.indicator.OID,
      StartMonth: formValue.startMonth,
      EndMonth: formValue.endMonth,
      SessionID: this.sessionID
    };
  }

  private extractFacilities(formValue: { allFacilitiesCheckBox?: boolean; facilities?: unknown[] }): FacilityDto[] {
    if (formValue.allFacilitiesCheckBox) {
      return [];
    }

    const facilityData = this.multiSelectData.facilities?.length > 0
      ? this.multiSelectData.facilities
      : formValue.facilities;

    if (!Array.isArray(facilityData) || facilityData.length === 0) {
      return [];
    }

    return facilityData
      .map((f: unknown) => {
        const facility = f as { facility?: number[] | { OID?: string; Name?: string; Code?: string }; facilityName?: string; OID?: number; Name?: string };
        if (!facility || !facility.facility) return null;

        const facilityOID = Array.isArray(facility.facility)
          ? facility.facility[0]
          : (typeof facility.facility === 'object' && facility.facility.OID ? parseInt(facility.facility.OID) : facility.OID);

        const facilityName = facility.facilityName
          || (typeof facility.facility === 'object' && !Array.isArray(facility.facility) ? facility.facility.Name : undefined)
          || facility.Name
          || '';

        const facilityCode = typeof facility.facility === 'object' && !Array.isArray(facility.facility) ? facility.facility.Code || '' : '';

        if (!facilityOID || !facilityName) return null;

        const result: FacilityDto = { OID: facilityOID, Name: facilityName };
        if (facilityCode) {
          result.Code = facilityCode;
        }
        return result;
      })
      .filter((f): f is FacilityDto => f !== null);
  }

  private buildCompileRequest(): GetTabularReportRequest {
    const formValue = this.reportForm.value;

    return {
      ReportName: 'QIND',
      OutputDevice: 'Excel',
      delimiter: '\t',
      sessionID: this.sessionID,
      UserName: this.userName,
      SelectionCriteria: {
        Parameters: [
          {
            DisplayName: 'Indicator',
            PredicateValues: [{ OID: formValue.indicator.OID, Name: formValue.indicator.Name }]
          },
          {
            DisplayName: 'Start Month',
            PredicateValues: [{ Name: formValue.startMonth }]
          },
          {
            DisplayName: 'End Month',
            PredicateValues: [{ Name: formValue.endMonth }]
          },
          {
            DisplayName: 'Facilities',
            PredicateValues: formValue.allFacilitiesCheckBox
              ? [{ OID: 0, Name: 'All Facilities' }]
              : formValue.facilities.map((f: { facility: number[]; facilityName: string }) => ({ OID: f.facility[0], Name: f.facilityName }))
          }
        ]
      }
    };
  }

  private downloadMacroFile(): void {
    const macroFilename = 'DVTOOLS2.xls';
    const macroFolder = 'DataVision';

    this.service.fileInfoGet(macroFilename, macroFolder).pipe(
      tap(() => this.progress.set(95)),
      switchMap(() => this.service.fileGet(macroFilename, macroFolder)),
      tap((result) => {
        if (result.MessageError) {
          throw new Error(result.MessageError);
        }

        const base64Data = result.FileStream || result.FileData;
        if (!base64Data) {
          throw new Error('No file data');
        }

        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        saveAs(new Blob([bytes], { type: 'application/vnd.ms-excel' }), macroFilename);
        this.progress.set(100);
        this.isCompiling.set(false);
        this.toastService.genericToast('Success', 'Macro file downloaded successfully', 'success');
      }),
      catchError((error) => {
        console.error('Error downloading macro file:', error);
        this.isCompiling.set(false);
        this.toastService.genericToast('Warning', 'Macro file could not be downloaded', 'warning');
        return EMPTY;
      })
    ).subscribe();
  }

  onCancel(): void {
    if (this.embedded) {
      // Just clear the form; Indicator Landing owns navigation/pill for this tab.
      this.submittedForm.set(false);
      this.reportForm.reset({ indicator: { OID: 0, Name: '' }, allFacilitiesCheckBox: false });
      this.facilitiesArray.clear();
      return;
    }
    this.navRouter.navigate(['/reporting/datavision-navigator', this.functionCode]);
  }

  private subscribeToPillClose(): void {
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.purgeSelf();
        this.navRouter.navigate([this.getReturnRoute()]);
      }
    });
  }

  protected getDataToStore(): ReportDataTransferState {
    return {
      formData: this.reportForm.value,
      isMacroMode: this.isMacroMode(),
      isIndicatorReadonly: this.isIndicatorReadonly()
    };
  }

  override ngOnDestroy(): void {
    if (!this.embedded) {
      this.saveDataToSessionStorage();
    }
    super.ngOnDestroy();
  }
}
