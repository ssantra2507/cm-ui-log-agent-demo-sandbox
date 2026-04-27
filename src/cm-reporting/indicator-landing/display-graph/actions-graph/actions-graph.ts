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
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';

@Component({
  selector: 'cm-app-actions-graph',
  imports: [CmCoreModule],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './actions-graph.html',
  styleUrl: './actions-graph.scss',
})
export class ActionsGraphComponent implements OnChanges {
  private static bookCounter = 1;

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
  private toastr = inject(ToastrService);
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

  addNote(): void {
    const note = this.exportNoteControl.value?.trim() || '';
    this.noteAdded.emit(note);
    this.hasNote.set(!!note);
    this.showNotesTooltip.set(false);
  }

  exportToCSV(): void {
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) return;

    const csvData = [];

    // Detect format based on data structure:
    // - If data has Facility property: Multiple individual facilities selected → use Indicator+Facility columns
    // - If data has NO Facility property: All facilities aggregated → use Facility header + Indicator column only
    // - If single indicator with single facility OR single indicator with all facilities: Use simplified format with "Indicator: X" header
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const useSimplifiedFormat = this.indicators?.length === 1 && (this.facilities?.length === 1 || this.shouldAggregate);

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
    } else if ((this.indicators?.length === 1 && this.facilities?.length > 1) ||
               (this.facilities?.length === 1 && this.indicators?.length > 1)) {
      // SINGLE INDICATOR WITH MULTIPLE FACILITIES OR SINGLE FACILITY WITH MULTIPLE INDICATORS FORMAT
      const isSingleIndicator = this.indicators?.length === 1;

      if (isSingleIndicator) {
        // Single indicator, multiple facilities
        const firstIndicator = this.rawIndicatorData[0];
        const indicatorName = firstIndicator?.Indicator?.Name?.replace(/--\d{4}$/, '') || 'Graph Data';
        csvData.push({ col0: `Indicator: ${indicatorName}` });
      } else {
        // Single facility, multiple indicators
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

        // Sort and create data rows
        const sortedData = yearData.map(item => ({
          name: isSingleIndicator
            ? (item.Facility?.Name || '')
            : (item.Indicator?.Name?.replace(/--\d{4}$/, '') || ''),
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

    if (this.exportNote) {
      csvData.push({});
      csvData.push({ col0: 'Note:' });
      csvData.push({ col0: this.exportNote });
    }

    // Use Utilities.exportCSVFile for consistent CSV export
    const filename = `Book${ActionsGraphComponent.bookCounter++}.csv`;
    Utilities.exportCSVFile(csvData, filename);
    this.toastr.success(
     'Your CSV file has been downloaded successfully.',
    'Download complete',
    { positionClass: 'toast-top-right' }
  );
  }

  exportToTextDelimited(): void {
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) return;

    // Detect format based on data structure
    const hasMultipleFacilities = this.rawIndicatorData[0]?.Facility !== undefined;
    const useSimplifiedFormat = this.indicators?.length === 1 && (this.facilities?.length === 1 || this.shouldAggregate);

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
    } else if ((this.indicators?.length === 1 && this.facilities?.length > 1) ||
               (this.facilities?.length === 1 && this.indicators?.length > 1)) {
      // SINGLE INDICATOR WITH MULTIPLE FACILITIES OR SINGLE FACILITY WITH MULTIPLE INDICATORS FORMAT
      const isSingleIndicator = this.indicators?.length === 1;

      if (isSingleIndicator) {
        // Single indicator, multiple facilities
        const firstIndicator = this.rawIndicatorData[0];
        const indicatorName = firstIndicator?.Indicator?.Name?.replace(/--\d{4}$/, '') || 'Graph Data';
        textContent += `Indicator: ${indicatorName}\n\n`;
      } else {
        // Single facility, multiple indicators
        const facilityName = this.facilities?.[0]?.Name || 'Facility';
        textContent += `Facility: ${facilityName}\n\n`;
      }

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
        textContent += `${isSingleIndicator ? 'Facility' : 'Indicator'}${delimiter}${labels.join(delimiter)}\n`;

        // Sort and create data rows
        const sortedData = yearData.map(item => ({
          name: isSingleIndicator
            ? (item.Facility?.Name || '')
            : (item.Indicator?.Name?.replace(/--\d{4}$/, '') || ''),
          item
        })).sort((a, b) => a.name.localeCompare(b.name));

        sortedData.forEach(({ name, item }) => {
          const values = item.Values.map(v => v.Value || '0').join(delimiter);
          textContent += `${name}${delimiter}${values}\n`;
        });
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

    if (this.exportNote) {
      textContent += `\nNote:\n${this.exportNote}\n`;
    }

    // Create and download the text file using Utilities
    const filename = `Book${ActionsGraphComponent.bookCounter++}.txt`;
    Utilities.exportTextDelimitedFile(textContent, filename);
     this.toastr.success(
      'Your TXT file has been downloaded successfully.',
    'Download complete',
    { positionClass: 'toast-top-right' }
  );
  }
}
