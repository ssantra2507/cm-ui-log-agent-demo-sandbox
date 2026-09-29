import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { MicroInfectionEpisode } from 'projects/cm-midas-api';

export interface AttachedEpisodeRow {
  OID: number;
  Date: string;
  Infection: string;
  InfectionType: string;
  Flag: string;
}

@Component({
  selector: 'cm-app-infection-attached-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './infection-attached-dialog.component.html',
  styleUrls: ['./infection-attached-dialog.component.scss'],
  imports: [CommonModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InfectionAttachedDialogComponent implements OnInit {
  /** Input: attached episodes from parent MicrobiologyResults */
  attachedEpisodes: MicroInfectionEpisode[] = [];
  /** Input: imported episodes from parent MicrobiologyResults */
  importedEpisodes: MicroInfectionEpisode[] = [];
  /** Input: patient display info for dialog title */
  patientInfo = '';

  rows = signal<AttachedEpisodeRow[]>([]);
  selectedRow = signal<AttachedEpisodeRow | null>(null);
  selectedEpisodeOID = 0;

  private readonly bsModalRef = inject(BsModalRef);

  ngOnInit(): void {
    const importedOIDs = new Set(this.importedEpisodes?.map(e => e.OID) ?? []);
    const gridRows: AttachedEpisodeRow[] = (this.attachedEpisodes ?? []).map(ep => ({
      OID: ep.OID,
      Date: ep.Date ?? '',
      Infection: ep.Infection?.Name ?? '',
      InfectionType: ep.InfectionType?.Name ?? '',
      Flag: importedOIDs.has(ep.OID) ? 'A/I' : 'A',
    }));
    this.rows.set(gridRows);
    if (gridRows.length > 0) {
      this.selectedRow.set(gridRows[0]);
    }
  }

  onRowSelect(row: AttachedEpisodeRow): void {
    this.selectedRow.set(row);
  }

  onRowDblClick(row: AttachedEpisodeRow): void {
    this.selectedRow.set(row);
    this.ok();
  }

  ok(): void {
    const row = this.selectedRow();
    this.selectedEpisodeOID = row?.OID ?? 0;
    this.bsModalRef.hide();
  }

  cancel(): void {
    this.selectedEpisodeOID = 0;
    this.bsModalRef.hide();
  }
}
