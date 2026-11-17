import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  inject,
  input,
  output,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { take } from 'rxjs';
import { DictTerm, Dictionary, MidasFunctions, SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { Utilities } from 'src/cm-core/classes/utilities';

export interface Restriction {
  oid: number;
  name: string;
  category?: string;
}

@Component({
  selector: 'restriction-multiselect',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ReactiveFormsModule, CmCoreModule],
  templateUrl: './restriction-multiselect.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./restriction-multiselect.component.scss'],
})
export class RestrictionMultiselectComponent {
  public label = input<string>('Restriction');
  public required = input<boolean>(false);
  public invalid = input<boolean>(false);
  public readonly = input<boolean>(false);
  public functionCode = input<MidasFunctions>(MidasFunctions.STDF);

  public initialRestrictions = input<SmarTrackRulesIndicatorRestrictions[] | null>(null);

  public restrictionsChanged = output<SmarTrackRulesIndicatorRestrictions[]>();

  public selectedRestrictions = signal<Restriction[]>([]);
  public selectedOids = computed(() => this.selectedRestrictions().map((r) => r.oid));

  private modalService = inject(BsModalService);
  private modalRef?: BsModalRef;

  constructor() {
    // Track the host's list, not just its first value: the record can load (or the sidebar re-render) after init.
    effect(() => this.selectedRestrictions.set(this.fromApi(this.initialRestrictions() ?? [])));
  }

  // ── helpers ───────────────────────────────────────────────────────────

  private fromApi(items: SmarTrackRulesIndicatorRestrictions[]): Restriction[] {
    return items
      .map((r) => ({
        oid: Number(r.IndicatorRestrictions?.OID ?? 0),
        name: r.IndicatorRestrictions?.Name ?? '',
      }))
      .filter((r) => r.oid > 0);
  }

  private toApi(): SmarTrackRulesIndicatorRestrictions[] {
    return this.selectedRestrictions().map((r) => ({
      IndicatorRestrictions: { OID: r.oid, Name: r.name },
    }));
  }

  // ── user actions ──────────────────────────────────────────────────────

  public openRestrictionSelector(): void {
    if (this.readonly()) return;

    const ignoreList = this.selectedRestrictions().map((r) => ({
      OID: r.oid,
      Name: r.name,
      Code: '',
    }));

    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary: Dictionary.IndicatorRestriction605,
        title: 'Select Restrictions',
        fieldLabelText: this.label(),
        selectionMode: 'multiple' as 'single' | 'multiple',
        functionCode: this.functionCode() as MidasFunctions,
        searchSelectors: ['Description', 'Code'],
        ignoreList,
      },
      'dictionary-lookup-modal',
      false
    );

    const ref = this.modalService.show(DictlookupSelectValueComponent, modalOptions);
    this.modalRef = ref;

    ref.onHide?.pipe(take(1)).subscribe(() => {
      if (ref.content && !ref.content.isClosedByXButton) {
        const selectedData = ref.content.selectedData as DictTerm[];
        if (selectedData?.length) {
          // Lookup rows carry string OIDs.
          const restrictions = selectedData.map((item) => ({
            oid: Number(item.OID),
            name: item.Name || '',
          }));
          this.selectedRestrictions.set(restrictions);
          this.restrictionsChanged.emit(this.toApi());
        }
      }
      this.modalRef = undefined;
    });
  }

  public onRemoveRestriction(oid: number): void {
    if (this.readonly()) return;

    this.selectedRestrictions.update((current) => current.filter((r) => r.oid !== oid));
    this.restrictionsChanged.emit(this.toApi());
  }
}
