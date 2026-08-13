import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictFilter } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { hasValue, Utilities } from 'src/cm-core/classes/utilities';
import { DrugTherapy } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';

@Component({
  standalone: false,
  selector: 'cm-drug-therapy-general',
  templateUrl: './drug-therapy-general.component.html',
  styleUrls: ['./drug-therapy-general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrugTherapyGeneralComponent extends MidasTabComponent<DrugTherapy> implements OnInit, OnChanges {
  /** SNOMED-hierarchy filter parameter for the Drug lookup (OID of the currently selected Drug). */
  @Input() drugSnomedParameter = '0';
  /** functionCode drives dictionary security context. */
  @Input() override functionCode;
  /** encounterOID for dictionary lookups. */
  @Input() encounterOID: number;
  /** patient OID for dictionary lookups. */
  @Input() patientOID: number;
  /** emits when the Drug selection changes so the parent can refresh the SNOMED filter parameter. */
  @Output() drugChanged = new EventEmitter<void>();
  /** lookupID for dictionary lookups (sessionUID.encounterOID) */
  public lookupID: string;
  /** stable snapshot of AdverseReactions data for cm-dictionarymultr's parentArray — set once per theModel change,
   * never a live form-value getter (a fresh array reference every CD cycle makes the control rebuild on every check). */
  public adverseReactionsData: unknown[] = [];

  /** dictionary enum reference for the template */
  public DictionaryEnum = DictionaryEnum;
  /** DictFilter reference for the template */
  public DictFilter = DictFilter;
  /** hasValue helper for template use */
  public hasValue = hasValue;
  /** validationError helper for template use */
  public validationErrors = Utilities.validationError;

//Justified field is the STRING 'Yes'/'No'/'' (not a boolean, see getDefaultDrugTherapyForm).
  public justifiedOptions: Array<{ key: string; text: string }> = [
    { key: 'Yes', text: 'Yes' },
    { key: 'No', text: 'No' },
  ];

  /** constructor */
  constructor(
    protected modalService: BsModalService,
    private authenticationService: AuthenticationService,
    private cdRef: ChangeDetectorRef
  ) {
    super(modalService);
  }

  /** initialize */
  ngOnInit(): void {
    // Compute lookupID as sessionUID.encounterOID
    this.lookupID = this.authenticationService.getSessionId().toString();
  }

  /** AdverseReactions form array accessor */
  public get adverseReactions(): UntypedFormArray {
    return this.theForm?.get('AdverseReactions') as UntypedFormArray;
  }

  /** reaction row accessor */
  public reactionGroup(index: number): UntypedFormGroup {
    return this.adverseReactions?.at(index) as UntypedFormGroup;
  }

  /** ngOnChanges refreshes the stable adverseReactionsData snapshot only when theModel itself changes. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel) {
      this.adverseReactionsData = this.theModel?.AdverseReactions ?? [];
    }
  }

  /** onDrugSelected notifies the parent that the SNOMED filter parameter must update. */
  public onDrugSelected(): void {
    this.drugChanged.emit();
  }

  /** onAdverseReactionsChanged marks this OnPush component for check so a modal multi-select
   * (which updates several rows at once) reflects on screen without waiting for an unrelated event. */
  public onAdverseReactionsChanged(): void {
    this.cdRef.markForCheck();
  }

  /** Justified selection. sympl-dropdown (via cm-staticdropdown) reports the chosen option's
   * `key` on event.detail — matches Blood Bank's onJustifiedChanged pattern. */
  public onJustifiedChanged(event: CustomEvent<string>): void {
    const control = this.theForm?.get('Justified');
    control?.setValue(event?.detail ?? '');
    control?.markAsDirty();
  }
}
