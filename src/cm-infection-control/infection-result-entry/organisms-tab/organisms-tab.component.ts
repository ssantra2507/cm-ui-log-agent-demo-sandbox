import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, effect, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UntypedFormGroup } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, MicrobiologyResults, MicrobiologyResultsOrganisms, MicrobiologyResultsOrganismsSusceptibilities } from 'projects/cm-midas-api';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

@Component({
  standalone: true,
  selector: 'cm-micro-organisms-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './organisms-tab.component.html',
  styleUrls: ['./organisms-tab.component.scss'],
})
export class OrganismsTabComponent {
  theForm = input.required<UntypedFormGroup>();
  theModel = input<MicrobiologyResults>();
  isInquiry = input(false);
  isInterfaced = input(false);

  dataChanged = output<void>();

  /** List of organisms from the model */
  organisms = signal<MicrobiologyResultsOrganisms[]>([]);

  /** Currently selected organism row */
  selectedOrganism = signal<MicrobiologyResultsOrganisms | null>(null);

  /** Susceptibilities/drugs for the selected organism */
  susceptibilities = computed(() => this.selectedOrganism()?.Susceptibilities || []);

  isEditable = computed(() => !this.isInquiry() && !this.isInterfaced());

  private modalRef: BsModalRef;

  constructor(private modalService: BsModalService) {
    effect(() => {
      const organisms = this.theModel()?.Organisms || [];
      this.organisms.set(organisms);
      this.selectedOrganism.set(organisms.length > 0 ? organisms[0] : null);
    });
  }

  selectOrganism(organism: MicrobiologyResultsOrganisms): void {
    this.selectedOrganism.set(organism);
  }

  addOrganism(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.InfCultOrganisms,
        title: 'Add Organism',
        selectionMode: 'single',
        searchSelectors: ['Code', 'Description'],
      },
      'dictionary-lookup-modal',
      false
    );
    this.modalRef = this.modalService.show(DictLookupComponent, modalOptions);
    const subscription = this.modalService.onHide.subscribe(() => {
      subscription.unsubscribe();
      if (this.modalRef.content.selectedData?.length) {
        const item: DictTerm = this.modalRef.content.selectedData[0];
        const newOrganism: MicrobiologyResultsOrganisms = {
          Organism: item,
          Susceptibilities: [],
        };
        const updated = [...this.organisms(), newOrganism];
        this.organisms.set(updated);
        this.theModel().Organisms = updated;
        this.selectOrganism(newOrganism);
        this.dataChanged.emit();
      }
    });
  }

  deleteOrganism(index: number, event: Event): void {
    event.stopPropagation();
    const removed = this.organisms()[index];
    const updated = this.organisms().filter((_, i) => i !== index);
    this.organisms.set(updated);
    this.theModel().Organisms = updated;
    if (this.selectedOrganism() === removed) {
      this.selectedOrganism.set(updated.length > 0 ? updated[0] : null);
    }
    this.dataChanged.emit();
  }

  addAntimicrobial(): void {
    const selected = this.selectedOrganism();
    if (!selected) return;
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.InfAntimicrobials,
        title: 'Add Antimicrobial',
        selectionMode: 'single',
        searchSelectors: ['Code', 'Description'],
      },
      'dictionary-lookup-modal',
      false
    );
    this.modalRef = this.modalService.show(DictLookupComponent, modalOptions);
    const subscription = this.modalService.onHide.subscribe(() => {
      subscription.unsubscribe();
      if (this.modalRef.content.selectedData?.length) {
        const item: DictTerm = this.modalRef.content.selectedData[0];
        const newSusceptibility: MicrobiologyResultsOrganismsSusceptibilities = {
          LabAntimicrobial: item,
          ResultValue: '',
        };
        selected.Susceptibilities = [...(selected.Susceptibilities || []), newSusceptibility];
        this.selectedOrganism.set({ ...selected });
        this.dataChanged.emit();
      }
    });
  }

  deleteAntimicrobial(index: number): void {
    const selected = this.selectedOrganism();
    if (!selected) return;
    selected.Susceptibilities = (selected.Susceptibilities || []).filter((_, i) => i !== index);
    this.selectedOrganism.set({ ...selected });
    this.dataChanged.emit();
  }
}
