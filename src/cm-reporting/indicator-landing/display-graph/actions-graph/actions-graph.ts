import {
  Component,
  Input,
  Output,
  EventEmitter,
  CUSTOM_ELEMENTS_SCHEMA,
  signal,
  Signal,
  OnChanges,
  SimpleChanges,
  inject,
  ElementRef,
  viewChild,
  DestroyRef,
  afterNextRender,
} from '@angular/core';
import { SmarTrackCompileGINDIndicator, DictTerm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormControl, FormControlStatus } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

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
  isNoteInvalid!: Signal<boolean>;

  private notesWrapper = viewChild<ElementRef>('notesWrapper');
  private toastService = inject(ToastNotificationService);
  private customValidators = inject(CMValidators);
  private destroyRef = inject(DestroyRef);

  constructor() {
    this.exportNoteControl = new FormControl('', [this.customValidators.noInvalidCacheCharacters()]);
    this.isNoteInvalid = toSignal(
      this.exportNoteControl.statusChanges.pipe(map((status: FormControlStatus) => status === 'INVALID')),
      { initialValue: false }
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

  // Helper method to get correct indicator name from payload by OID
  private getIndicatorNameByOID(oid: number): string {
    const indicator = this.indicators.find(ind => ind.OID === oid);
    return indicator?.Name || '';
  }

  addNote(): void {
    const note = this.exportNoteControl.value?.trim() || '';
    this.noteAdded.emit(note);
    this.hasNote.set(!!note);
    this.showNotesTooltip.set(false);
  }

  exportToCSV(): void {
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) return;

    const csvData = [];
    const boldRows: number[] = []; // Track row indices that should be bold

    // Detect format based on data structure:
    // - If data has Facility property: Multiple individual facilities selected → use Indicator+Facility columns
    // - If data has NO Facility property: All facilities aggregated → use Facility header + Indicator column only
    // - If single indicator with single facility OR single indicator with all facilities: Use simplified format with "Indicator: X" header
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const useSimplifiedFormat = this.indicators?.length === 1 && (this.facilities?.length === 1 || this.shouldAggregate);

    if (useSimplifiedFormat) {
      // SIMPLIFIED FORMAT - Single indicator with single/all facilities
      // Get indicator name from payload by OID (not from backend response - it may be truncated)
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorNameByOID(firstIndicator?.Indicator?.OID) || 'Graph Data';

      // Header row: Indicator name (NOT bold)
      csvData.push({ col0: `Indicator: ${indicatorName}` });

      // Facility row (NOT bold)
      const facilityName = this.shouldAggregate ? 'All Facilities' : this.facilities?.[0]?.Name || 'All Facilities';
      csvData.push({ col0: `Facility: ${facilityName}` });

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
    } else if ((this.indicators?.length === 1 && this.facilities?.length > 1) ||
               (this.facilities?.length === 1 && this.indicators?.length > 1)) {
      // SINGLE INDICATOR WITH MULTIPLE FACILITIES OR SINGLE FACILITY WITH MULTIPLE INDICATORS FORMAT
      const isSingleIndicator = this.indicators?.length === 1;

      if (isSingleIndicator) {
        // Single indicator, multiple facilities (NOT bold)
        const firstIndicator = this.rawIndicatorData[0];
        const indicatorName = this.getIndicatorNameByOID(firstIndicator?.Indicator?.OID) || 'Graph Data';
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
        const labels = yearData[0].Labels.map(l => l.Label);

        // Header row: Facility/Indicator | Jan 2023 | Feb 2023 | ...
        const headerRow = { col0: isSingleIndicator ? 'Facility' : 'Indicator' };
        labels.forEach((label, idx) => {
          headerRow[`col${idx + 1}`] = `'${label}`;
        });
        csvData.push(headerRow);
        boldRows.push(csvData.length - 1); // Mark header row as bold

        // Sort and create data rows
        const sortedData = yearData.map(item => ({
          name: isSingleIndicator
            ? (item.Facility?.Name || '')
            : (this.getIndicatorNameByOID(item.Indicator?.OID) || ''),
          item
        })).sort((a, b) => a.name.localeCompare(b.name));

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
            const indicatorName = this.getIndicatorNameByOID(item.Indicator?.OID) || '';
            const facilityName = item.Facility?.Name || '';

            if (!groupedData.has(indicatorName)) {
              groupedData.set(indicatorName, new Map());
            }
            groupedData.get(indicatorName).set(facilityName, item);
          });

          // Sort and create rows
          const sortedIndicators = Array.from(groupedData.keys()).sort();
          sortedIndicators.forEach((indicatorName) => {
            const facilitiesMap = groupedData.get(indicatorName);
            const sortedFacilities = Array.from(facilitiesMap.keys()).sort();

            sortedFacilities.forEach((facilityName) => {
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
      } else {
        // ALL FACILITIES + MULTIPLE INDICATORS - Table format with Facility header and Indicator column only
        // Add facility header (NOT bold)
        csvData.push({ col0: 'Facility: All Facilities' });
        csvData.push({ col0: '' }); // Empty row

        sortedYears.forEach((year) => {
          const yearData = dataByYear.get(year);
          const labels = yearData[0].Labels.map((l) => l.Label);

          // Create header row with only Indicator column (no Facility column)
          const headerRow = { col0: 'Indicator' };
          labels.forEach((label, idx) => {
            // Prepend with single quote to force Excel to treat as text
            headerRow[`col${idx + 1}`] = `'${label}`;
          });
          csvData.push(headerRow);
          boldRows.push(csvData.length - 1); // Mark header row as bold

          // Sort indicators and create rows
          const sortedIndicators = yearData
            .map((item) => ({
              name: this.getIndicatorNameByOID(item.Indicator?.OID) || '',
              item,
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

          sortedIndicators.forEach(({ name, item }) => {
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

    if (this.exportNote) {
      csvData.push({});
      const noteText = this.exportNote.replace(/[\r\n]+/g, ' ').trim();
      csvData.push({ col0: `Note: ${noteText}` });
    }

    // Use Utilities.exportToExcelFile for Excel export with bold headers
    const filename = `Book${ActionsGraphComponent.getNextBookNumber()}.xlsx`;
    Utilities.exportToExcelFile(csvData, filename, boldRows);
    this.toastService.genericToast(
      'Download complete',
      `${filename} was downloaded successfully.`,
      'success'
    );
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

    // Detect format based on data structure
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const isSingleIndicator = this.indicators?.length === 1;
    const isSingleFacility = this.facilities?.length === 1 && !this.shouldAggregate;
    const isAllFacilities = this.shouldAggregate || this.facilities?.length === 0;

    let textContent = '';

    // CASE 1: Single indicator + All facilities
    if (isSingleIndicator && isAllFacilities) {
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorNameByOID(firstIndicator?.Indicator?.OID) || 'Graph Data';

      // Center the title and subtitle
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += this.centerString(`${indicatorName} - All Facilities`, 120) + '\n\n\n';

      // Process each year's data separately with proper column width
      this.rawIndicatorData.forEach((indicatorData) => {
        // Calculate column width based on the longest label
        let maxLabelWidth = 0;
        indicatorData.Labels.forEach((label) => {
          if (label.Label.length > maxLabelWidth) {
            maxLabelWidth = label.Label.length;
          }
        });
        // Add padding for spacing between columns (minimum 10)
        const columnWidth = Math.max(10, maxLabelWidth + 1);

        // Header row with right-padded labels
        let headerRow = '';
        indicatorData.Labels.forEach((label) => {
          headerRow += this.padString(label.Label, columnWidth);
        });
        textContent += headerRow + '\n';

        // Value row with right-padded values
        let valueRow = '';
        indicatorData.Values.forEach((val) => {
          const value = val.Value || '0';
          valueRow += this.padString(value, columnWidth);
        });
        textContent += valueRow + '\n';
      });
    }
    // CASE 2: Multiple indicators + All facilities (Screenshot 2 format)
    else if (!isSingleIndicator && isAllFacilities) {
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += `Facility: All Facilities\n\n`;

      // Group data by year first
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

        // Get all labels from the first item
        const allLabels = [];
        if (yearData.length > 0 && yearData[0].Labels) {
          yearData[0].Labels.forEach(l => allLabels.push(l.Label));
        }

        // Add separator between years
        if (yearIndex > 0) textContent += '\n';

        // Group by indicator name from payload (by OID)
        const dataByIndicator = new Map<string, SmarTrackCompileGINDIndicator>();
        yearData.forEach((item) => {
          const indicatorName = this.getIndicatorNameByOID(item.Indicator?.OID) || '';
          dataByIndicator.set(indicatorName, item);
        });

        // Column widths
        const sortedIndicators = Array.from(dataByIndicator.keys()).sort();
        const maxIndicatorWidth = 70;
        // Calculate column width based on longest label (minimum 9, add 2 for spacing)
        const maxLabelLength = Math.max(...allLabels.map((l: string) => l.length));
        const monthWidth = Math.max(9, maxLabelLength + 2);

        // Header row
        let headerRow = this.padString('Indicator', maxIndicatorWidth);
        allLabels.forEach(label => {
          headerRow += this.centerString(label, monthWidth);
        });
        textContent += headerRow + '\n';

        // Data rows
        sortedIndicators.forEach((indicatorName) => {
          const item = dataByIndicator.get(indicatorName);
          let dataRow = this.padString(indicatorName, maxIndicatorWidth);

          // Ensure we output all values
          for (let i = 0; i < allLabels.length; i++) {
            const value = item.Values[i]?.Value || '0';
            dataRow += this.centerString(value, monthWidth);
          }
          textContent += dataRow + '\n';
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
        const year = fiscalYearMatch ? fiscalYearMatch[1] :
                     (item.Labels[0]?.Label?.match(/\d{4}/)?.[0] || 'Unknown');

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
          yearData[0].Labels.forEach(l => allLabels.push(l.Label));
        }

        // Add year section header
        if (yearIndex > 0) textContent += '\n';

        // Sort data
        const sortedData = yearData
          .map((item) => ({
            name: this.getIndicatorNameByOID(item.Indicator?.OID) || '',
            item,
          }))
          .sort((a, b) => a.name.localeCompare(b.name));

        // Column widths
        const maxIndicatorWidth = 70;
        // Calculate column width based on longest label (minimum 9, add 2 for spacing)
        const maxLabelLength = Math.max(...allLabels.map((l: string) => l.length));
        const monthWidth = Math.max(9, maxLabelLength + 2);

        // Header row
        let headerRow = this.padString('Indicator', maxIndicatorWidth);
        allLabels.forEach(label => {
          headerRow += this.centerString(label, monthWidth);
        });
        textContent += headerRow + '\n';

        // Data rows
        sortedData.forEach(({ name, item }) => {
          let dataRow = this.padString(name, maxIndicatorWidth);

          // Ensure we output all values
          for (let i = 0; i < allLabels.length; i++) {
            const value = item.Values[i]?.Value || '0';
            dataRow += this.centerString(value, monthWidth);
          }
          textContent += dataRow + '\n';
        });
      });
    }
    // CASE 4: Multiple facilities + Multiple indicators (Screenshot 4 format)
    else if (hasMultipleFacilities && !isSingleIndicator && !isSingleFacility) {
      // Title centered at top - calculate total width based on data
      const sampleData = this.rawIndicatorData[0];
      const sampleLabelCount = sampleData?.Labels?.length || 5;
      const sampleMaxLabelLength = Math.max(...(sampleData?.Labels?.map(l => l.Label.length) || [5]));
      const calculatedMonthWidth = Math.max(9, sampleMaxLabelLength + 2);
      const totalWidth = 70 + 25 + (sampleLabelCount * calculatedMonthWidth);
      textContent += this.centerString('Graph Data', totalWidth) + '\n\n';

      // Group data by fiscal year suffix from indicator name
      const dataByYear = new Map<string, SmarTrackCompileGINDIndicator[]>();

      this.rawIndicatorData.forEach((item) => {
        const indicatorName = item.Indicator?.Name || '';
        // Extract fiscal year suffix like "--2018-2019" or just year from first label
        const fiscalYearMatch = indicatorName.match(/--(\d{4}(?:-\d{4})?)/);
        const year = fiscalYearMatch ? fiscalYearMatch[1] :
                     (item.Labels[0]?.Label?.match(/\d{4}/)?.[0] || 'Unknown');

        if (!dataByYear.has(year)) {
          dataByYear.set(year, []);
        }
        dataByYear.get(year).push(item);
      });

      const sortedYears = Array.from(dataByYear.keys()).sort();

      // Determine if we need to split tables based on label format and column count
      // Check if labels contain fiscal year format like "Feb-Mar 2015(FY)"
      const firstYearData = dataByYear.get(sortedYears[0]);
      const sampleColumnCount = firstYearData && firstYearData[0]?.Labels?.length || 0;
      const hasLongLabels = firstYearData && firstYearData[0]?.Labels?.some(l => l.Label.includes('(FY)') || l.Label.length > 12) || false;

      // Split at 4 columns if labels are long (quarterly with FY format), otherwise split at 8 columns (monthly data)
      const splitThreshold = hasLongLabels ? 4 : 8;
      const shouldSplitTables = sampleColumnCount > splitThreshold;

      // Split each year into two tables based on threshold
      const firstPageYears = [];
      const secondPageYears = [];

      sortedYears.forEach((year) => {
        const yearData = dataByYear.get(year);

        // Get all labels
        const allLabels = [];
        if (yearData.length > 0 && yearData[0].Labels) {
          yearData[0].Labels.forEach(l => allLabels.push(l.Label));
        }

        if (shouldSplitTables) {
          // Split labels into two groups based on threshold
          const firstPageLabels = allLabels.slice(0, splitThreshold);
          const secondPageLabels = allLabels.slice(splitThreshold);

          firstPageYears.push({ year, labels: firstPageLabels, data: yearData });
          secondPageYears.push({ year, labels: secondPageLabels, data: yearData });
        } else {
          // Don't split - show all columns in single table
          firstPageYears.push({ year, labels: allLabels, data: yearData });
        }
      });

      // Output first page tables (Feb-Sep for all years)
      firstPageYears.forEach((yearInfo, yearIndex) => {
        if (yearIndex > 0) textContent += '\n';

        // Group by indicator and facility - preserve all entries including duplicates
        const groupedData = new Map<string, Map<string, SmarTrackCompileGINDIndicator[]>>();

        yearInfo.data.forEach((item) => {
          const indicatorName = this.getIndicatorNameByOID(item.Indicator?.OID) || '';
          const facilityName = item.Facility?.Name || '';

          if (!groupedData.has(indicatorName)) {
            groupedData.set(indicatorName, new Map());
          }
          if (!groupedData.get(indicatorName).has(facilityName)) {
            groupedData.get(indicatorName).set(facilityName, []);
          }
          groupedData.get(indicatorName).get(facilityName).push(item);
        });

        const sortedIndicators = Array.from(groupedData.keys()).sort();
        const maxIndicatorWidth = 70;
        const maxFacilityWidth = 25;

        // Calculate column width based on longest label (minimum 9, add 2 for spacing)
        const maxLabelLength = Math.max(...yearInfo.labels.map((l: string) => l.length));
        const monthWidth = Math.max(9, maxLabelLength + 2);

        // Header row
        let headerRow = this.padString('Indicator', maxIndicatorWidth) +
                       this.padString('Facility', maxFacilityWidth);
        yearInfo.labels.forEach(label => {
          headerRow += this.centerString(label, monthWidth);
        });
        textContent += headerRow + '\n';

        // Data rows - output all entries for each indicator/facility combination
        sortedIndicators.forEach((indicatorName) => {
          const facilitiesMap = groupedData.get(indicatorName);
          const sortedFacilities = Array.from(facilitiesMap.keys()).sort();

          sortedFacilities.forEach((facilityName) => {
            const items = facilitiesMap.get(facilityName);

            // Output each item as a separate row
            items.forEach((item) => {
              let dataRow = this.padString(indicatorName, maxIndicatorWidth) +
                           this.padString(facilityName, maxFacilityWidth);

              // Output values - either first splitThreshold columns for split, or all for non-split
              const maxColumns = shouldSplitTables ? splitThreshold : yearInfo.labels.length;
              for (let i = 0; i < maxColumns; i++) {
                const value = item.Values[i]?.Value || '0';
                dataRow += this.centerString(value, monthWidth);
              }
              textContent += dataRow + '\n';
            });
          });
        });
      });

      // Output second page tables (Oct-Jan+Total for all years) - only if we split
      if (shouldSplitTables) {
      secondPageYears.forEach((yearInfo, yearIndex) => {
        if (yearIndex > 0) textContent += '\n';

        // Group by indicator and facility - preserve all entries including duplicates
        const groupedData = new Map<string, Map<string, SmarTrackCompileGINDIndicator[]>>();

        yearInfo.data.forEach((item) => {
          const indicatorName = this.getIndicatorNameByOID(item.Indicator?.OID) || '';
          const facilityName = item.Facility?.Name || '';

          if (!groupedData.has(indicatorName)) {
            groupedData.set(indicatorName, new Map());
          }
          if (!groupedData.get(indicatorName).has(facilityName)) {
            groupedData.get(indicatorName).set(facilityName, []);
          }
          groupedData.get(indicatorName).get(facilityName).push(item);
        });

        const sortedIndicators = Array.from(groupedData.keys()).sort();
        const maxIndicatorWidth = 70;
        const maxFacilityWidth = 25;

        // Calculate column width based on longest label (minimum 9, add 2 for spacing)
        const maxLabelLength = Math.max(...yearInfo.labels.map((l: string) => l.length));
        const monthWidth = Math.max(9, maxLabelLength + 2);

        // Header row
        let headerRow = this.padString('Indicator', maxIndicatorWidth) +
                       this.padString('Facility', maxFacilityWidth);
        yearInfo.labels.forEach(label => {
          headerRow += this.centerString(label, monthWidth);
        });
        textContent += headerRow + '\n';

        // Data rows - output all entries for each indicator/facility combination
        sortedIndicators.forEach((indicatorName) => {
          const facilitiesMap = groupedData.get(indicatorName);
          const sortedFacilities = Array.from(facilitiesMap.keys()).sort();

          sortedFacilities.forEach((facilityName) => {
            const items = facilitiesMap.get(facilityName);

            // Output each item as a separate row
            items.forEach((item) => {
              let dataRow = this.padString(indicatorName, maxIndicatorWidth) +
                           this.padString(facilityName, maxFacilityWidth);

              // Output remaining values (starting from splitThreshold)
              for (let i = splitThreshold; i < item.Values.length; i++) {
                const value = item.Values[i]?.Value || '0';
                dataRow += this.centerString(value, monthWidth);
              }
              textContent += dataRow + '\n';
            });
          });
        });
      });
      }
    }
    // CASE 5: Single indicator + Multiple selected facilities (not aggregated)
    else if (isSingleIndicator && hasMultipleFacilities && this.facilities?.length > 1) {
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorNameByOID(firstIndicator?.Indicator?.OID) || 'Graph Data';

      // Center title and indicator name
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += this.centerString(indicatorName, 120) + '\n\n\n';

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

        // Get all labels from the first item
        const allLabels = [];
        if (yearData.length > 0 && yearData[0].Labels) {
          yearData[0].Labels.forEach(l => allLabels.push(l.Label));
        }

        // Sort facilities
        const sortedData = yearData
          .map((item) => ({
            name: item.Facility?.Name || '',
            item,
          }))
          .sort((a, b) => a.name.localeCompare(b.name));

        // Column widths
        const maxFacilityWidth = 25;
        // Calculate column width based on longest label (minimum 9, add 2 for spacing)
        const maxLabelLength = Math.max(...allLabels.map((l: string) => l.length));
        const monthWidth = Math.max(9, maxLabelLength + 2);

        // Header row with Facility column
        let headerRow = this.padString('Facility', maxFacilityWidth);
        allLabels.forEach(label => {
          headerRow += this.padString(label, monthWidth);
        });
        textContent += headerRow + '\n';

        // Data rows
        sortedData.forEach(({ name, item }) => {
          // Facility name
          let dataRow = this.padString(name, maxFacilityWidth);

          // Ensure we output all values
          for (let i = 0; i < allLabels.length; i++) {
            const value = item.Values[i]?.Value || '0';
            dataRow += this.padString(value, monthWidth);
          }
          textContent += dataRow + '\n';
        });

        // Add separator between years
        if (yearIndex < sortedYears.length - 1) textContent += '\n';
      });
    }
    // CASE 6: Single indicator + Single facility
    else if (isSingleIndicator && isSingleFacility) {
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = this.getIndicatorNameByOID(firstIndicator?.Indicator?.OID) || 'Graph Data';
      const facilityName = this.facilities?.[0]?.Name || 'Facility';

      // Center the title and subtitle
      textContent += this.centerString('Graph Data', 120) + '\n';
      textContent += this.centerString(`${indicatorName} - ${facilityName}`, 120) + '\n\n\n';

      // Process each year's data separately with proper column width
      this.rawIndicatorData.forEach((indicatorData) => {
        // Calculate column width based on the longest label
        let maxLabelWidth = 0;
        indicatorData.Labels.forEach((label) => {
          if (label.Label.length > maxLabelWidth) {
            maxLabelWidth = label.Label.length;
          }
        });
        // Add padding for spacing between columns (minimum 10)
        const columnWidth = Math.max(10, maxLabelWidth + 1);

        // Header row with right-padded labels
        let headerRow = '';
        indicatorData.Labels.forEach((label) => {
          headerRow += this.padString(label.Label, columnWidth);
        });
        textContent += headerRow + '\n';

        // Value row with right-padded values
        let valueRow = '';
        indicatorData.Values.forEach((val) => {
          const value = val.Value || '0';
          valueRow += this.padString(value, columnWidth);
        });
        textContent += valueRow + '\n';
      });
    }

    if (this.exportNote) {
      textContent += `\nNote:\n${this.exportNote}\n`;
    }

    // Create and download the text file using Utilities
    const filename = `Book${ActionsGraphComponent.getNextBookNumber()}.txt`;
    const result = await Utilities.exportTextDelimitedFile(textContent, filename);

    // Only show success message if file was actually saved (not cancelled)
    if (result.success && result.filename) {
      this.toastService.genericToast(
        'Download complete',
        `${result.filename} was downloaded successfully.`,
        'success'
      );
    }
  }

}
