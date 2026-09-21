import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CriticalCareEvent } from 'src/cm-model/public-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ConsultantsTabTestIds } from './consultants-tab.testids';

/**
 * Critical Care — Consultants / Admit Reasons tab (Tab 2).
 *
 * Two independent `cm-dictionarymultr` controls side by side (D-10). Legacy's two single-column
 * `MGrid`s (grdConsultants / grdAdmitReasons) map onto the existing repeating-single-dictionary control,
 * whose native rendering IS the design's "search box above a removable list" panel — so this tab builds
 * NO component of its own and no grid chrome.
 *
 * Reference implementation: `drug-therapy-general.component.{ts,html}` (same module, same
 * nested-single-term shape, already shipped).
 *
 * CF-017 is a live risk here: the two instances sit in one template over one form. Each therefore binds
 * its OWN `fgName`, its OWN `templateItem` key (`Consultant` vs `Reason`) and its OWN `parentArray`
 * snapshot — the control writes straight into `form.controls[fgName]` via `setMultiSelectControl`, so a
 * copy-pasted `fgName` would make the second panel silently overwrite the first.
 *
 * `cm-dictionarymultr` is `standalone: false` and declared in `CmCoreModule`, so this component imports
 * the MODULE, never the class.
 */
@Component({
  standalone: true,
  selector: 'cm-cc-consultants-tab',
  templateUrl: './consultants-tab.component.html',
  styleUrls: ['./consultants-tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ConsultantsTabComponent extends MidasTabComponent<CriticalCareEvent> implements OnChanges {
  readonly testIds: Readonly<Record<string, string>> = ConsultantsTabTestIds;


  /** encounterOID drives the dictionary lookups' security/context (dictEncounterOID). */
  @Input() encounterOID: number;

  /**
   * STABLE snapshots for `[parentArray]`, refreshed only when `theModel` itself changes.
   *
   * A live form-value getter returns a NEW array reference on every change-detection cycle, which makes
   * the control's `ngOnChanges` fire and `buildControl()` rebuild the whole FormArray on every check
   * (documented at drug-therapy-general.component.ts:41-42). Two separate fields, one per panel.
   */
  public consultantsData: unknown[] = [];
  public admissionReasonsData: unknown[] = [];

  constructor(modalService: BsModalService, private cdRef: ChangeDetectorRef) {
    super(modalService);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel) {
      this.consultantsData = this.theModel?.Consultants ?? [];
      this.admissionReasonsData = this.theModel?.AdmissionReasons ?? [];
    }
  }

  /** Consultants FormArray accessor. NOTE: cm-dictionarymultr REPLACES this control with its own
   * UntypedFormArray (setMultiSelectControl), preserving and re-applying whatever validator was on the
   * parent's placeholder (dictionarymultr.component.ts:242). */
  public get consultants(): UntypedFormArray {
    return this.theForm?.get('Consultants') as UntypedFormArray;
  }

  /** AdmissionReasons FormArray accessor. */
  public get admissionReasons(): UntypedFormArray {
    return this.theForm?.get('AdmissionReasons') as UntypedFormArray;
  }

  /** A multi-select from the lookup modal updates several rows at once; OnPush needs telling, or the
   * new rows do not paint until an unrelated event fires (drug-therapy-general.component.ts:91-95). */
  public onListChanged(): void {
    this.cdRef.markForCheck();
  }
}
