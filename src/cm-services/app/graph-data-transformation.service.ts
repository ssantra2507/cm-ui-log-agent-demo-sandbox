import { Injectable } from '@angular/core';
import { DictTerm, SmarTrackCompileGINDIndicator } from 'projects/cm-midas-api';
import { SmarTrackCompile } from '../../cm-model/smarTrackCompile';
import { MONTH_MAP, QUARTER_MAP } from '../../cm-reporting/indicator-landing/display-graph/graph.constants';

/**
 * Service responsible for transforming raw indicator data into chart-ready data structures.
 * Handles fiscal year calculations, data aggregation, and series naming.
 */
@Injectable({
  providedIn: 'root',
})
export class GraphDataTransformationService {
  /**
   * Build data for common charts (bar, line, area, etc.)
   * Transforms API response into format suitable for DevExtreme dx-chart
   */
  buildCommonChartData(
    results: SmarTrackCompileGINDIndicator[],
    options: SmarTrackCompile,
    fiscalYearStartMonth: number,
    shouldAggregate: boolean,
    hasComparisonYear: boolean
  ): { data: unknown[]; graphYears: string[] } {
    const data = new Map<string, unknown>();
    const fiscalYearsSet = new Set<string>();
    const hasComaprisonYearandNotPeriod = hasComparisonYear && options?.Trend !== 'Period';

    for (const indicatorData of results) {
      const fiscalYearFromName = options?.ByFiscalYear
        ? this.extractFiscalYearFromIndicatorName(indicatorData.Indicator?.Name || '')
        : '';

      indicatorData.Values.map((v, ind) => {
        if (indicatorData.Labels[ind].Label !== 'Total') {
          const fullLabel = indicatorData.Labels[ind].Label;

          if (hasComaprisonYearandNotPeriod) {
            const parts = fullLabel.split(' ');

            let periodLabel = '';
            let calendarYear = '';

            if (parts.length === 1) {
              periodLabel = parts[0];
              calendarYear = parts[0];
            } else if (parts.length === 2) {
              periodLabel = parts[0];
              calendarYear = parts[1];
            } else if (parts.length >= 3) {
              periodLabel = parts.slice(0, -1).join(' ');
              calendarYear = parts[parts.length - 1];
            }

            calendarYear = calendarYear.replace(/\(FY\)$/i, '');
            const monthOnly = periodLabel;

            const xAxisKey =
              options?.Trend === 'Annually' && parts.length === 1 ? this.getAnnualPeriodLabel(options) : monthOnly;

            let adjustedCalendarYear = calendarYear;

            if (periodLabel.includes('-') && options?.ByFiscalYear) {
              const months = periodLabel.split('-');
              if (months.length === 2) {
                const firstMonth = MONTH_MAP[months[0]];
                const lastMonth = MONTH_MAP[months[1]];

                let fiscalStartMonth = 7;
                if (options?.ByFiscalYear) {
                  fiscalStartMonth = fiscalYearStartMonth;
                } else if (options?.StartDate) {
                  const startDateStr = options.StartDate;
                  const monthMatch = startDateStr.match(/^(\d{1,2})[\/\-]/) || startDateStr.match(/\-(\d{2})\-/);
                  if (monthMatch) {
                    fiscalStartMonth = parseInt(monthMatch[1], 10);
                  }
                }

                if (firstMonth && lastMonth && firstMonth > lastMonth) {
                  adjustedCalendarYear = String(parseInt(calendarYear, 10) - 1);
                } else if (options?.Trend === 'Quarterly' && firstMonth) {
                  const q2StartMonth = ((fiscalStartMonth + 2) % 12) + 1;
                  const q3StartMonth = ((fiscalStartMonth + 5) % 12) + 1;

                  if (firstMonth === q2StartMonth || firstMonth === q3StartMonth) {
                    adjustedCalendarYear = String(parseInt(calendarYear, 10) - 1);
                  }
                } else if (options?.Trend === 'Semiannually' && firstMonth) {
                  const middlePeriodStartMonth = ((fiscalStartMonth + 2) % 12) + 1;

                  if (firstMonth === middlePeriodStartMonth) {
                    adjustedCalendarYear = String(parseInt(calendarYear, 10) - 1);
                  }
                }
              }
            }

            let fiscalYearStart: string;

            if (options?.ByFiscalYear && fiscalYearFromName) {
              fiscalYearStart = fiscalYearFromName;
            } else {
              if (options?.Trend === 'Annually') {
                fiscalYearStart = adjustedCalendarYear
                  ? this.getFiscalYearStartFromMonthAndYear(
                      monthOnly,
                      adjustedCalendarYear,
                      !!options?.ByFiscalYear,
                      options,
                      fiscalYearStartMonth
                    )
                  : '';
              } else {
                fiscalYearStart = adjustedCalendarYear
                  ? this.getFiscalYearStartFromMonthAndYear(
                      monthOnly,
                      adjustedCalendarYear,
                      !!options?.ByFiscalYear,
                      options,
                      fiscalYearStartMonth
                    )
                  : '';
              }
            }

            if (fiscalYearStart) {
              fiscalYearsSet.add(fiscalYearStart);
            }

            let record = data.get(xAxisKey);
            if (!record) {
              record = { label: xAxisKey };
              data.set(xAxisKey, record);
            }

            // When both "All Facilities" and specific facilities are selected:
            // - Items WITH Facility → use facility-specific series
            // - Items WITHOUT Facility → use aggregated series (for "All Facilities")
            // Never aggregate when we have mixed data (items with and without Facility)
            const hasSpecificFacility = !!indicatorData.Facility;
            const seriesOid = hasSpecificFacility
              ? this.getSeriesOidWithYear(indicatorData.Indicator, indicatorData.Facility, fiscalYearStart)
              : this.getSeriesOidAggregated(indicatorData.Indicator, fiscalYearStart);

            const numericValue = parseFloat(v.Value) || 0;

            // Only aggregate if shouldAggregate is true AND item doesn't have specific facility
            // This handles the case where ONLY "All Facilities" is selected with no individual facilities
            if (shouldAggregate && !hasSpecificFacility) {
              const previousValue = record[seriesOid] || 0;
              record[seriesOid] = previousValue + numericValue;
            } else {
              // For items with specific facility OR when not aggregating, just set the value
              record[seriesOid] = numericValue;
            }
          } else {
            let record = data.get(fullLabel);
            if (!record) {
              record = { label: fullLabel };
              data.set(fullLabel, record);
            }

            // When both "All Facilities" and specific facilities are selected:
            // - Items WITH Facility → use facility-specific series
            // - Items WITHOUT Facility → use aggregated series (for "All Facilities")
            // Never aggregate when we have mixed data (items with and without Facility)
            const hasSpecificFacility = !!indicatorData.Facility;
            const seriesOid = hasSpecificFacility
              ? this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility)
              : this.getSeriesOidAggregated(indicatorData.Indicator, '');

            const numericValue = parseFloat(v.Value) || 0;

            // Only aggregate if shouldAggregate is true AND item doesn't have specific facility
            // This handles the case where ONLY "All Facilities" is selected with no individual facilities
            if (shouldAggregate && !hasSpecificFacility) {
              const previousValue = record[seriesOid] || 0;
              record[seriesOid] = previousValue + numericValue;
            } else {
              // For items with specific facility OR when not aggregating, just set the value
              record[seriesOid] = numericValue;
            }
          }
        }
      });
    }

