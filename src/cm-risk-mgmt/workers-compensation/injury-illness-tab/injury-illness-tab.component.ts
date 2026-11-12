import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { WorkersCompensationEvent } from 'src/cm-model/workers-compensation';
import { InjuryIllnessTabTestIds } from './injury-illness-tab.testids';

/** Injury/Illness tab: flat injury-detail form. The incident (file) number auto-generates from the
 *  injury date and is uniqueness-checked; both need the parent's WC service + OID state, so this tab
 *  bubbles (dateChanged)/(fileNoChanged) to the parent rather than owning the service.
 *  Default (Emulated) encapsulation — scoped styles only, so no ViewEncapsulation.None. */
@Component({
  selector: 'cm-wc-injury-illness-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './injury-illness-tab.component.html',
})
export class InjuryIllnessTabComponent extends MidasTabPushComponent<WorkersCompensationEvent> {
  readonly testIds: Readonly<Record<string, string>> = InjuryIllnessTabTestIds;

  // This tab is intentionally logic-free: it is a pure presentational form over `theForm`. All the
  // WC field controls bind directly via formControlName, and the only two behaviours — auto-generating
  // the incident number from the injury date and uniqueness-checking it — depend on the WC service and
  // the episode OID, which live on the parent. So instead of duplicating that state here, the tab just
  // emits (dateChanged)/(fileNoChanged) and lets the parent (onInjuryDateChanged/onFileNoChanged) act.
  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;

  /** Injury date lost focus — parent auto-generates the incident number when No. is empty. */
  @Output() dateChanged = new EventEmitter<void>();
  /** Incident number lost focus — parent uppercases + uniqueness-checks it. */
  @Output() fileNoChanged = new EventEmitter<void>();

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }
}
