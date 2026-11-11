import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ComponentCriteriaTestIds } from './component-criteria.testids';

/**
 * Blood Bank — Component Criteria (read-only modal).
 *
 * Shows the transfusion criteria text configured for a blood component. Opened from the Components
 * grid row action; the parent resolves the text via `QMService.getBloodComponentCriteria(componentOID)`
 * and passes it through `initialState`. Kept local to the Blood Bank feature.
 *
 * Legacy note (Blood.vb:602-603): the criteria button stays available even in inquiry mode, so this
 * modal is NOT gated by isInquiry.
 */
@Component({
  standalone: true,
  selector: 'cm-app-blood-bank-component-criteria',
  templateUrl: './component-criteria.component.html',
  styleUrls: ['./component-criteria.component.scss'],
  imports: [CommonModule, AlloyFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ComponentCriteriaComponent {
  readonly testIds: Readonly<Record<string, string>> = ComponentCriteriaTestIds;


  /** Component name shown in the modal heading (from the selected grid row). */
  public componentName = '';
  /** Criteria text resolved server-side; may be empty. */
  public criteriaText = '';

  public bsModalRef = inject(BsModalRef);

  public close(): void {
    this.bsModalRef.hide();
  }
}