    let graphYears = Array.from(fiscalYearsSet).sort();

    const isQuarterlyOrSemiannual = options?.Trend === 'Quarterly' || options?.Trend === 'Semiannually';
    const shouldSlice = !isQuarterlyOrSemiannual || options?.ByFiscalYear;

    if (shouldSlice && options?.NoofComparisonPeriods && +options.NoofComparisonPeriods > 0) {
      const numYears = +options.NoofComparisonPeriods + 1;

      if (graphYears.length > numYears) {
        graphYears = graphYears.slice(-numYears);
      }
    }

    if (graphYears.length === 0) {
      graphYears = [''];
    }
    //  return { data: Array.from(data.values()), graphYears };
    // Convert 0 to null so minBarSize doesn't show bars for 0
    // But keep x-axis space by using ignoreEmptyPoints="false" in template
    const dataArray = Array.from(data.values()).map((point) => {
      const cleanedPoint: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(point)) {
        cleanedPoint[key] = key === 'label' || (typeof value === 'number' && value !== 0) ? value : null;
      }
      return cleanedPoint;
    });
    return { data: dataArray, graphYears };
  }

  /**
   * Build data for pie and doughnut charts
   * Aggregates indicator data into a flat list for single-series pie/doughnut chart
   */
  buildPieChartData(
    results: SmarTrackCompileGINDIndicator[],
    options: SmarTrackCompile,
    shouldAggregate: boolean
  ): { argument: string; value: number }[] {
    const aggregated = new Map<string, { argument: string; value: number }>();

    for (const indicatorData of results) {
      const key = shouldAggregate
        ? this.getSeriesOidAggregated(indicatorData.Indicator, '')
        : this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility);

      const seriesName = shouldAggregate
        ? this.getSeriesNameAggregated(indicatorData.Indicator, '', options, false)
        : this.getSeriesName(indicatorData.Indicator, indicatorData.Facility, options);

      if (!aggregated.has(key)) {
        aggregated.set(key, { argument: seriesName, value: 0 });
      }

      const entry = aggregated.get(key);
      indicatorData.Values.forEach((v, ind) => {
        if (indicatorData.Labels[ind]?.Label !== 'Total') {
          entry.value += +v.Value || 0;
        }
      });
    }

    return Array.from(aggregated.values()).filter((d) => d.value !== 0);
  }

  /**
   * Build data for polar charts
   * Processes common chart data and restructures for polar chart format
   */
  buildPolarChartData(
    results: SmarTrackCompileGINDIndicator[],
    options: SmarTrackCompile,
    fiscalYearStartMonth: number,
    shouldAggregate: boolean,
    hasComparisonYear: boolean
  ): unknown[] {
    const rawData = [
      ...this.buildCommonChartData(results, options, fiscalYearStartMonth, shouldAggregate, hasComparisonYear).data,
    ];
    const monthlyDataMap: Map<string, { [key: string]: string | number }> = new Map();

    rawData.forEach((item: { label: string }) => {
      const month = item?.label.split(' ')[0];
      if (monthlyDataMap.get(month)) {
        const monthlyData = monthlyDataMap.get(month);
        Object.keys(item).forEach((key) => {
          if (typeof item[key] === 'number') {
            monthlyData[key] = (monthlyData[key].toString() || '0') + item[key];
          }
        });
        monthlyDataMap.set(month, monthlyData);
      } else {
        const monthlyData = { arg: month, ...item };
        delete monthlyData?.label;
        monthlyDataMap.set(month, monthlyData);
      }
    });

    return [...monthlyDataMap.values()];
  }

  /**
   * Extract fiscal year from indicator name
   */
  extractFiscalYearFromIndicatorName(indicatorName: string): string {
    const rangeMatch = indicatorName.match(/-(\d{4})-\d{4}$/);
    if (rangeMatch) {
      return rangeMatch[1];
    }

    const singleYearMatch = indicatorName.match(/-(\d{4})$/);
    return singleYearMatch ? singleYearMatch[1] : '';
  }

  /**
   * Derive a shared x-axis period label from the graph's start/end month options
   */
  private getAnnualPeriodLabel(options: SmarTrackCompile): string {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    if (options?.StartDate && options?.EndDate) {
      let startMonth: number | undefined;
      let endMonth: number | undefined;

      const startStr = options.StartDate;
      const endStr = options.EndDate;

      if (startStr.includes('/')) {
        startMonth = parseInt(startStr.split('/')[0], 10);
      } else {
        const d = new Date(startStr);
        if (!isNaN(d.getTime())) startMonth = d.getMonth() + 1;
      }

      if (endStr.includes('/')) {
        endMonth = parseInt(endStr.split('/')[0], 10);
      } else {
        const d = new Date(endStr);
        if (!isNaN(d.getTime())) endMonth = d.getMonth() + 1;
      }

      if (startMonth >= 1 && startMonth <= 12 && endMonth >= 1 && endMonth <= 12) {
        return `${monthNames[startMonth - 1]}-${monthNames[endMonth - 1]}`;
      }
    }

    return 'Annual';
  }

  /**
   * Get fiscal year start year from period label and calendar year
   */
  getFiscalYearStartFromMonthAndYear(
    periodLabel: string,
    calendarYear: string,
    byFiscalYear: boolean = false,
    options: SmarTrackCompile,
    fiscalYearStartMonth: number
  ): string {
    let fiscalStartMonth = 7;
    if (byFiscalYear) {
      fiscalStartMonth = fiscalYearStartMonth;
    } else if (options?.StartDate) {
      const startDateStr = options.StartDate;
      const monthMatch = startDateStr.match(/^(\d{1,2})[\/\-]/) || startDateStr.match(/\-(\d{2})\-/);
      if (monthMatch) {
        fiscalStartMonth = parseInt(monthMatch[1], 10);
      }
    }

    const semiannualMap: Record<string, number> =
      byFiscalYear && options?.Trend === 'Semiannually'
        ? {
            'First Half': fiscalStartMonth,
            'Second Half': ((fiscalStartMonth + 5) % 12) + 1,
          }
        : {
            'First Half': 1,
            'Second Half': 7,
          };

    const year = parseInt(calendarYear, 10);

    if (periodLabel === calendarYear || /^\d{4}$/.test(periodLabel)) {
      return String(year);
    }

    let currentMonth: number;

    if (MONTH_MAP[periodLabel]) {
      currentMonth = MONTH_MAP[periodLabel];
    } else if (QUARTER_MAP[periodLabel]) {
      currentMonth = QUARTER_MAP[periodLabel];
    } else if (semiannualMap[periodLabel]) {
      currentMonth = semiannualMap[periodLabel];
    } else if (periodLabel.includes('-')) {
      const firstMonthStr = periodLabel.split('-')[0];
      if (MONTH_MAP[firstMonthStr]) {
        currentMonth = MONTH_MAP[firstMonthStr];
      } else {
        currentMonth = fiscalStartMonth;
      }
    } else {
      currentMonth = fiscalStartMonth;
    }

    const fiscalYear = currentMonth < fiscalStartMonth ? year - 1 : year;
    return String(fiscalYear);
  }

  /**
   * Calculate fiscal year range based on calendar year
   */
  calculateFiscalYearRange(calendarYear: number, options: SmarTrackCompile): string {
    if (options?.StartDate && options?.EndDate) {
      try {
        let startDate: Date;
        let endDate: Date;

        const startStr = options.StartDate;
        const endStr = options.EndDate;

        if (startStr.includes('/')) {
          const startParts = startStr.split('/');
          const endParts = endStr.split('/');

          if (startParts.length === 2) {
            const [startMonth, startYr] = startParts.map(Number);
            startDate = new Date(startYr, startMonth - 1, 1);
            const [endMonth, endYr] = endParts.map(Number);
            endDate = new Date(endYr, endMonth - 1, 1);
          } else {
            const [startMonth, startDay, startYr] = startParts.map(Number);
            startDate = new Date(startYr, startMonth - 1, startDay);
            const [endMonth, endDay, endYr] = endParts.map(Number);
            endDate = new Date(endYr, endMonth - 1, endDay);
          }
        } else {
          startDate = new Date(startStr);
          endDate = new Date(endStr);
        }

        const dateStartYear = startDate.getFullYear();
        const dateEndYear = endDate.getFullYear();

        if (dateStartYear === dateEndYear) {
          return `${calendarYear}`;
        }
      } catch (_e) {
        // Date parsing failed, use default fiscal year range
      }
    }

    return `${calendarYear}-${calendarYear + 1}`;
  }

  /**
   * Generate series identifier (OID)
   */
  getSeriesOid(indicator: DictTerm, facility: DictTerm): string {
    if (!indicator || !facility) {
      console.warn('Missing indicator or facility:', { indicator, facility });
      return 'unknown';
    }
    return 'val' + indicator.OID + '-' + facility.OID;
  }

  /**
   * Generate series identifier with year
   */
  getSeriesOidWithYear(indicator: DictTerm, facility: DictTerm, year: string): string {
    if (!indicator || !facility) {
      console.warn('Missing indicator or facility:', { indicator, facility });
      return 'unknown';
    }
    const safeyear = year ?? '';
    return 'val' + indicator.OID + '-' + facility.OID + (safeyear ? '-' + safeyear : '');
  }

  /**
   * Generate aggregated series identifier (for "All Facilities")
   */
  getSeriesOidAggregated(indicator: DictTerm, year: string): string {
    if (!indicator) {
      console.warn('Missing indicator:', { indicator });
      return 'unknown';
    }
    const safeYear = year ?? '';
    return 'val' + indicator.OID + (safeYear ? '-' + safeYear : '');
  }

  /**
   * Generate series name for display
   */
  getSeriesName(indicator: DictTerm, facility: DictTerm, options: SmarTrackCompile): string {
    const isCrosstabGraph = options?.CrossTab?.CrossTabVar?.OID && options?.Indicators?.length === 1;
    if (isCrosstabGraph) {
      return facility.Name;
    }
    const cleanIndicatorName = indicator.Name.replace(/-{1,2}\d{4}(-\d{4})?$/, '').trim();
    return cleanIndicatorName + ' (' + facility.Name + ')';
  }

  /**
   * Generate series name with year
   */
  getSeriesNameWithYear(
    indicator: DictTerm,
    facility: DictTerm,
    year: string,
    options: SmarTrackCompile,
    hasComparisonYear: boolean
  ): string {
    const isCrosstabGraph = options?.CrossTab?.CrossTabVar?.OID && options?.Indicators?.length === 1;

    const cleanIndicatorName = indicator.Name.replace(/-{1,2}\d{4}(-\d{4})?$/, '').trim();
    const baseName = isCrosstabGraph ? facility.Name : cleanIndicatorName + ' (' + facility.Name + ')';
    const safeYear = year ?? '';

    if (!safeYear) {
      return baseName;
    }

    const showAsFiscalYear = options?.ByFiscalYear || hasComparisonYear;

    if (showAsFiscalYear && !safeYear.includes('-')) {
      const calendarYear = parseInt(safeYear, 10);
      if (!isNaN(calendarYear)) {
        const fiscalYearRange = this.calculateFiscalYearRange(calendarYear, options);
        return baseName + ' -- ' + fiscalYearRange;
      }
    }

    return baseName + ' -- ' + safeYear;
  }

  /**
   * Generate aggregated series name (for "All Facilities")
   */
  getSeriesNameAggregated(
    indicator: DictTerm,
    year: string,
    options: SmarTrackCompile,
    hasComparisonYear: boolean
  ): string {
    const cleanIndicatorName = indicator.Name.replace(/-{1,2}\d{4}(-\d{4})?$/, '').trim();
    const baseName = cleanIndicatorName + ' (All Facilities)';
    const safeYear = year ?? '';

    if (!safeYear) {
      return baseName;
    }

    const showAsFiscalYear = options?.ByFiscalYear || hasComparisonYear;

    if (showAsFiscalYear && !safeYear.includes('-')) {
      const calendarYear = parseInt(safeYear, 10);
      if (!isNaN(calendarYear)) {
        const fiscalYearRange = this.calculateFiscalYearRange(calendarYear, options);
        return baseName + ' -- ' + fiscalYearRange;
      }
    }

    return baseName + ' -- ' + safeYear;
  }
}
