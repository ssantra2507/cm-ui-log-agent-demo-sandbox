import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MidasFunctions, SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Dictionaries, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

import { IndicatorRestrictionsModalTestIds } from './indicator-restrictions-modal.testids';

export interface RestrictionItem {
  OID: number;
  Name: string;
  Category: string;
}

/**
 * Indicator Restrictions multi-select modal (prototype pattern).
 *
 * Displays all available restrictions in a searchable grid with checkboxes for multi-selection.
 * Supports filtering by Name or Category with simple search.
 */
@Component({
  selector: 'cm-indicator-restrictions-modal',
  standalone: true,
  templateUrl: './indicator-restrictions-modal.component.html',
  styleUrl: './indicator-restrictions-modal.component.scss',
  imports: [CommonModule, FormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorRestrictionsModalComponent implements OnInit {
  /** Test IDs for e2e testing */
  public readonly testIds = IndicatorRestrictionsModalTestIds;

  /** Passed through `initialState`. */
  indicatorName = '';
  restrictions: SmarTrackRulesIndicatorRestrictions[] = [];
  functionCode: MidasFunctions = MidasFunctions.STDF;
  readOnly = false;

  /** The result: the edited array on OK, `null` on Close. */
  value: SmarTrackRulesIndicatorRestrictions[] | null = null;

  private readonly bsModalRef = inject(BsModalRef);
  private readonly dictionaryService = inject(DictionaryService);

  // All available restrictions from dictionary
  allItems: RestrictionItem[] = [];

  // Filtered items based on search criteria
  public filteredItems: RestrictionItem[] = [];

  // Currently selected restriction OIDs
  public selectedOIDs = new Set<number>();

  // Single search text
  public searchText = '';

  ngOnInit(): void {
    // Pre-select existing restrictions
    (this.restrictions ?? []).forEach((r) => {
      if (r?.IndicatorRestrictions?.OID) {
        this.selectedOIDs.add(r.IndicatorRestrictions.OID);
      }
    });

    // Load all available restrictions from dictionary
    this.loadRestrictions();
  }

  private loadRestrictions(): void {
    this.dictionaryService
      .getDictionary(DictionaryEnum.IndicatorRestriction, { FunctionCode: this.functionCode, MaxToReturn: 10000 }, false)
      .subscribe((result) => {
        const parsedTerms = Dictionaries.parseDictionary(result);
        this.allItems = parsedTerms.map((term: { OID: number; Name?: string; Category?: string }) => ({
          OID: term.OID,
          Name: term.Name ?? '',
          Category: term.Category ?? '',
        }));
        this.applyFilters();
      });
  }

  public applyFilters(): void {
    if (!this.searchText) {
      this.filteredItems = [...this.allItems];
      return;
    }

    const search = this.searchText.toLowerCase();
    this.filteredItems = this.allItems.filter(
      (item) =>
        item.Name.toLowerCase().includes(search) || item.Category.toLowerCase().includes(search),
    );
  }

  public isSelected(oid: number): boolean {
    return this.selectedOIDs.has(oid);
  }

  public toggleItem(item: RestrictionItem): void {
    if (this.readOnly) return;

    if (this.selectedOIDs.has(item.OID)) {
      this.selectedOIDs.delete(item.OID);
    } else {
      this.selectedOIDs.add(item.OID);
    }
  }

  public ok(): void {
    this.value = Array.from(this.selectedOIDs)
      .map((oid) => this.allItems.find((item) => item.OID === oid))
      .filter((item): item is RestrictionItem => !!item)
      .map((item) => ({
        IndicatorRestrictions: { OID: item.OID, Name: item.Name },
      }));
    this.bsModalRef.hide();
  }

  public close(): void {
    this.value = null;
    this.bsModalRef.hide();
  }
}
