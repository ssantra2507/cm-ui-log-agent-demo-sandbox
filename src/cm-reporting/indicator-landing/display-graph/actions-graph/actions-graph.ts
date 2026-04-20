import {
  Component,
  Input,
  Output,
  EventEmitter,
  CUSTOM_ELEMENTS_SCHEMA,
  HostListener,
  ElementRef,
  signal,
} from '@angular/core';
import { SmarTrackCompileGINDIndicator, DictTerm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormControl } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-actions-graph',
  imports: [CmCoreModule],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './actions-graph.html',
  styleUrl: './actions-graph.scss',
})
export class ActionsGraphComponent {
  @Input() rawIndicatorData: SmarTrackCompileGINDIndicator[] = [];
  @Input() indicators: DictTerm[] = [];
  @Input() facilities: DictTerm[] = [];
  @Input() shouldAggregate: boolean = false;
  @Input() graphHeaderTitle: string = '';
  @Input() isCrosstabGraph: boolean = false;
  @Input() isProviderGraph: boolean = false;
  @Input() hasComparisonYears: boolean = false;
  @Output() openProvidersGraphEvent = new EventEmitter<void>();
  @Output() openCrosstabsGraphEvent = new EventEmitter<void>();

  showNotesTooltip = signal(false);
  exportNoteControl = new FormControl('');

  constructor(private elementRef: ElementRef) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const notesWrapper = this.elementRef.nativeElement.querySelector('.notes-tooltip-wrapper');
    if (this.showNotesTooltip() && notesWrapper && !notesWrapper.contains(event.target)) {
      this.showNotesTooltip.set(false);
    }
  }

  openProvidersGraph(): void {
    this.openProvidersGraphEvent.emit();
  }

  openCrosstabsGraph(): void {
    this.openCrosstabsGraphEvent.emit();
  }

  exportToCSV(): void {
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) return;

    const csvData = [];

    // Detect format based on data structure:
    // - If data has Facility property: Multiple individual facilities selected → use Indicator+Facility columns
    // - If data has NO Facility property: All facilities aggregated → use Facility header + Indicator column only
    // - If single indicator with single/all facilities: Use simplified format with "Indicator: X" header
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const useSimplifiedFormat = this.indicators?.length === 1 && !hasMultipleFacilities;

    if (useSimplifiedFormat) {
      // SIMPLIFIED FORMAT - Single indicator with single/all facilities
      // Get indicator name (remove year suffix if present)
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = firstIndicator?.Indicator?.Name?.replace(/--\d{4}$/, '') || 'Graph Data';

      // Header row: Indicator name
      csvData.push({ col0: `Indicator: ${indicatorName}` });

      // Facility row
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
        csvData.push(valueRow);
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

          // Group by indicator name (without year suffix) and facility
          const groupedData = new Map<string, Map<string, SmarTrackCompileGINDIndicator>>();

          yearData.forEach((item) => {
            const indicatorName = item.Indicator?.Name?.replace(/--\d{4}$/, '') || '';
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
        // Add facility header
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

          // Sort indicators and create rows
          const sortedIndicators = yearData
            .map((item) => ({
              name: item.Indicator?.Name?.replace(/-\d{4}$/, '') || '',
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

    // Use Utilities.exportCSVFile for consistent CSV export
    Utilities.exportCSVFile(csvData, `${this.graphHeaderTitle || 'graph-data'}.csv`);
  }

  exportToTextDelimited(): void {
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) return;

    // Detect format based on data structure
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const useSimplifiedFormat = this.indicators?.length === 1 && !hasMultipleFacilities;

    let textContent = '';
    const delimiter = '\t'; // Tab delimiter

    if (useSimplifiedFormat) {
      // SIMPLIFIED FORMAT - Single indicator with single/all facilities
      const firstIndicator = this.rawIndicatorData[0];
      const indicatorName = firstIndicator?.Indicator?.Name?.replace(/--\d{4}$/, '') || 'Graph Data';

      // Header rows
      textContent += `Indicator: ${indicatorName}\n`;
      const facilityName = this.shouldAggregate ? 'All Facilities' : this.facilities?.[0]?.Name || 'All Facilities';
      textContent += `Facility: ${facilityName}\n\n`;

      // Data rows for each year
      this.rawIndicatorData.forEach((indicatorData) => {
        // Label row
        const labels = indicatorData.Labels.map((l) => l.Label).join(delimiter);
        textContent += `${labels}\n`;

        // Value row
        const values = indicatorData.Values.map((v) => v.Value || '0').join(delimiter);
        textContent += `${values}\n`;
      });
    } else {
      // TABLE FORMAT MODE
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

      if (hasMultipleFacilities) {
        // MULTIPLE INDIVIDUAL FACILITIES - Table format with Indicator and Facility columns
        sortedYears.forEach((year) => {
          const yearData = dataByYear.get(year);
          const labels = yearData[0].Labels.map((l) => l.Label);

          // Header row
          textContent += `Indicator${delimiter}Facility${delimiter}${labels.join(delimiter)}\n`;

          // Group by indicator and facility
          const groupedData = new Map<string, Map<string, SmarTrackCompileGINDIndicator>>();

          yearData.forEach((item) => {
            const indicatorName = item.Indicator?.Name?.replace(/--\d{4}$/, '') || '';
            const facilityName = item.Facility?.Name || '';

            if (!groupedData.has(indicatorName)) {
              groupedData.set(indicatorName, new Map());
            }
            groupedData.get(indicatorName).set(facilityName, item);
          });

          // Data rows
          const sortedIndicators = Array.from(groupedData.keys()).sort();
          sortedIndicators.forEach((indicatorName) => {
            const facilitiesMap = groupedData.get(indicatorName);
            const sortedFacilities = Array.from(facilitiesMap.keys()).sort();

            sortedFacilities.forEach((facilityName) => {
              const item = facilitiesMap.get(facilityName);
              const values = item.Values.map((v) => v.Value || '0').join(delimiter);
              textContent += `${indicatorName}${delimiter}${facilityName}${delimiter}${values}\n`;
            });
          });
        });
      } else {
        // ALL FACILITIES + MULTIPLE INDICATORS
        textContent += `Facility: All Facilities\n\n`;

        sortedYears.forEach((year) => {
          const yearData = dataByYear.get(year);
          const labels = yearData[0].Labels.map((l) => l.Label);

          // Header row
          textContent += `Indicator${delimiter}${labels.join(delimiter)}\n`;

          // Data rows
          const sortedIndicators = yearData
            .map((item) => ({
              name: item.Indicator?.Name?.replace(/-\d{4}$/, '') || '',
              item,
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

          sortedIndicators.forEach(({ name, item }) => {
            const values = item.Values.map((v) => v.Value || '0').join(delimiter);
            textContent += `${name}${delimiter}${values}\n`;
          });
        });
      }
    }

    // Create and download the text file
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${this.graphHeaderTitle || 'graph-data'}.txt`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}
