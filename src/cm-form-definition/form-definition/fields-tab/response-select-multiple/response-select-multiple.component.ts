import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  Input,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { catchError, map, Observable, of, Subject, switchMap } from 'rxjs';
import { warningMessages } from 'src/cm-core/classes/constant';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { ResponseSelectMultipleTestIds } from './response-select-multiple.testids';

@Component({
  standalone: false,
  selector: 'cm-app-response-select-multiple',
  templateUrl: './response-select-multiple.component.html',
  styleUrls: ['./response-select-multiple.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseSelectMultipleComponent implements OnInit, AfterViewInit {
  readonly testIds: Readonly<Record<string, string>> = ResponseSelectMultipleTestIds;


  @Input() responseTypeTitle;
  @Input() definitionGridData;
  /**
   * Medical Records Definition (`MRS`). Legacy `FocusDefinition.vb`'s tab has only the dictionary and a
   * Subcriteria grid (`:475-477`) — no Terms picker, no Display Order — and the grid is always shown.
   */
  @Input() isMrs = false;
  displayOrderCollection = [];
  dictionaryToSearch: string;
  /**
   * A dictionary is picked but its `DictionaryEnum` key could not be resolved — the call failed, or the server
   * named none. The Subcriteria lookups are then left out rather than shown keyless: a keyless lookup posts no
   * `DictNum` and the server errors. They are not `disabled` instead, because that disables the row's
   * FormArray and drops the saved Subcriteria from the form's value. While a key is pending, or no dictionary
   * is picked, neither the lookups nor this message are shown.
   */
  dictionaryUnresolved = false;
  readonly dictionaryUnresolvedMessage = warningMessages.subCriteriaDictionaryUnresolved;

  private beginWithemptyDictEntry = { SubCriteriaBeginWith: { OID: 0, Code: '', Name: '' } };
  private subCriteriaBeginWithTemplate = {
    SubCriteriaBeginWith: [this.beginWithemptyDictEntry],
    SubCriteriaBeginWithName: [''],
  };
  private endWithWithemptyDictEntry = { SubCriteriaEndWith: { OID: 0, Code: '', Name: '' } };
  private subCriteriaEndWithTemplate = {
    SubCriteriaEndWith: [this.endWithWithemptyDictEntry],
    SubCriteriaEndWithName: [''],
  };

  private subCriteriaEmptyDictEntry = { SubCriteria: { OID: 0, Code: '', Name: '' } };
  private SubCriteriaWithTemplate = {
    SubCriteria: [this.subCriteriaEmptyDictEntry],
    SubCriteriaName: [''],
  };
  private displayOrderOption = [
    { name: 'Default Dictionary', value: '1' },
    { name: 'Specified', value: '2' },
  ];

  private subCriteria;
  private subCriteriaBeginWith;
  private subCriteriaEndWith;
  public previousValue;
  /** OID of the dictionary the Subcriteria were entered against — legacy's `miSubCritDictOID`. */
  private subCriteriaDictionaryOID = 0;
  private readonly apiCoreService = inject(ApiCoreService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dictionaryChanged$ = new Subject<void>();
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService,
    private formDefinitionService: FormDefinitionService
  ) {
    // `switchMap` so a quick re-pick never lets the earlier, slower answer win.
    this.dictionaryChanged$
      .pipe(
        switchMap(() => this.resolveDictionaryKey()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((key) => {
        this.dictionaryToSearch = key;
        this.dictionaryUnresolved = !key && this.currentDictionaryOID() > 0;
        this.cdRef?.markForCheck();
      });
  }
  ngOnInit(): void {
    this.previousValue = this.definitionGridData?.get('DictTermsToUse')?.value;
    this.subCriteriaBeginWith = this.definitionGridData?.get('SubCriteriaBeginWith')?.value;
    this.subCriteriaEndWith = this.definitionGridData?.get('SubCriteriaEndWith')?.value;
    this.subCriteria = this.definitionGridData?.get('SubCriteria')?.value;

    // MRS keeps its Subcriteria whatever `DictTermsToUse` holds — the clearing below is Terms-mode logic.
    const termsMode = this.isMrs ? null : this.previousValue;
    if (termsMode === 'All') {
      this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith').patchValue({});
      this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith').patchValue({});
      this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria').patchValue({});
      this.subCriteriaBeginWith = [];
      this.subCriteriaEndWith = [];
      this.subCriteria = [];
    } else if (termsMode === 'Selected') {
      this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith').patchValue({});
      this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith').patchValue({});
      this.subCriteriaBeginWith = [];
      this.subCriteriaEndWith = [];
    } else if (termsMode === 'BeginEnd') {
      this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria').patchValue({});
      this.subCriteria = [];
    }
    // Every dictionary-backed type opens with a working default rather than an empty picker. The required
    // check (`FieldTabService.dictionaryRequiredForDictionaryTypes`, marked by the label's `req_field`
    // asterisk) still stands, so clearing the dictionary invalidates the row; the default is only a starting
    // point the user can see and replace, and `FieldsTabV2Component` opens this panel so it is seen.
    //
    // Delegated to `applyDefaultDictionary` rather than tested here as `=== ''`: that comparison missed a
    // row holding a partial or `OID: 0` term, and it could disagree with the validator about whether a row
    // already had a dictionary. The service applies the validator's own test, and refuses on any row whose
    // response type is not dictionary-backed.
    //
    // This runs once per component instance, in `ngOnInit`, so it cannot re-enter and overwrite a clear the
    // user makes while the panel is open — a clear leaves the row invalid (which is the point) until the
    // user picks a dictionary or the panel is closed and re-opened, which is a fresh open.
    if (this.fieldTabService?.applyDefaultDictionary(this.definitionGridData)) {
      // Read back rather than assumed to be `All`: the service leaves an existing `DictTermsToUse` alone,
      // and `previousValue` has to stay the value `selectTerms` compares the user's next pick against.
      this.previousValue = this.definitionGridData?.get('DictTermsToUse')?.value;
    }

    this.subCriteriaDictionaryOID = this.currentDictionaryOID();
    this.fieldTabService?.selectTerm.next(true);
    this.procedureChanged();
  }
  selectTerms(selectedTerm) {
    if (this.previousValue !== selectedTerm?.target?.value) {
      if (this.definitionGridData?.get('DisplayOrder')?.value === '') {
        this.definitionGridData?.get('DisplayOrder')?.setValue('1');
      }
      if (
        this.previousValue !== 'All' &&
        (this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith')?.value?.Name ||
          this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith')?.value?.Name ||
          this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria')?.value?.Name) !== undefined
      ) {
        const message = warningMessages.selectTermChange;
        const modalOptions = this.formDefinitionService.modalWindowConfig(message, true);
        modalOptions.ignoreBackdropClick = true;
        const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

        let removeData = this.modalService?.onHide?.subscribe(() => {
          if (this.fieldTabService?.modalServiceResposeCheck(responseTypeChangeModelRef)) {
            this.previousValue = selectedTerm?.target?.value;
            this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith').patchValue({});
            this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith').patchValue({});
            this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria').patchValue({});
            // The dictionary is kept: legacy's Terms radio only clears the SubCriteria grids
            // (`rbSubCritAllTerms_CheckedChanged` → `ClearSubCritControls`, `UserFormDefinition.vb:18313-18340`).
            this.definitionGridData?.get('DisplayOrder')?.setValue('1');
            this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
            this.subCriteria = [];
            this.subCriteriaBeginWith = [];
            this.subCriteriaEndWith = [];
            this.revalidateSubCriteria();
            this.fieldTabService?.validateTabOnChange(this.definitionGridData);
            this.cdRef?.detectChanges();
          } else {
            this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
          }
          removeData?.unsubscribe();
        });
      } else {
        this.previousValue = selectedTerm?.target?.value;
        this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
        this.revalidateSubCriteria();
        this.fieldTabService?.validateTabOnChange(this.definitionGridData);
      }
    }
  }

  // `FieldTabService.subCriteriaRequired` is conditional on this row's `DictTermsToUse`, and Angular
  // only re-runs a control's own validators when that control itself changes — so switching Terms has
  // to ask each SubCriteria array to recheck itself, or it keeps whatever the previous mode left behind
  // (same reasoning as `FieldsTabV2Component.changeResponseType`'s `MidicDictionary` recheck).
  //
  // Callers then republish `tabvalid` with `validateTabOnChange` — the same verdict the Subcriteria
  // lookups' `(changed)` publishes. The shell's Add Row is disabled on `tabvalid`, and leaving `Selected`
  // destroys the lookup that set it, so without this Add Row stayed disabled after going back to `All`
  // (AB#1782909). The recheck runs with `emitEvent: false`, so nothing else would notice either.
  private revalidateSubCriteria() {
    this.definitionGridData?.get('SubCriteria')?.updateValueAndValidity({ emitEvent: false });
    this.definitionGridData?.get('SubCriteriaBeginWith')?.updateValueAndValidity({ emitEvent: false });
    this.definitionGridData?.get('SubCriteriaEndWith')?.updateValueAndValidity({ emitEvent: false });
  }
  /**
   * Points the Subcriteria lookups at the dictionary the picked directory term stands for. Legacy resolves
   * it from the term on the server (`DictGetByOID`, `FocusDefinition.vb:2568-2572`, `:4042-4045`); it used
   * to be guessed here by title-casing the term's display name, which only matched a `DictionaryEnum` key
   * by coincidence (`SURG-GROUPS OF SURGICAL PROCEDURES` gave `SurgGroups ` for `SurgGrpsSurgProcs`), so
   * the lookup posted no `DictNum` and the server errored.
   */
  procedureChanged() {
    // Subcriteria are terms of the old dictionary, so a different dictionary clears them, as legacy's
    // `dicSubCriteria_Validated` does (`UserFormDefinition.vb:21719-21765`, `FocusDefinition.vb:4039-4051`).
    // Compared by OID because the lookup also reports a blur that left the dictionary as it was.
    const oid = this.currentDictionaryOID();
    if (oid !== this.subCriteriaDictionaryOID) {
      this.subCriteriaDictionaryOID = oid;
      // Both belong to the previous dictionary. Until the new answer arrives the lookups are left out (the
      // template shows them only with a key) rather than searching the old dictionary, and the previous
      // failure's message is not shown against the new pick.
      this.dictionaryToSearch = undefined;
      this.dictionaryUnresolved = false;
      this.clearSubCriteria();
    }
    this.dictionaryChanged$.next();
  }

  /**
   * Empties all three Subcriteria lists. The row's arrays are cleared directly so a list not on screen for
   * the current Terms mode is emptied too; the fresh `parentArray`s rebuild the ones that are.
   */
  private clearSubCriteria() {
    ['SubCriteria', 'SubCriteriaBeginWith', 'SubCriteriaEndWith'].forEach((name) => {
      const list = this.definitionGridData?.get(name);
      if (list instanceof FormArray) {
        list.clear({ emitEvent: false });
      }
    });
    this.subCriteria = [];
    this.subCriteriaBeginWith = [];
    this.subCriteriaEndWith = [];
    this.revalidateSubCriteria();
    this.fieldTabService?.validateTabOnChange(this.definitionGridData);
    this.cdRef?.markForCheck();
  }

  private currentDictionaryOID(): number {
    return Number(this.definitionGridData?.get('MidicDictionary')?.value?.OID) || 0;
  }

  /**
   * The `DictionaryEnum` key for the row's dictionary, resolved from the directory term's OID on the server.
   * Nothing on the client can stand in for it: the OID is not the fileman number (360 is
   * `SurgGrpsSurgProcs_240`), a saved term comes back with `Code` empty, and the number an enum value ends
   * in is shared (`SurgicalClass_11` / `RiskManagement_11`). A cleared term leaves the lookup with none.
   */
  private resolveDictionaryKey(): Observable<string | undefined> {
    const oid = this.currentDictionaryOID();
    if (oid <= 0) {
      return of(undefined);
    }
    // A failure resolves to no key, never the previous one: that belongs to the dictionary picked before, and
    // the Subcriteria were just cleared for this one. The interceptor toasts the HTTP error; the panel's own
    // message (`dictionaryUnresolved`) says what it means for the lookups.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.getDictionaryEnumByOID(oid).pipe(
        map((dictionary) => this.toDictionaryKey(dictionary)),
        catchError(() => of(undefined))
      );
  }

  /**
   * `cm-dictionarymultr` takes a `DictionaryEnum` key, while the server answers with its value — or `None`
   * when the OID names no dictionary, which leaves the lookup with none.
   */
  private toDictionaryKey(dictionary: string | null | undefined): string | undefined {
    if (!dictionary || dictionary === 'None' || dictionary === DictionaryEnum.NotDefinedInEnum) {
      return undefined;
    }
    return Object.keys(DictionaryEnum).find((key) => DictionaryEnum[key] === dictionary);
  }

  /**
   * Header of the Subcriteria lookup popup (`{{ lookuptitle }} Dictionary`) — the dictionary picked above,
   * as legacy's grid lookup follows `dicSubCriteria` (`FocusDefinition.vb:2567-2572`, `:4042-4045`), falling
   * back to Focus Subcriteria, the dictionary legacy defaults to when none is picked.
   */
  get subCriteriaLookupTitle(): string {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.definitionGridData?.get('MidicDictionary')?.value?.Name || 'Focus-Subcriteria';
  }

  /**
   * The dictionary is locked once the field is stored: `LocationToStore` for Form Designer modules, and for
   * MRS a saved criterion (`FocusDefinition.vb:2586-2587`, `:3623-3627`). A copied MRS row clears `Saved`,
   * so its dictionary stays editable, as legacy's Paste Row does (`:3727-3737`).
   */
  get isDictionaryReadonly(): boolean {
    const row = this.definitionGridData?.getRawValue();
    return !!row?.LocationToStore || (this.isMrs && !!row?.Saved);
  }

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
  ngAfterViewInit(): void {
    this.cdRef.detectChanges();
  }
}
