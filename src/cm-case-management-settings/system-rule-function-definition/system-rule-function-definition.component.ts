import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, inject, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { forkJoin } from 'rxjs';
import {
  DictTerm,
  FunctionListFavorites,
  FunctionListItem,
  HCMService,
  MidasFunctions,
  SmarTrackWorklistFromRulesToFavorites,
} from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { hasValue, Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { SidebarCommentsService, SysRuleFunctionRow } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PillEntity } from 'src/cm-model/core';

export interface SystemRuleFunctionDefinitionStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-system-rule-function-definition',
  templateUrl: './system-rule-function-definition.component.html',
  styleUrls: ['./system-rule-function-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class SystemRuleFunctionDefinitionComponent implements OnInit, OnDestroy {
  theForm: FormGroup;

  hasValue = hasValue;

  systemRuleOptions: Array<{ key: string; text: string }> = [
    { key: 'URE', text: 'Concurrent Review' },
    { key: 'URSE', text: 'Support Services' },
  ];

  selectedFacilityIndex: number | null = null;
  private facilitiesClipboard: DictTerm | null = null;

  public userOID: number;

  private ruleFavorites: SmarTrackWorklistFromRulesToFavorites | null = null;

  private bsModalRef: BsModalRef<DictLookupComponent>;
  private authService = inject(AuthenticationService);
  private hcmApiService = inject(HCMService);
  private sidebarCommentsService = inject(SidebarCommentsService);
  private toastService = inject(ToastNotificationService);
  private ngZone = inject(NgZone);
  private cdRef = inject(ChangeDetectorRef);
  private reportList: DictTerm[] = [];
  private route = inject(ActivatedRoute);
  functionCode: MidasFunctions;

  constructor(private fb: FormBuilder, private modalService: BsModalService) {}

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.theForm = this.fb.group({
      SystemRule: ['URE'], // Default to Concurrent Review
      Facilities: this.fb.array([]),
    });

    this.userOID = this.authService.getUser()?.OID;

    // Load Concurrent Review facilities on initialization
    this.loadRuleFavoritesAndReports();
  }

  onSystemRuleChanged(event: CustomEvent<string | number> | string | number): void {
    const value =
      event && typeof event === 'object' && 'detail' in event
        ? (event as CustomEvent<string | number>).detail
        : (event as string | number);
    this.ngZone.run(() => {
      // Close sidebar when switching tabs
      this.selectedFacilityIndex = null;
      if (this.authService.getSideBarState()) {
        this.sidebarCommentsService.setSysRuleFunctionsSidebarStatus(false);
        this.authService.setSideBarState(false, false);
      }

      this.theForm.get('SystemRule')?.setValue(value ?? null);
      this.cdRef.detectChanges();
      this.loadRuleFavoritesAndReports();
    });
  }

  private loadRuleFavoritesAndReports(): void {
    const systemRule = (this.theForm.get('SystemRule')?.value as string) ?? '';
    if (!systemRule) {
      return;
    }
    forkJoin({
      rules: this.hcmApiService.sysRuleFunctionsGet(systemRule, false),
      reports: this.hcmApiService.reportListGet('SRF'),
    }).subscribe({
      next: ({ rules, reports }) => {

        this.ruleFavorites = rules;

        this.reportList =
          reports?.Reports?.map(r => ({
            OID: r.OID,
            Name: r.Name,
            Code: r.FunctionCode
          })) ?? [];

        this.populateFacilitiesFromRules();
      },
    });
  }

  private populateFacilitiesFromRules(): void {
    const facilities: DictTerm[] = (this.ruleFavorites?.RuleFavorites ?? [])
      .map((group) => group?.Facility)
      .filter((f): f is DictTerm => !!f?.OID);

    this.facilitiesArray.clear();
    facilities.forEach((f) => this.facilitiesArray.push(this.fb.group({ Facility: [f], IsNew: [false] })));
    this.selectedFacilityIndex = null;
  }

  get facilitiesArray(): FormArray {
    return this.theForm.get('Facilities') as FormArray;
  }

  getFacilitiesControls(): AbstractControl[] {
    return this.facilitiesArray.controls;
  }

  openAddFacilityLookup(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.Facility,
        lookuptitle: null,
        fieldLabelText: 'Facility',
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList: this.facilitiesArray.controls
          .map((c) => (c.get('Facility').value as DictTerm)?.OID)
          .filter((oid): oid is number => oid != null),
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const selected: DictTerm[] = this.bsModalRef.content?.selectedData ?? [];
      selected.forEach((item) => this.addFacility(item));
      if (selected.length) {
        this.theForm.markAsDirty();
      }
    });
  }

  selectFacility(index: number): void {
    this.selectedFacilityIndex = index;
    this.cdRef.detectChanges();
    const facility = this.facilitiesArray.at(index)?.get('Facility').value as DictTerm;
    if (!facility) {
      return;
    }
    this.showRuleFunctionsForFacility(facility);
  }

  private showRuleFunctionsForFacility(facility: DictTerm): void {
    if (!this.ruleFavorites) {
      this.loadRuleFavoritesAndReports();
      return;
    }
    if (!this.authService.getSideBarState()) {
      this.authService.setSideBarState(true, false);
    }
    const rows = this.buildRuleFunctionRows(this.ruleFavorites, facility);
    this.sidebarCommentsService.setSysRuleFunctionsDetails({
      title: `HCM Concurrent Review Rule Functions for ${facility.Name ?? ''}`,
      functions: rows,
      reports: this.reportList
    });
    this.sidebarCommentsService.setSysRuleFunctionsSidebarStatus(true);
  }

  insertFacility(index: number): void {
    const newFacility = this.fb.group({ Facility: [null] });
    this.facilitiesArray.insert(index + 1, newFacility);
    this.theForm.markAsDirty();
  }

  cutFacility(index: number): void {
    const facility = this.facilitiesArray.at(index)?.get('Facility')?.value as DictTerm;
    if (facility?.OID) {
      this.facilitiesClipboard = facility;
      this.removeFacility(index);
    }
  }

  copyFacility(index: number): void {
    const facility = this.facilitiesArray.at(index)?.get('Facility')?.value as DictTerm;
    if (facility?.OID) {
      this.facilitiesClipboard = facility;
    }
  }

  pasteFacility(): void {
    if (this.facilitiesClipboard?.OID) {
      this.addFacility(this.facilitiesClipboard);
    }
  }

  hasFacilityValue(item: AbstractControl): boolean {
    const facility = item.get('Facility')?.value as DictTerm;
    return !!facility?.OID;
  }

  canDeleteFacility(): boolean {
    return this.facilitiesArray.length > 1;
  }

  isClipboardEmpty(): boolean {
    return !this.facilitiesClipboard?.OID;
  }

  removeFacility(index: number): void {
    this.facilitiesArray.removeAt(index);
    if (this.selectedFacilityIndex === index) {
      this.selectedFacilityIndex = null;
      this.sidebarCommentsService.setSysRuleFunctionsSidebarStatus(false);
    }
    this.theForm.markAsDirty();
  }

  removeFacilityByControl(control: AbstractControl): void {
    const index = this.facilitiesArray.controls.indexOf(control);
    if (index !== -1) {
      this.removeFacility(index);
    }
  }

  ngOnDestroy(): void {
    this.sidebarCommentsService.setSysRuleFunctionsSidebarStatus(false);
    this.sidebarCommentsService.setSysRuleFunctionsDetails(null);
    this.authService.setSideBarState(false, false);
  }

  onCancel(): void {
    this.theForm.reset({ SystemRule: null });
    this.facilitiesArray.clear();
    this.selectedFacilityIndex = null;
    this.sidebarCommentsService.setSysRuleFunctionsSidebarStatus(false);
  }

  onSave(): void {
    const systemRule = (this.theForm.get('SystemRule')?.value as string) ?? '';
    if (!systemRule) return;

    // Get live sidebar rows for the currently-selected facility
    const selectedFacility = this.selectedFacilityIndex != null
      ? this.facilitiesArray.at(this.selectedFacilityIndex)?.get('Facility')?.value as DictTerm
      : null;
    const liveRows = this.sidebarCommentsService.sysRuleFunctionsDetails.getValue()?.functions ?? [];

    // Build payload from facilitiesArray — covers both existing and newly-added facilities
    const ruleFavorites: FunctionListFavorites[] = this.facilitiesArray.controls
      .map((ctrl) => {
        const facility = ctrl.get('Facility')?.value as DictTerm;
        if (!facility?.OID) return null;

        // For the selected facility use live sidebar rows; for others use what the API returned
        const isSelected = facility.OID === selectedFacility?.OID;
        const rows = isSelected
          ? liveRows
          : (this.ruleFavorites?.RuleFavorites?.find((g) => g.Facility?.OID === facility.OID)?.Items ?? []).map(
              (item): SysRuleFunctionRow => ({
                Function: item._Function?.Name ?? item.ButtonText ?? '',
                FunctionDictTerm: {
                  OID: item._Function?.OID ?? item.FunctionOID ?? 0,
                  Name: item._Function?.Name ?? item.ButtonText ?? '',
                  Code: item._Function?.Code ?? (item.FunctionCode as string) ?? '',
                },
                FocusOrReportName: item.Focus?.Name ?? '',
              })
            );

        const items: FunctionListItem[] = rows
          .filter((r) => r.FunctionDictTerm?.OID)
          .map((r): FunctionListItem => {
            const functionTerm = { OID: Number(r.FunctionDictTerm.OID), Name: r.FunctionDictTerm.Name, Code: r.FunctionDictTerm.Code };
            const item: FunctionListItem = {
              ButtonText: r.FunctionDictTerm.Name,
              FunctionCode: r.FunctionDictTerm.Code as MidasFunctions,
              FunctionMenuText: r.FunctionDictTerm.Name,
              FunctionOID: Number(r.FunctionDictTerm.OID),
              _Function: functionTerm,
              Focus: { OID: Number(r.ReportDictTerm?.OID ?? 0), Name: r.ReportDictTerm?.Name ?? r.FocusOrReportName ?? '' },
              SubreportOID: Number(r.ReportDictTerm?.OID ?? 0),
            };
            // Server's JSON deserializer expects "Function" key, not "_Function"
            // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/dot-notation
            (item as any)['Function'] = functionTerm;
            return item;
          });

        return { Items: items, WorklistRule: systemRule, Facility: { ...facility, OID: Number(facility.OID) } } as FunctionListFavorites;
      })
      .filter((g): g is FunctionListFavorites => g !== null);

    this.hcmApiService.sysRuleFunctionsSet(systemRule, { RuleFavorites: ruleFavorites }).subscribe({
      next: () => {
        this.toastService.successToast();
        this.theForm.markAsPristine();
        // Mark all facilities as saved (not new)
        this.facilitiesArray.controls.forEach(ctrl => ctrl.get('IsNew')?.setValue(false));
      },
      error: () => this.toastService.ErrorToast('Save failed', 'Unable to save rule functions. Please try again.'),
    });
  }


  private buildRuleFunctionRows(
    rules: SmarTrackWorklistFromRulesToFavorites,
    facility: DictTerm
  ): SysRuleFunctionRow[] {
    const matchedGroup = rules?.RuleFavorites?.find((g) => g.Facility?.OID === facility.OID);
    if (!matchedGroup) {
      return [];
    }
    const items: FunctionListItem[] = matchedGroup.Items ?? [];

    return items.map((item) => {
      const functionName = item?._Function?.Name || item?.ButtonText || item?.FunctionMenuText || '';
      const functionOID = item?._Function?.OID ?? item?.FunctionOID ?? 0;
      const functionCode = item?._Function?.Code ?? item?.FunctionCode ?? '';
      return {
        Function: functionName,
        FunctionDictTerm: { OID: functionOID, Name: functionName, Code: functionCode },
        FocusOrReportName: item?.Focus?.Name ?? '',
      };
    });
  }

  private addFacility(item: DictTerm): void {
    const alreadyAdded = this.facilitiesArray.controls.some(
      (c) => (c.get('Facility').value as DictTerm)?.OID === item.OID
    );
    if (alreadyAdded) {
      return;
    }
    this.facilitiesArray.push(this.fb.group({ Facility: [item], IsNew: [true] }));
  }

  isNewFacility(item: AbstractControl): boolean {
    return item.get('IsNew')?.value === true;
  }

  getActiveTabLabel(): string {
    const systemRule = this.theForm.get('SystemRule')?.value as string;
    const option = this.systemRuleOptions.find(opt => opt.key === systemRule);
    return option?.text ?? '';
  }
}
