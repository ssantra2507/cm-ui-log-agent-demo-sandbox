import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { ISymplListOption } from '@symplr-ux/alloy-components/dist/types/model/SymplListOption.model';
import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DocumentLabelProduct, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { DEFAULT_LABEL } from '../../services/document-geometry';
import { CUSTOM_LABEL_PRODUCT, LabelInformationModalComponent } from '../label-information-modal/label-information-modal.component';
import { LabelOptionsModalTestIds } from './label-options-modal.testids';

/** Product legacy falls back to when the last custom label is deleted (`LabelOptions.vb:223`). */
const FALLBACK_PRODUCT = 'Avery Standard (Laser and Inkjet)';

/** "Label Options" — legacy `Reporting/LabelOptions.vb`: product, label list, information, Details / New Label / Delete, OK / Close. */
@Component({
  selector: 'cm-app-dde-label-options-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './label-options-modal.component.html',
  styleUrl: './label-options-modal.component.scss',
})
export class LabelOptionsModalComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = LabelOptionsModalTestIds;

  // ---- initialState
  chosenLabel: ReporTrackDocumentLabel | null = null;
  readOnly = false;

  /** Emits the chosen label on OK; never on Close. */
  readonly applied = new EventEmitter<ReporTrackDocumentLabel>();

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly products = signal<DocumentLabelProduct[]>([]);
  readonly productName = signal('');
  readonly selected = signal<ReporTrackDocumentLabel | null>(null);
  readonly busy = signal(false);

  readonly productOptions = computed<ISymplDropdownOption[]>(() => this.products().map((p) => ({ key: p.Name, text: p.Name })));
  readonly currentProduct = computed(() => this.products().find((p) => p.Name === this.productName()) ?? null);
  /** Rows read "<Name>-<Type>" as legacy's grid (`LabelOptions.vb:142`). */
  readonly labelOptions = computed<ISymplListOption[]>(() =>
    (this.currentProduct()?.Labels ?? []).map((l) => ({ key: l.Name ?? '', text: `${l.Name ?? ''}-${l.Type ?? ''}` }))
  );
  readonly canDelete = computed(() => !this.readOnly && !!this.selected()?.IsCustom);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.reportingService
      .getDocumentLabels()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (products) => {
          this.loading.set(false);
          if (!products?.length) {
            this.errorMessage.set('No document labels are defined.');
            return;
          }
          this.products.set(products);
          const chosen = this.chosenLabel ?? DEFAULT_LABEL;
          const product = products.find((p) => p.Name === chosen.ProductName) ?? products[0];
          this.selectProduct(product.Name, chosen.Name);
        },
        error: () => {
          this.loading.set(false);
          this.errorMessage.set('Unable to load the label catalogue.');
        },
      });
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  /** Product change selects the product's first label unless `labelName` is in it (`LabelOptions.vb:129-158`). */
  private selectProduct(name: string, labelName?: string): void {
    this.productName.set(name);
    const labels = this.products().find((p) => p.Name === name)?.Labels ?? [];
    this.selected.set(labels.find((l) => l.Name === labelName) ?? labels[0] ?? null);
  }

  onProduct(event: Event): void {
    const name = String((event as CustomEvent<string>).detail ?? '');
    if (name && name !== this.productName()) {
      this.selectProduct(name);
    }
  }

  onLabel(event: Event): void {
    const key = (event as CustomEvent<string | number>).detail;
    if (typeof key !== 'string' && typeof key !== 'number') {
      return;
    }
    const label = (this.currentProduct()?.Labels ?? []).find((l) => l.Name === String(key));
    if (label) {
      this.selected.set(label);
    }
  }

  /** Double-click accepts, as legacy `grdLabels_DoubleClick` (`LabelOptions.vb:79-85`). */
  onLabelDoubleClick(event: Event): void {
    this.onLabel(event);
    this.ok();
  }

  /** Width / Height shown as "0.0# in" (`LabelOptions.vb:167-169`). */
  inches(value: number | undefined): string {
    const v = Number(value ?? 0);
    const text = (Math.round(v * 100) / 100).toFixed(2).replace(/0$/, '');
    return `${text} in`;
  }

  /** Details / New Label — legacy `btnNewLabel_Click` (`LabelOptions.vb:86-106`). */
  openInformation(isNew: boolean): void {
    const label = this.selected();
    if (!label || this.busy()) {
      return;
    }
    const ref = this.modalService.show(
      LabelInformationModalComponent,
      Utilities.getModalOptions<LabelInformationModalComponent>(
        {
          label: { ...label },
          isNew,
          existingNames: this.products().flatMap((p) => (p.Labels ?? []).map((l) => l.Name ?? '')),
          readOnly: this.readOnly,
        },
        'modal-lg modal-dialog-centered dde-label-information-dialog'
      )
    );
    ref.content?.saved?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((saved: ReporTrackDocumentLabel) => this.saveCustom(saved));
  }

  private saveCustom(label: ReporTrackDocumentLabel): void {
    this.busy.set(true);
    this.reportingService
      .saveDocumentCustomLabel(label)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (custom) => {
          this.busy.set(false);
          this.setCustomLabels(custom, label.Name);
        },
        error: () => {
          this.busy.set(false);
          this.errorMessage.set(`${label.Name ?? ''} could not be saved.`);
        },
      });
  }

  /** Delete a custom label — legacy `btnDelete_Click` Yes/No, default No (`LabelOptions.vb:107-117`). */
  deleteLabel(): void {
    const label = this.selected();
    if (!label?.IsCustom || this.readOnly || this.busy()) {
      return;
    }
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message: `${label.Name ?? ''} will be permanently deleted.\n\nContinue?`,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the affirmative value deletes.
      if (ref?.content?.value !== 'Yes') {
        return;
      }
      this.busy.set(true);
      this.reportingService
        .deleteDocumentCustomLabel(label)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (custom) => {
            this.busy.set(false);
            this.setCustomLabels(custom, undefined);
          },
          error: () => {
            this.busy.set(false);
            this.errorMessage.set(`${label.Name ?? ''} could not be deleted.`);
          },
        });
    });
  }

  /** Port of `SetCustomLabels` (`LabelOptions.vb:184-232`): replace / add / drop the "Custom Labels" product. */
  private setCustomLabels(custom: DocumentLabelProduct | null, selectName: string | undefined): void {
    const others = this.products().filter((p) => p.Name !== CUSTOM_LABEL_PRODUCT);
    const hasLabels = !!custom?.Labels?.length;
    if (hasLabels) {
      const existing = this.products().findIndex((p) => p.Name === CUSTOM_LABEL_PRODUCT);
      const next = [...this.products()];
      const product = { ...custom, Name: CUSTOM_LABEL_PRODUCT };
      if (existing > -1) {
        next[existing] = product;
      } else {
        next.push(product);
      }
      this.products.set(next);
      if (selectName) {
        this.selectProduct(CUSTOM_LABEL_PRODUCT, selectName);
      } else if (this.productName() === CUSTOM_LABEL_PRODUCT) {
        this.selectProduct(CUSTOM_LABEL_PRODUCT);
      }
      return;
    }
    this.products.set(others);
    const fallback = others.find((p) => p.Name === FALLBACK_PRODUCT) ?? others[0];
    if (fallback) {
      this.selectProduct(fallback.Name);
    } else {
      this.productName.set('');
      this.selected.set(null);
    }
  }

  ok(): void {
    const label = this.selected();
    if (this.readOnly || !label) {
      return;
    }
    this.applied.emit({ ...label });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
