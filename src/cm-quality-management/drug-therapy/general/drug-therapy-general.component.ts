import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnInit,
  Output,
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
export class DrugTherapyGeneralComponent extends MidasTabComponent<DrugTherapy> implements OnInit {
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

  /** dictionary enum reference for the template */
  public DictionaryEnum = DictionaryEnum;
  /** DictFilter reference for the template */
  public DictFilter = DictFilter;
  /** hasValue helper for template use */
  public hasValue = hasValue;
  /** validationError helper for template use */
  public validationErrors = Utilities.validationError;

  /** constructor */
  constructor(protected modalService: BsModalService, private authenticationService: AuthenticationService) {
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

  /** onDrugSelected notifies the parent that the SNOMED filter parameter must update. */
  public onDrugSelected(): void {
    this.drugChanged.emit();
  }
}
