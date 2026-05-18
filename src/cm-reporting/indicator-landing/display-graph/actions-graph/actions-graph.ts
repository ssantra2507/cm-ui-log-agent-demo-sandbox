import {
  Component,
  Input,
  Output,
  EventEmitter,
  CUSTOM_ELEMENTS_SCHEMA,
  signal,
  OnChanges,
  SimpleChanges,
  inject,
  ElementRef,
  viewChild,
  DestroyRef,
  afterNextRender,
} from '@angular/core';
import {
  SmarTrackCompileGINDIndicator,
  DictTerm,
  DashboardService as DashboardServiceAPI,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormControl } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IndicatorGraphResponse } from 'src/cm-model/indicator';
import { lastValueFrom } from 'rxjs';

@Component({
  selector: 'cm-app-actions-graph',
  imports: [CmCoreModule],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './actions-graph.html',
  styleUrl: './actions-graph.scss',
})
export class ActionsGraphComponent implements OnChanges {
  // Get next book number from session storage (persists across component lifecycle)
  private static getNextBookNumber(): number {
    const storageKey = 'actionsGraphBookCounter';
    let counter = parseInt(sessionStorage.getItem(storageKey) || '1', 10);
    sessionStorage.setItem(storageKey, (counter + 1).toString());
    return counter;
  }

  @Input() rawIndicatorData: SmarTrackCompileGINDIndicator[] = [];
  @Input() indicators: DictTerm[] = [];
  @Input() facilities: DictTerm[] = [];
  @Input() shouldAggregate: boolean = false;
  @Input() graphHeaderTitle: string = '';
  @Input() graphSecondaryTitle: string = '';
  @Input() graphTertiaryTitle: string = '';
  @Input() graphPayload;
  @Output() copyAsImage = new EventEmitter<void>();
  @Input() isCrosstabGraph: boolean = false;
  @Input() isProviderGraph: boolean = false;
  @Input() hasComparisonYears: boolean = false;
  @Input() exportNote: string = '';
  @Output() openProvidersGraphEvent = new EventEmitter<void>();
  @Output() openCrosstabsGraphEvent = new EventEmitter<void>();
  @Output() noteAdded = new EventEmitter<string>();

  showNotesTooltip = signal(false);
  hasNote = signal(false);
  exportNoteControl!: FormControl;
  isNoteInvalid = signal(false);

  private notesWrapper = viewChild<ElementRef>('notesWrapper');
  private toastService = inject(ToastNotificationService);
  private uiControlComponent = inject(UIControlComponentService);
  private customValidators = inject(CMValidators);
  private destroyRef = inject(DestroyRef);
  private dashboardServiceApi = inject(DashboardServiceAPI);

