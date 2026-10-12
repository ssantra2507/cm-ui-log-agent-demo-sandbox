import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
  styleUrls: ['./restriction-multiselect.component.scss'],
})
export class RestrictionMultiselectComponent implements OnInit {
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
  private destroyRef = inject(DestroyRef);
  private modalRef?: BsModalRef;

  ngOnInit(): void {
    const initial = this.initialRestrictions();
    if (initial?.length) {
      this.selectedRestrictions.set(this.fromApi(initial));
    }
  }

  // ── helpers ───────────────────────────────────────────────────────────

  private fromApi(items: SmarTrackRulesIndicatorRestrictions[]): Restriction[] {
    return items
      .map((r) => ({
        oid: r.IndicatorRestrictions?.OID ?? 0,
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

    this.modalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);

    this.modalService.onHidden.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.modalRef?.content && !this.modalRef.content.isClosedByXButton) {
        const selectedData = this.modalRef.content.selectedData as DictTerm[];
        if (selectedData?.length) {
          const restrictions = selectedData.map((item) => ({
            oid: item.OID,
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
