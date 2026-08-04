import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, MicrobiologyResults, MicrobiologyResultsOrganisms, MicrobiologyResultsOrganismsSusceptibilities } from 'projects/cm-midas-api';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

@Component({
  standalone: false,
  selector: 'cm-micro-organisms-tab',
  templateUrl: './organisms-tab.component.html',
  styleUrls: ['./organisms-tab.component.scss'],
})
export class OrganismsTabComponent implements OnChanges {
  @Input() theForm: UntypedFormGroup;
  @Input() theModel: MicrobiologyResults;
  @Input() isInquiry = false;
  @Input() isInterfaced = false;

  @Output() dataChanged = new EventEmitter<void>();

  /** List of organisms from the model */
  organisms: MicrobiologyResultsOrganisms[] = [];

  /** Currently selected organism row */
  selectedOrganism: MicrobiologyResultsOrganisms = null;

  /** Susceptibilities/drugs for the selected organism */
  susceptibilities: MicrobiologyResultsOrganismsSusceptibilities[] = [];

  private modalRef: BsModalRef;

  constructor(private modalService: BsModalService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel && this.theModel) {
      this.organisms = this.theModel.Organisms || [];
      if (this.organisms.length > 0) {
        this.selectOrganism(this.organisms[0]);
      } else {
        this.selectedOrganism = null;
        this.susceptibilities = [];
      }
    }
  }

  selectOrganism(organism: MicrobiologyResultsOrganisms): void {
    this.selectedOrganism = organism;
    this.susceptibilities = organism?.Susceptibilities || [];
  }

  get isEditable(): boolean {
    return !this.isInquiry && !this.isInterfaced;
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
        this.organisms = [...this.organisms, newOrganism];
        this.theModel.Organisms = this.organisms;
        this.selectOrganism(newOrganism);
        this.dataChanged.emit();
      }
    });
  }

  deleteOrganism(index: number, event: Event): void {
    event.stopPropagation();
    const removed = this.organisms[index];
    this.organisms = this.organisms.filter((_, i) => i !== index);
    this.theModel.Organisms = this.organisms;
    if (this.selectedOrganism === removed) {
      this.selectedOrganism = this.organisms.length > 0 ? this.organisms[0] : null;
      this.susceptibilities = this.selectedOrganism?.Susceptibilities || [];
    }
    this.dataChanged.emit();
  }

  addAntimicrobial(): void {
    if (!this.selectedOrganism) return;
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
        this.selectedOrganism.Susceptibilities = [...(this.selectedOrganism.Susceptibilities || []), newSusceptibility];
        this.susceptibilities = this.selectedOrganism.Susceptibilities;
        this.dataChanged.emit();
      }
    });
  }

  deleteAntimicrobial(index: number): void {
    this.selectedOrganism.Susceptibilities = this.selectedOrganism.Susceptibilities.filter((_, i) => i !== index);
    this.susceptibilities = this.selectedOrganism.Susceptibilities;
    this.dataChanged.emit();
  }
}