  constructor() {
    this.exportNoteControl = new FormControl('', [this.customValidators.noInvalidCacheCharacters()]);
    this.uiControlComponent.UIControlValueChanges.pipe(takeUntilDestroyed()).subscribe((data) =>
      data[1] === 'VALID' ? this.isNoteInvalid.set(false) : this.isNoteInvalid.set(true)
    );
    afterNextRender(() => {
      const handler = (event: MouseEvent) => {
        const wrapper = this.notesWrapper()?.nativeElement;
        if (this.showNotesTooltip() && wrapper && !wrapper.contains(event.target)) {
          this.showNotesTooltip.set(false);
        }
      };
      document.addEventListener('click', handler);
      this.destroyRef.onDestroy(() => document.removeEventListener('click', handler));
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.exportNote && this.exportNote) {
      this.exportNoteControl.setValue(this.exportNote);
      this.hasNote.set(true);
    }
  }

  openProvidersGraph(): void {
    this.openProvidersGraphEvent.emit();
  }

  openCrosstabsGraph(): void {
    this.openCrosstabsGraphEvent.emit();
  }

  private indicatorDescriptionCache = new Map<number, string>();

  // Helper method to get indicator description from indicators lookup dictionary
  // Takes OID from SmarTrackCompileGINDIndicator response and looks up the Name (description) in indicators array
  private getIndicatorDescriptionFromResponse(indicatorData: SmarTrackCompileGINDIndicator): string {
    const oid = indicatorData?.Indicator?.OID;
    if (!oid) return '';

    const cached = this.indicatorDescriptionCache.get(oid);
    if (cached) {
      return cached;
    }

    const indicator = this.indicators?.find((ind) => ind.OID === oid);
    return indicator?.Name || '';
  }

  private async fetchIndicatorDescriptions(): Promise<void> {
    const uniqueOIDs = new Set<number>();
    this.rawIndicatorData.forEach((item) => {
      if (item.Indicator?.OID) {
        uniqueOIDs.add(item.Indicator.OID);
      }
    });

    const fetchPromises = Array.from(uniqueOIDs).map(async (oid) => {
      if (this.indicatorDescriptionCache.has(oid)) return;
      try {
        const response = (await lastValueFrom(
          this.dashboardServiceApi.getIndicatorGraph(oid, 'body', true)
        )) as unknown as IndicatorGraphResponse;
        if (response?.Name) {
          this.indicatorDescriptionCache.set(oid, response.Name);
        }
      } catch {
        // Keep using fallback from getIndicatorDescriptionFromResponse
      }
    });

    await Promise.all(fetchPromises);
  }

  addNote(): void {
    const note = this.exportNoteControl.value?.trim() || '';
    this.noteAdded.emit(note);
    this.hasNote.set(!!note);
    this.showNotesTooltip.set(false);
  }

  async exportToCSV(): Promise<void> {
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) return;
    await this.fetchIndicatorDescriptions();
    const csvData = [];
    const boldRows: number[] = []; // Track row indices that should be bold

    // CROSSTAB/PROVIDER GRAPH FORMAT
    if (this.isCrosstabGraph || this.isProviderGraph) {
      // Row 1: Indicator description (from getIndicatorGraph API)
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorOID = firstIndicator?.Indicator?.OID;
      console.log(this.rawIndicatorData);

      let indicatorDescription = 'Graph Data';
      if (indicatorOID) {
        try {
          const response = (await lastValueFrom(
            this.dashboardServiceApi.getIndicatorGraph(indicatorOID, 'body', true)
          )) as unknown as IndicatorGraphResponse;
          indicatorDescription = response?.Name || 'Graph Data';
        } catch (error) {
          console.error('Error fetching indicator details:', error);
          // Fallback to lookup method
          indicatorDescription = this.getIndicatorDescriptionFromResponse(firstIndicator) || 'Graph Data';
        }
      }

      csvData.push({ col0: `Indicator: ${indicatorDescription}` });

      // Row 2: Facility name (from graphSecondaryTitle)
      if (this.graphSecondaryTitle) {
        csvData.push({ col0: `Facility: ${this.graphSecondaryTitle}` });
      }

      // Row 3: Crosstab/Provider info (from graphTertiaryTitle)
      if (this.graphTertiaryTitle) {
        const label = this.isCrosstabGraph ? 'Crosstab:' : 'Provider Reference:';
        // Trim everything after " - " (e.g., "RISK-EVENT TYPES - Ancillary..." -> "RISK-EVENT TYPES")
        const trimmedTitle = this.graphTertiaryTitle.split(' - ')[0];
        csvData.push({ col0: `${label} ${trimmedTitle}` });
      }

      // Empty row
      csvData.push({ col0: '' });

      // For Provider graphs, show provider names in rows with their data
      if (this.isProviderGraph) {
        // Get all labels from first item
        const firstItem = this.rawIndicatorData[0];
        const labels = firstItem?.Labels?.map((l) => l.Label) || [];

        // Header row: Provider | Jan 2020 | Feb 2020 | ...
        const headerRow = { col0: 'Provider' };
        labels.forEach((label, idx) => {
          headerRow[`col${idx + 1}`] = `'${label}`;
        });
        csvData.push(headerRow);
        boldRows.push(csvData.length - 1); // Mark header row as bold

        // Data rows: Provider Name | value1 | value2 | ...
        this.rawIndicatorData.forEach((indicatorData) => {
          let providerName = indicatorData.Facility?.Name || '';
          // Remove suffix like (1), (2), etc. from provider name
          providerName = providerName.replace(/\s*\(\d+\)$/, '');
          const dataRow = { col0: providerName };

          indicatorData.Values.forEach((val, idx) => {
            const value = val.Value || '0';
            dataRow[`col${idx + 1}`] = value === '' ? '0' : value;
          });

          csvData.push(dataRow);
        });
      } else {
        // Crosstab graphs - table format with crosstab values in rows
        // Get all labels from first item
        const firstItem = this.rawIndicatorData[0];
        const labels = firstItem?.Labels?.map((l) => l.Label) || [];

        // Get crosstab name from graphTertiaryTitle (already trimmed)
        const crosstabName = this.graphTertiaryTitle ? this.graphTertiaryTitle.split(' - ')[0] : 'Crosstab';

        // Header row: RISK-EVENT TYPES | Jan 2020 | Feb 2020 | ...
        const headerRow = { col0: crosstabName };
        labels.forEach((label, idx) => {
          headerRow[`col${idx + 1}`] = `'${label}`;
        });
        csvData.push(headerRow);
        boldRows.push(csvData.length - 1); // Mark header row as bold

        // Data rows: Crosstab Value Name | value1 | value2 | ...
        this.rawIndicatorData.forEach((indicatorData) => {
          let crosstabValue = indicatorData.Facility?.Name || '';
          // Remove suffix like (1), (2), etc. from crosstab value
          crosstabValue = crosstabValue.replace(/\s*\(\d+\)$/, '');
          const dataRow = { col0: crosstabValue };

          indicatorData.Values.forEach((val, idx) => {
            const value = val.Value || '0';
            dataRow[`col${idx + 1}`] = value === '' ? '0' : value;
          });

          csvData.push(dataRow);
        });
      }

      // Add notes if present
      if (this.exportNote) {
        csvData.push({});
        const noteHeaderRowIndex = csvData.length;
        csvData.push({ col0: 'Notes:' });
        boldRows.push(noteHeaderRowIndex);

        this.wordWrap(this.exportNote, 75).forEach((line: string) => {
          csvData.push({ col0: line });
        });
      }

      // Use Utilities.exportToExcelFile for Excel export with bold headers
      const fileName = `Book${ActionsGraphComponent.getNextBookNumber()}.xlsx`;
      Utilities.exportToExcelFile(csvData, fileName, boldRows);

      this.toastService.genericToast('Download complete', `${fileName} was downloaded successfully.`, 'success');
      return;
    }

    // STANDARD GRAPH FORMAT (existing logic)
    // Detect format based on data structure:
    // - If data has Facility property: Multiple individual facilities selected → use Indicator+Facility columns
    // - If data has NO Facility property: All facilities aggregated → use Facility header + Indicator column only
    // - If single indicator with single facility OR single indicator with all facilities: Use simplified format with "Indicator: X" header
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const hasBothAllAndIndividual = this.shouldAggregate && this.facilities?.length > 0;
    const useSimplifiedFormat =
      this.indicators?.length === 1 &&
      !hasMultipleFacilities &&
      !hasBothAllAndIndividual &&
      (this.facilities?.length === 1 || this.shouldAggregate);

    if (useSimplifiedFormat) {
      // SIMPLIFIED FORMAT - Single indicator with single/all facilities
      // Get indicator description directly from SmarTrackCompileGINDSummaryGet response
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorDescriptionFromResponse(firstIndicator) || 'Graph Data';

      // Header row: Indicator name (NOT bold)
      csvData.push({ col0: `Indicator: ${indicatorName}` });

      // Facility row (NOT bold)
      let facilityLabel = this.shouldAggregate ? 'All Facilities' : this.facilities?.[0]?.Name || 'All Facilities';
      if (this.shouldAggregate && this.facilities?.length > 0) {
        facilityLabel = `All Facilities, ${this.facilities.map((f) => f.Name).join(', ')}`;
      }
      csvData.push({ col0: `Facility: ${facilityLabel}` });

      // Empty row
      csvData.push({ col0: '' });

      // Group data by year (each year gets a label row and value row)
      this.rawIndicatorData.forEach((indicatorData) => {
        // Label row - create columns for each label
        const labelRow = {};
        const valueRow = {};

        let colIndex = 0;
        indicatorData.Labels.forEach((label, index) => {
          // Add label - prepend with single quote to force Excel to treat as text
          labelRow[`col${colIndex}`] = `'${label.Label}`;

          // Add corresponding value
          const value = indicatorData.Values[index]?.Value || '0';
          valueRow[`col${colIndex}`] = value === '' ? '0' : value;

          colIndex++;
        });

        csvData.push(labelRow);
        boldRows.push(csvData.length - 1); // Mark label row as bold
        csvData.push(valueRow);
      });
    } else if (
      !hasBothAllAndIndividual &&
      ((this.indicators?.length === 1 && this.facilities?.length > 1) ||
        (this.facilities?.length === 1 && this.indicators?.length > 1))
    ) {
      // SINGLE INDICATOR WITH MULTIPLE FACILITIES OR SINGLE FACILITY WITH MULTIPLE INDICATORS FORMAT
      const isSingleIndicator = this.indicators?.length === 1;

      if (isSingleIndicator) {
        // Single indicator, multiple facilities (NOT bold)
        const firstIndicator = this.rawIndicatorData[0];
        const indicatorName = this.getIndicatorDescriptionFromResponse(firstIndicator) || 'Graph Data';
        csvData.push({ col0: `Indicator: ${indicatorName}` });
      } else {
        // Single facility, multiple indicators (NOT bold)
        const facilityName = this.facilities?.[0]?.Name || 'Facility';
        csvData.push({ col0: `Facility: ${facilityName}` });
      }

      csvData.push({ col0: '' }); // Empty row

      // Group data by year
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();
      this.rawIndicatorData.forEach((item) => {
        const firstLabel = item.Labels[0]?.Label || '';
        const yearMatch = firstLabel.match(/\d{4}/);
        const year = yearMatch ? yearMatch[0] : 'Unknown';

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      const sortedYears = Array.from(dataByYear.keys()).sort();

      // For each year, create header row and data rows
      sortedYears.forEach((year) => {
        const yearData = dataByYear.get(year);
        const labels = yearData[0].Labels.map((l) => l.Label);

        // Header row: Facility/Indicator | Jan 2023 | Feb 2023 | ...
        const headerRow = { col0: isSingleIndicator ? 'Facility' : 'Indicator' };
        labels.forEach((label, idx) => {
          headerRow[`col${idx + 1}`] = `'${label}`;
        });
        csvData.push(headerRow);
        boldRows.push(csvData.length - 1); // Mark header row as bold

        // Sort and create data rows
        const sortedData = yearData.map((item) => ({
          name: isSingleIndicator ? item.Facility?.Name || '' : this.getIndicatorDescriptionFromResponse(item) || '',
          item,
        }));

        sortedData.forEach(({ name, item }) => {
          const dataRow = { col0: name };
          item.Values.forEach((val, idx) => {
            const value = val.Value || '0';
            dataRow[`col${idx + 1}`] = value === '' ? '0' : value;
          });
          csvData.push(dataRow);
        });
      });
    } else {
      // TABLE FORMAT MODE
      // Group data by year (extract year from indicator name or labels)
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();

      this.rawIndicatorData.forEach((item) => {
        // Extract year from first label (e.g., "Jan 2023" -> "2023")
        const firstLabel = item.Labels[0]?.Label || '';
        const yearMatch = firstLabel.match(/\d{4}/);
        const year = yearMatch ? yearMatch[0] : 'Unknown';

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      // Sort years
      const sortedYears = Array.from(dataByYear.keys()).sort();

      // Check if we have multiple facilities (data has Facility property)
      if (hasMultipleFacilities) {
        // MULTIPLE INDIVIDUAL FACILITIES - Table format with Indicator and Facility columns
        sortedYears.forEach((year) => {
          const yearData = dataByYear.get(year);
          const labels = yearData[0].Labels.map((l) => l.Label);

          // Create header row with Indicator and Facility columns
          const headerRow = {
            col0: 'Indicator',
            col1: 'Facility',
          };
          labels.forEach((label, idx) => {
            // Prepend with single quote to force Excel to treat as text
            headerRow[`col${idx + 2}`] = `'${label}`;
          });
          csvData.push(headerRow);
          boldRows.push(csvData.length - 1); // Mark header row as bold

          // Group by indicator name (without year suffix) and facility
          const groupedData = new Map<string, Map<string, SmarTrackCompileGINDIndicator>>();

          yearData.forEach((item) => {
            const indicatorName = this.getIndicatorDescriptionFromResponse(item) || '';
            const facilityName = item.Facility?.Name || '';

            if (!groupedData.has(indicatorName)) {
              groupedData.set(indicatorName, new Map());
            }
            groupedData.get(indicatorName).set(facilityName, item);
          });

          // Create rows in original order
          const indicatorKeys = Array.from(groupedData.keys());
          indicatorKeys.forEach((indicatorName) => {
            const facilitiesMap = groupedData.get(indicatorName);
            const facilityKeys = Array.from(facilitiesMap.keys());

            facilityKeys.forEach((facilityName) => {
              const item = facilitiesMap.get(facilityName);
              const dataRow = {
                col0: indicatorName,
                col1: facilityName,
              };

              item.Values.forEach((val, idx) => {
                const value = val.Value || '0';
                dataRow[`col${idx + 2}`] = value === '' ? '0' : value;
              });

              csvData.push(dataRow);
            });
          });
        });
      } else if (this.shouldAggregate && this.facilities?.length > 0) {
        // ALL FACILITIES + INDIVIDUAL FACILITIES SELECTED - Table format with Indicator and Facility columns
        const allFacilityNames = ['All Facilities', ...this.facilities.map((f) => f.Name)];
        const facilityCount = allFacilityNames.length;

        sortedYears.forEach((year) => {
          const yearData = dataByYear.get(year);
          const labels = yearData[0].Labels.map((l) => l.Label);

          const headerRow = {
            col0: 'Indicator',
            col1: 'Facility',
          };
          labels.forEach((label, idx) => {
            headerRow[`col${idx + 2}`] = `'${label}`;
          });
          csvData.push(headerRow);
          boldRows.push(csvData.length - 1);

          // Group items by indicator name — each indicator has N items (one per facility)
          const groupedByIndicator = new Map<string, typeof yearData>();
          yearData.forEach((item) => {
            const name = this.getIndicatorDescriptionFromResponse(item) || '';
            if (!groupedByIndicator.has(name)) {
              groupedByIndicator.set(name, []);
            }
            groupedByIndicator.get(name).push(item);
          });

          const indicatorNames = Array.from(groupedByIndicator.keys());
          indicatorNames.forEach((indicatorName) => {
            const items = groupedByIndicator.get(indicatorName);
            items.forEach((item, idx) => {
              const facilityName = idx < facilityCount ? allFacilityNames[idx] : `Facility ${idx + 1}`;
              const dataRow = {
                col0: indicatorName,
                col1: facilityName,
              };

              item.Values.forEach((val, valIdx) => {
                const value = val.Value || '0';
                dataRow[`col${valIdx + 2}`] = value === '' ? '0' : value;
              });

              csvData.push(dataRow);
            });
          });
        });
      } else {
        // ALL FACILITIES ONLY (no individual facilities) - Table format with Indicator column only
        csvData.push({ col0: 'Facility: All Facilities' });
        csvData.push({ col0: '' });

        sortedYears.forEach((year) => {
          const yearData = dataByYear.get(year);
          const labels = yearData[0].Labels.map((l) => l.Label);

          const headerRow = { col0: 'Indicator' };
          labels.forEach((label, idx) => {
            headerRow[`col${idx + 1}`] = `'${label}`;
          });
          csvData.push(headerRow);
          boldRows.push(csvData.length - 1);

          const indicatorItems = yearData.map((item) => ({
            name: this.getIndicatorDescriptionFromResponse(item) || '',
            item,
          }));

          indicatorItems.forEach(({ name, item }) => {
            const dataRow = { col0: name };

            item.Values.forEach((val, idx) => {
              const value = val.Value || '0';
              dataRow[`col${idx + 1}`] = value === '' ? '0' : value;
            });

            csvData.push(dataRow);
          });
        });
      }
    }

    // Use Utilities.exportToExcelFile for Excel export with bold headers
    const filename = `Book${ActionsGraphComponent.getNextBookNumber()}.xlsx`;

    if (this.exportNote) {
      csvData.push({});
      const noteHeaderRowIndex = csvData.length;
      csvData.push({ col0: 'Notes:' });
      boldRows.push(noteHeaderRowIndex);

      this.wordWrap(this.exportNote, 75).forEach((line: string) => {
        csvData.push({ col0: line });
      });
    }

    Utilities.exportToExcelFile(csvData, filename, boldRows);

    this.toastService.genericToast('Download complete', `${filename} was downloaded successfully.`, 'success');
  }

  private wordWrap(text: string, maxChars: number): string[] {
    const lines: string[] = [];
    const paragraphs = text.split(/\r?\n/);

    for (const paragraph of paragraphs) {
      const trimmedParagraph = paragraph.trim();

      // Handle empty paragraph (including whitespace-only text)
      if (trimmedParagraph === '') {
        lines.push('');
        continue;
      }

      const words = trimmedParagraph.split(/\s+/); // Split on any whitespace and collapse multiple spaces
      let currentLine = '';

      for (const word of words) {
        if (currentLine && currentLine.length + 1 + word.length > maxChars) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = currentLine ? `${currentLine} ${word}` : word;
        }
      }

      if (currentLine) {
        lines.push(currentLine);
      }
    }

    return lines;
  }

  private padString(str: string, width: number, alignRight = false): string {
    const strValue = String(str || '');
    if (alignRight) {
      return strValue.padStart(width, ' ');
    }
    return strValue.padEnd(width, ' ');
  }

  private centerString(str: string, width: number): string {
    const strValue = String(str || '');
    const totalPadding = width - strValue.length;
    if (totalPadding <= 0) return strValue;
    const leftPad = Math.floor(totalPadding / 2);
    const rightPad = totalPadding - leftPad;
    return ' '.repeat(leftPad) + strValue + ' '.repeat(rightPad);
  }

  async exportToTextDelimited(): Promise<void> {
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) return;
    await this.fetchIndicatorDescriptions();

    let textContent = '';

    // CROSSTAB/PROVIDER GRAPH FORMAT
    if (this.isCrosstabGraph || this.isProviderGraph) {
      // Line 1: Indicator description (from getIndicatorGraph API)
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorOID = firstIndicator?.Indicator?.OID;

      let indicatorDescription = 'Graph Data';
      if (indicatorOID) {
        try {
          const response = (await lastValueFrom(
            this.dashboardServiceApi.getIndicatorGraph(indicatorOID, 'body', true)
          )) as unknown as IndicatorGraphResponse;
          indicatorDescription = response?.Name || 'Graph Data';
        } catch (error) {
          console.error('Error fetching indicator details:', error);
          // Fallback to lookup method
          indicatorDescription = this.getIndicatorDescriptionFromResponse(firstIndicator) || 'Graph Data';
        }
      }

      textContent += this.centerString(`Indicator: ${indicatorDescription}`, 120) + '\n';

      // Line 2: Facility name
      if (this.graphSecondaryTitle) {
        textContent += this.centerString(`Facility: ${this.graphSecondaryTitle}`, 120) + '\n';
      }

      // Line 3: Crosstab/Provider info
      if (this.graphTertiaryTitle) {
        const label = this.isCrosstabGraph ? 'Crosstab:' : 'Provider Reference:';
        // Trim everything after " - " (e.g., "RISK-EVENT TYPES - Ancillary..." -> "RISK-EVENT TYPES")
        const trimmedTitle = this.graphTertiaryTitle.split(' - ')[0];
        textContent += this.centerString(`${label} ${trimmedTitle}`, 120) + '\n\n\n';
      }

      // For Provider graphs, show provider names with their data in table format
      if (this.isProviderGraph) {
        // Get all labels from first item
        const firstItem = this.rawIndicatorData[0];
        const allLabels: string[] = [];
        if (firstItem && firstItem.Labels) {
          firstItem.Labels.forEach((l) => allLabels.push(l.Label));
        }

        // Set fixed provider column width to ensure consistent alignment (max 40 characters)
        const maxProviderWidth = 40;
        const maxLineWidth = 160;
        const availableWidth = maxLineWidth - maxProviderWidth;

        // Split labels into chunks
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        allLabels.forEach((label, index) => {
          const labelWidth = Math.max(9, label.length + 1);

          if (currentWidth + labelWidth > availableWidth && currentChunk.length > 0) {
            labelChunks.push({ labels: currentChunk, startIndex });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        if (currentChunk.length > 0) {
          labelChunks.push({ labels: currentChunk, startIndex });
        }

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row: Provider | Jan 2020 | Feb 2020 | ...
          let headerRow = this.padString('Provider', maxProviderWidth);
          chunk.labels.forEach((label) => {
            const labelWidth = Math.max(9, label.length + 1);
            headerRow += this.centerString(label, labelWidth);
          });
          textContent += headerRow + '\n';

          // Data rows: Provider Name | value1 | value2 | ...
          this.rawIndicatorData.forEach((item) => {
            let providerName = item.Facility?.Name || '';
            // Remove suffix like (1), (2), etc. from provider name
            providerName = providerName.replace(/\s*\(\d+\)$/, '');
            // Truncate long names to fit column width (max 38 chars to leave room for padding)
            if (providerName.length > 38) {
              providerName = providerName.substring(0, 35) + '...';
            }
            let dataRow = this.padString(providerName, maxProviderWidth);

            for (let i = 0; i < chunk.labels.length; i++) {
              const valueIndex = chunk.startIndex + i;
              const value = item.Values[valueIndex]?.Value || '0';
              const labelWidth = Math.max(9, chunk.labels[i].length + 1);
              dataRow += this.centerString(value, labelWidth);
            }
            textContent += dataRow + '\n';
          });
        });
      } else {
        // Crosstab graphs - table format with crosstab values in rows
        // Get all labels from first item
        const firstItem = this.rawIndicatorData[0];
        const allLabels: string[] = [];
        if (firstItem && firstItem.Labels) {
          firstItem.Labels.forEach((l) => allLabels.push(l.Label));
        }

        // Get crosstab name from graphTertiaryTitle (already trimmed)
        const crosstabName = this.graphTertiaryTitle ? this.graphTertiaryTitle.split(' - ')[0] : 'Crosstab';

        // Set fixed crosstab column width to ensure consistent alignment (max 40 characters)
        const maxCrosstabWidth = 40;
        const maxLineWidth = 160;
        const availableWidth = maxLineWidth - maxCrosstabWidth;

        // Split labels into chunks
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        allLabels.forEach((label, index) => {
          const labelWidth = Math.max(9, label.length + 1);

          if (currentWidth + labelWidth > availableWidth && currentChunk.length > 0) {
            labelChunks.push({ labels: currentChunk, startIndex });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        if (currentChunk.length > 0) {
          labelChunks.push({ labels: currentChunk, startIndex });
        }

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row: RISK-EVENT TYPES | Jan 2020 | Feb 2020 | ...
          let headerRow = this.padString(crosstabName, maxCrosstabWidth);
          chunk.labels.forEach((label) => {
            const labelWidth = Math.max(9, label.length + 1);
            headerRow += this.centerString(label, labelWidth);
          });
          textContent += headerRow + '\n';

          // Data rows: Crosstab Value Name | value1 | value2 | ...
          this.rawIndicatorData.forEach((item) => {
            let crosstabValue = item.Facility?.Name || '';
            // Remove suffix like (1), (2), etc. from crosstab value
            crosstabValue = crosstabValue.replace(/\s*\(\d+\)$/, '');
            // Truncate long names to fit column width (max 38 chars to leave room for padding)
            if (crosstabValue.length > 38) {
              crosstabValue = crosstabValue.substring(0, 35) + '...';
            }
            let dataRow = this.padString(crosstabValue, maxCrosstabWidth);

            for (let i = 0; i < chunk.labels.length; i++) {
              const valueIndex = chunk.startIndex + i;
              const value = item.Values[valueIndex]?.Value || '0';
              const labelWidth = Math.max(9, chunk.labels[i].length + 1);
              dataRow += this.centerString(value, labelWidth);
            }
            textContent += dataRow + '\n';
          });
        });
      }

      // Add notes if present
      if (this.exportNote) {
        textContent += `\nNote:\n`;
        this.wordWrap(this.exportNote, 75).forEach((line: string) => {
          textContent += line + '\n';
        });
      }

      // Create and download the text file using Utilities
      // eslint-disable-next-line @typescript-eslint/no-shadow
      const filename = `Book${ActionsGraphComponent.getNextBookNumber()}.txt`;
      // eslint-disable-next-line @typescript-eslint/no-shadow
      const result = await Utilities.exportTextDelimitedFile(textContent, filename);

      // Only show success message if file was actually saved (not cancelled)
      if (result.success && result.filename) {
        this.toastService.genericToast(
          'Download complete',
          `${result.filename} was downloaded successfully.`,
          'success'
        );
      }
      return;
    }

    // STANDARD GRAPH FORMAT (existing logic)
    // Detect format based on data structure
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const isSingleIndicator = this.indicators?.length === 1;
    const isSingleFacility = this.facilities?.length === 1 && !this.shouldAggregate;
    const isAllFacilities = this.shouldAggregate || this.facilities?.length === 0;

    const hasBothAllAndIndividualFacilities = this.shouldAggregate && this.facilities?.length > 0;

    // CASE 1: Single indicator + All facilities (only when no individual facilities also selected)
    if (isSingleIndicator && isAllFacilities && !hasBothAllAndIndividualFacilities) {
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorDescriptionFromResponse(firstIndicator) || 'Graph Data';

      // Center the title and subtitle
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += this.centerString(`${indicatorName} - All Facilities`, 120) + '\n\n\n';

      // Process each year's data separately with proper column width and splitting
      this.rawIndicatorData.forEach((indicatorData) => {
        // Get all labels
        const allLabels: string[] = [];
        indicatorData.Labels.forEach((l) => allLabels.push(l.Label));

        // Split labels into chunks based on actual cumulative width
        const maxLineWidth = 160;
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        allLabels.forEach((label, index) => {
          const labelWidth = Math.max(10, label.length + 1);

          if (currentWidth + labelWidth > maxLineWidth && currentChunk.length > 0) {
            // Save current chunk and start new one
            labelChunks.push({
              labels: currentChunk,
              startIndex,
            });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        // Add the last chunk
        if (currentChunk.length > 0) {
          labelChunks.push({
            labels: currentChunk,
            startIndex,
          });
        }

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row with center-aligned labels
          let headerRow = '';
          chunk.labels.forEach((label) => {
            const columnWidth = Math.max(10, label.length + 1);
            headerRow += this.centerString(label, columnWidth);
          });
          textContent += headerRow + '\n';

          // Value row with center-aligned values
          let valueRow = '';
          for (let i = 0; i < chunk.labels.length; i++) {
            const valueIndex = chunk.startIndex + i;
            const value = indicatorData.Values[valueIndex]?.Value || '0';
            const columnWidth = Math.max(10, chunk.labels[i].length + 1);
            valueRow += this.centerString(value, columnWidth);
          }
          textContent += valueRow + '\n';
        });
      });
    }
    // CASE 2: Multiple indicators + All facilities only (no individual facilities)
    else if (!isSingleIndicator && isAllFacilities && !hasBothAllAndIndividualFacilities) {
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += `Facility: All Facilities\n\n`;

      // Group data by year
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();
      this.rawIndicatorData.forEach((item) => {
        const firstLabel = item.Labels[0]?.Label || '';
        const yearMatch = firstLabel.match(/\d{4}/);
        const year = yearMatch ? yearMatch[0] : 'Unknown';

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      const sortedYears = Array.from(dataByYear.keys()).sort();

      sortedYears.forEach((year, yearIndex) => {
        const yearData = dataByYear.get(year);
        const labels = yearData[0].Labels.map((l) => l.Label);

        // Calculate column widths
        const maxIndicatorNameLength = Math.max(
          ...yearData.map((item) => (this.getIndicatorDescriptionFromResponse(item) || '').length)
        );
        const maxIndicatorWidth = Math.max(50, Math.min(70, maxIndicatorNameLength + 2));
        const maxLineWidth = 160;
        const availableWidth = maxLineWidth - maxIndicatorWidth;

        // Split labels into chunks
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        labels.forEach((label, index) => {
          const labelWidth = Math.max(9, label.length + 1);

          if (currentWidth + labelWidth > availableWidth && currentChunk.length > 0) {
            labelChunks.push({ labels: currentChunk, startIndex });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        if (currentChunk.length > 0) {
          labelChunks.push({ labels: currentChunk, startIndex });
        }

        if (yearIndex > 0) textContent += '\n';

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row
          let headerRow = this.padString('Indicator', maxIndicatorWidth);
          chunk.labels.forEach((label) => {
            const labelWidth = Math.max(9, label.length + 1);
            headerRow += this.centerString(label, labelWidth);
          });
          textContent += headerRow + '\n';

          // Data rows
          yearData.forEach((item) => {
            const indicatorName = this.getIndicatorDescriptionFromResponse(item) || '';
            let dataRow = this.padString(indicatorName, maxIndicatorWidth);

            for (let i = 0; i < chunk.labels.length; i++) {
              const valueIndex = chunk.startIndex + i;
              const value = item.Values[valueIndex]?.Value || '0';
              const labelWidth = Math.max(9, chunk.labels[i].length + 1);
              dataRow += this.centerString(value, labelWidth);
            }
            textContent += dataRow + '\n';
          });
        });
      });
    }
    // CASE 3: Single facility + Multiple indicators (Screenshot 3 format)
    else if (isSingleFacility && !isSingleIndicator) {
      const facilityName = this.facilities?.[0]?.Name || 'Facility';

      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += `Facility: ${facilityName}\n\n`;

      // Group data by fiscal year suffix from indicator name
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();

      this.rawIndicatorData.forEach((item) => {
        const indicatorName = item.Indicator?.Name || '';
        // Extract fiscal year suffix like "--2018-2019" or just year from first label
        const fiscalYearMatch = indicatorName.match(/--(\d{4}(?:-\d{4})?)/);
        const year = fiscalYearMatch ? fiscalYearMatch[1] : item.Labels[0]?.Label?.match(/\d{4}/)?.[0] || 'Unknown';

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      const sortedYears = Array.from(dataByYear.keys()).sort();

      sortedYears.forEach((year, yearIndex) => {
        const yearData = dataByYear.get(year);

        // Get all labels from the first item
        const allLabels = [];
        if (yearData.length > 0 && yearData[0].Labels) {
          yearData[0].Labels.forEach((l) => allLabels.push(l.Label));
        }

        // Add year section header
        if (yearIndex > 0) textContent += '\n';

        const sortedData = yearData.map((item) => ({
          name: this.getIndicatorDescriptionFromResponse(item) || '',
          item,
        }));

        // Calculate column widths dynamically for each label
        // Calculate maxIndicatorWidth based on longest indicator name in data (min 50, max 70)
        const maxIndicatorNameLength = Math.max(
          ...yearData.map((item) => (this.getIndicatorDescriptionFromResponse(item) || '').length)
        );
        const maxIndicatorWidth = Math.max(50, Math.min(70, maxIndicatorNameLength + 2));
        const maxLineWidth = 160;
        const availableWidth = maxLineWidth - maxIndicatorWidth;

        // Split labels into chunks based on actual cumulative width
        const labelChunks = [];
        let currentChunk = [];
        let currentWidth = 0;
        let startIndex = 0;

        allLabels.forEach((label, index) => {
          const labelWidth = Math.max(9, label.length + 1);

          if (currentWidth + labelWidth > availableWidth && currentChunk.length > 0) {
            // Save current chunk and start new one
            labelChunks.push({
              labels: currentChunk,
              startIndex,
            });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        // Add the last chunk
        if (currentChunk.length > 0) {
          labelChunks.push({
            labels: currentChunk,
            startIndex,
          });
        }

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row
          let headerRow = this.padString('Indicator', maxIndicatorWidth);
          chunk.labels.forEach((label) => {
            const labelWidth = Math.max(9, label.length + 1);
            headerRow += this.centerString(label, labelWidth);
          });
          textContent += headerRow + '\n';

          // Data rows
          sortedData.forEach(({ name, item }) => {
            let dataRow = this.padString(name, maxIndicatorWidth);

            // Output values for this chunk
            for (let i = 0; i < chunk.labels.length; i++) {
              const valueIndex = chunk.startIndex + i;
              const value = item.Values[valueIndex]?.Value || '0';
              const labelWidth = Math.max(9, chunk.labels[i].length + 1);
              dataRow += this.centerString(value, labelWidth);
            }
            textContent += dataRow + '\n';
          });
        });
      });
    }
    // CASE 4: Multiple facilities + Multiple indicators (Screenshot 4 format)
    else if (hasMultipleFacilities && !isSingleIndicator && !isSingleFacility) {
      textContent += this.centerString('Graph Data', 120) + '\n\n';

      // Group data by year
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();
      this.rawIndicatorData.forEach((item) => {
        const firstLabel = item.Labels[0]?.Label || '';
        const yearMatch = firstLabel.match(/\d{4}/);
        const year = yearMatch ? yearMatch[0] : 'Unknown';

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      const sortedYears = Array.from(dataByYear.keys()).sort();

      sortedYears.forEach((year, yearIndex) => {
        const yearData = dataByYear.get(year);
        const labels = yearData[0].Labels.map((l) => l.Label);

        // Calculate column widths
        const maxIndicatorNameLength = Math.max(
          ...yearData.map((item) => (this.getIndicatorDescriptionFromResponse(item) || '').length)
        );
        const maxIndicatorWidth = Math.max(30, Math.min(50, maxIndicatorNameLength + 2));
        const maxFacilityNameLength = Math.max(...yearData.map((item) => (item.Facility?.Name || '').length));
        const maxFacilityWidth = Math.max(25, Math.min(50, maxFacilityNameLength + 2));
        const maxLineWidth = 160;
        const baseWidth = maxIndicatorWidth + maxFacilityWidth;
        const availableWidth = maxLineWidth - baseWidth;

        // Split labels into chunks
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        labels.forEach((label, index) => {
          const labelWidth = Math.max(9, label.length + 1);

          if (currentWidth + labelWidth > availableWidth && currentChunk.length > 0) {
            labelChunks.push({ labels: currentChunk, startIndex });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        if (currentChunk.length > 0) {
          labelChunks.push({ labels: currentChunk, startIndex });
        }

        // Group by indicator and facility for this year
        const groupedData = new Map<string, Map<string, SmarTrackCompileGINDIndicator>>();
        yearData.forEach((item) => {
          const indicatorName = this.getIndicatorDescriptionFromResponse(item) || '';
          const facilityName = item.Facility?.Name || '';

          if (!groupedData.has(indicatorName)) {
            groupedData.set(indicatorName, new Map());
          }
          groupedData.get(indicatorName).set(facilityName, item);
        });

        const indicatorKeys = Array.from(groupedData.keys());

        if (yearIndex > 0) textContent += '\n';

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row
          let headerRow = this.padString('Indicator', maxIndicatorWidth) + this.padString('Facility', maxFacilityWidth);
          chunk.labels.forEach((label) => {
            const labelWidth = Math.max(9, label.length + 1);
            headerRow += this.centerString(label, labelWidth);
          });
          textContent += headerRow + '\n';

          // Data rows
          indicatorKeys.forEach((indicatorName) => {
            const facilitiesMap = groupedData.get(indicatorName);
            const facilityKeys = Array.from(facilitiesMap.keys());

            facilityKeys.forEach((facilityName) => {
              const item = facilitiesMap.get(facilityName);
              let dataRow =
                this.padString(indicatorName, maxIndicatorWidth) + this.padString(facilityName, maxFacilityWidth);

              for (let i = 0; i < chunk.labels.length; i++) {
                const valueIndex = chunk.startIndex + i;
                const value = item.Values[valueIndex]?.Value || '0';
                const labelWidth = Math.max(9, chunk.labels[i].length + 1);
                dataRow += this.centerString(value, labelWidth);
              }
              textContent += dataRow + '\n';
            });
          });
        });
      });
    }
    // CASE 5: Single indicator + Multiple selected facilities (not aggregated)
    else if (isSingleIndicator && hasMultipleFacilities && this.facilities?.length > 1) {
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorDescriptionFromResponse(firstIndicator) || 'Graph Data';

      // Center title and indicator name
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += this.centerString(indicatorName, 120) + '\n\n\n';

      // Group data by year (extract from labels)
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();
      this.rawIndicatorData.forEach((item) => {
        const firstLabel = item.Labels[0]?.Label || '';
        const yearMatch = firstLabel.match(/\d{4}/);
        const year = yearMatch ? yearMatch[0] : 'Unknown';

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      const sortedYears = Array.from(dataByYear.keys()).sort();

      sortedYears.forEach((year, yearIndex) => {
        const yearData = dataByYear.get(year);

        // Get all labels from first item of this year
        const firstItem = yearData[0];
        const allLabels: string[] = [];
        if (firstItem && firstItem.Labels) {
          firstItem.Labels.forEach((l) => allLabels.push(l.Label));
        }

        // Add year separator if not first year
        if (yearIndex > 0) textContent += '\n';

        // Calculate column widths dynamically for each label
        // Calculate maxFacilityWidth based on longest facility name in data (min 25, max 50)
        const maxFacilityNameLength = Math.max(...yearData.map((item) => (item.Facility?.Name || '').length));
        const maxFacilityWidth = Math.max(25, Math.min(50, maxFacilityNameLength + 2));
        const maxLineWidth = 160;
        const availableWidth = maxLineWidth - maxFacilityWidth;

        // Split labels into chunks based on actual cumulative width
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        allLabels.forEach((label, index) => {
          const labelWidth = Math.max(9, label.length + 1);

          if (currentWidth + labelWidth > availableWidth && currentChunk.length > 0) {
            // Save current chunk and start new one
            labelChunks.push({
              labels: currentChunk,
              startIndex,
            });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        // Add the last chunk
        if (currentChunk.length > 0) {
          labelChunks.push({
            labels: currentChunk,
            startIndex,
          });
        }

        const sortedData = yearData.map((item) => ({
          name: item.Facility?.Name || '',
          item,
        }));

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row with Facility column
          let headerRow = this.padString('Facility', maxFacilityWidth);
          chunk.labels.forEach((label) => {
            const labelWidth = Math.max(9, label.length + 1);
            headerRow += this.centerString(label, labelWidth);
          });
          textContent += headerRow + '\n';

          // Data rows
          sortedData.forEach(({ name, item }) => {
            // Facility name
            let dataRow = this.padString(name, maxFacilityWidth);

            // Output values for this chunk (center-aligned)
            for (let i = 0; i < chunk.labels.length; i++) {
              const valueIndex = chunk.startIndex + i;
              const value = item.Values[valueIndex]?.Value || '0';
              const labelWidth = Math.max(9, chunk.labels[i].length + 1);
              dataRow += this.centerString(value, labelWidth);
            }
            textContent += dataRow + '\n';
          });
        });
      });
    }
    // CASE 6: All Facilities + Individual Facilities selected (Indicator | Facility table format)
    else if (hasBothAllAndIndividualFacilities) {
      textContent += this.centerString('Graph Data', 120) + '\n\n';

      const allFacilityNames = ['All Facilities', ...this.facilities.map((f) => f.Name)];
      const facilityCount = allFacilityNames.length;

      // Group data by year
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();
      this.rawIndicatorData.forEach((item) => {
        const firstLabel = item.Labels[0]?.Label || '';
        const yearMatch = firstLabel.match(/\d{4}/);
        const year = yearMatch ? yearMatch[0] : 'Unknown';

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      const sortedYears = Array.from(dataByYear.keys()).sort();

      sortedYears.forEach((year, yearIndex) => {
        const yearData = dataByYear.get(year);
        const labels = yearData[0].Labels.map((l) => l.Label);

        // Calculate column widths
        const maxIndicatorNameLength = Math.max(
          ...yearData.map((item) => (this.getIndicatorDescriptionFromResponse(item) || '').length)
        );
        const maxIndicatorWidth = Math.max(30, Math.min(50, maxIndicatorNameLength + 2));
        const maxFacilityNameLength = Math.max(...allFacilityNames.map((n) => n.length));
        const maxFacilityWidth = Math.max(25, Math.min(50, maxFacilityNameLength + 2));
        const maxLineWidth = 160;
        const baseWidth = maxIndicatorWidth + maxFacilityWidth;
        const availableWidth = maxLineWidth - baseWidth;

        // Split labels into chunks
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        labels.forEach((label, index) => {
          const labelWidth = Math.max(9, label.length + 1);

          if (currentWidth + labelWidth > availableWidth && currentChunk.length > 0) {
            labelChunks.push({ labels: currentChunk, startIndex });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        if (currentChunk.length > 0) {
          labelChunks.push({ labels: currentChunk, startIndex });
        }

        // Group items by indicator name
        const groupedByIndicator = new Map<string, typeof yearData>();
        yearData.forEach((item) => {
          const name = this.getIndicatorDescriptionFromResponse(item) || '';
          if (!groupedByIndicator.has(name)) {
            groupedByIndicator.set(name, []);
          }
          groupedByIndicator.get(name).push(item);
        });

        const indicatorNames = Array.from(groupedByIndicator.keys());

        if (yearIndex > 0) textContent += '\n';

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row
          let headerRow = this.padString('Indicator', maxIndicatorWidth) + this.padString('Facility', maxFacilityWidth);
          chunk.labels.forEach((label) => {
            const labelWidth = Math.max(9, label.length + 1);
            headerRow += this.centerString(label, labelWidth);
          });
          textContent += headerRow + '\n';

          // Data rows
          indicatorNames.forEach((indicatorName) => {
            const items = groupedByIndicator.get(indicatorName);
            items.forEach((item, idx) => {
              const facilityName = idx < facilityCount ? allFacilityNames[idx] : `Facility ${idx + 1}`;
              let dataRow =
                this.padString(indicatorName, maxIndicatorWidth) + this.padString(facilityName, maxFacilityWidth);

              for (let i = 0; i < chunk.labels.length; i++) {
                const valueIndex = chunk.startIndex + i;
                const value = item.Values[valueIndex]?.Value || '0';
                const labelWidth = Math.max(9, chunk.labels[i].length + 1);
                dataRow += this.centerString(value, labelWidth);
              }
              textContent += dataRow + '\n';
            });
          });
        });
      });
    }
    // CASE 7: Single indicator + Single facility
    else if (isSingleIndicator && isSingleFacility) {
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorDescriptionFromResponse(firstIndicator) || 'Graph Data';
      const facilityName = this.facilities?.[0]?.Name || 'Facility';

      // Center the title and subtitle
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += this.centerString(`${indicatorName} - ${facilityName}`, 120) + '\n\n\n';

      // Process each year's data separately with proper column width and splitting
      this.rawIndicatorData.forEach((indicatorData) => {
        // Get all labels
        const allLabels: string[] = [];
        indicatorData.Labels.forEach((l) => allLabels.push(l.Label));

        // Split labels into chunks based on actual cumulative width
        const maxLineWidth = 160;
        const labelChunks: Array<{ labels: string[]; startIndex: number }> = [];
        let currentChunk: string[] = [];
        let currentWidth = 0;
        let startIndex = 0;

        allLabels.forEach((label, index) => {
          const labelWidth = Math.max(10, label.length + 1);

          if (currentWidth + labelWidth > maxLineWidth && currentChunk.length > 0) {
            // Save current chunk and start new one
            labelChunks.push({
              labels: currentChunk,
              startIndex,
            });
            currentChunk = [label];
            currentWidth = labelWidth;
            startIndex = index;
          } else {
            currentChunk.push(label);
            currentWidth += labelWidth;
          }
        });

        // Add the last chunk
        if (currentChunk.length > 0) {
          labelChunks.push({
            labels: currentChunk,
            startIndex,
          });
        }

        // Output each table chunk
        labelChunks.forEach((chunk, chunkIndex) => {
          if (chunkIndex > 0) textContent += '\n';

          // Header row with center-aligned labels
          let headerRow = '';
          chunk.labels.forEach((label) => {
            const columnWidth = Math.max(10, label.length + 1);
            headerRow += this.centerString(label, columnWidth);
          });
          textContent += headerRow + '\n';

          // Value row with center-aligned values
          let valueRow = '';
          for (let i = 0; i < chunk.labels.length; i++) {
            const valueIndex = chunk.startIndex + i;
            const value = indicatorData.Values[valueIndex]?.Value || '0';
            const columnWidth = Math.max(10, chunk.labels[i].length + 1);
            valueRow += this.centerString(value, columnWidth);
          }
          textContent += valueRow + '\n';
        });
      });
    }

    if (this.exportNote) {
      textContent += `\nNote:\n`;
      this.wordWrap(this.exportNote, 75).forEach((line: string) => {
        textContent += line + '\n';
      });
    }

    // Create and download the text file using Utilities
    const filename = `Book${ActionsGraphComponent.getNextBookNumber()}.txt`;
    const result = await Utilities.exportTextDelimitedFile(textContent, filename);

    // Only show success message if file was actually saved (not cancelled)
    if (result.success && result.filename) {
      this.toastService.genericToast('Download complete', `${result.filename} was downloaded successfully.`, 'success');
    }
  }
}
