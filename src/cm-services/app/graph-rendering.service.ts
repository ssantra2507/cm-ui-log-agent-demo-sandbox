import { Injectable } from '@angular/core';
import DxChart from 'devextreme/viz/chart';

/**
 * Service responsible for chart rendering utilities.
 * Handles color extraction, legend building, and chart type mapping.
 */
@Injectable({
  providedIn: 'root',
})
export class GraphRenderingService {
  extractColorsFromChart(chartInstance: DxChart | undefined): Map<string, string> {
    const seriesColorMap = new Map<string, string>();

    if (!chartInstance) {
      return seriesColorMap;
    }

    try {
      const allSeries = chartInstance.getAllSeries();

      allSeries.forEach((series: { name?: string; getColor: () => string }) => {
        const seriesName = series.name || '';
        const seriesColor = series.getColor();

        seriesColorMap.set(seriesName, seriesColor);
      });
    } catch (error) {
      console.warn('Could not extract colors from chart:', error);
    }

    return seriesColorMap;
  }

  buildLegendItems(seriesColorMap: Map<string, string>): { name: string; color: string }[] {
    const items: { name: string; color: string }[] = [];

    seriesColorMap.forEach((color, name) => {
      items.push({ name, color });
    });

    return items;
  }

  /**
   * Extract all series from chart including duplicates
   * Used specifically for legends modal to show all series entries
   * @param chartInstance - DevExtreme chart instance
   * @returns Array of all series with name and color (includes duplicates)
   */
  extractAllSeriesForLegends(chartInstance: DxChart): { name: string; color: string }[] {
    const allSeriesItems: { name: string; color: string }[] = [];

    if (!chartInstance) {
      return allSeriesItems;
    }

    try {
      const allSeries = chartInstance.getAllSeries();

      allSeries.forEach((series: { name?: string; getColor: () => string }) => {
        const seriesName = series.name || '';
        const seriesColor = series.getColor();

        allSeriesItems.push({ name: seriesName, color: seriesColor });
      });
    } catch (error) {
      console.warn('Could not extract all series from chart:', error);
    }

    return allSeriesItems;
  }

  mapChartType(key: string): string {
    switch (key) {
      case 'Area':
        return 'area';

      case 'Line':
        return 'line';

      case 'Bar':
        return 'bar';

      case 'Scatter':
        return 'scatter';

      case 'steparea':
        return 'stepArea';

      case 'stackedarea':
        return 'stackedArea';

      case 'stackedBar':
        return 'stackedBar';

      case 'pie':
        return 'pie';

      case 'doughnut':
        return 'doughnut';

      case 'Polar_Area':
        return 'Polar_Area';

      case 'Polar_Scatter':
        return 'Polar_Scatter';

      default:
        return 'bar';
    }
  }

  isPieChart(chartType: string): boolean {
    return chartType === 'pie' || chartType === 'doughnut';
  }

  isPolarChart(chartType: string): boolean {
    return chartType === 'Polar_Area' || chartType === 'Polar_Scatter';
  }

  isChartTypeDisabled(
    key: string,
    hasComparisonYear: boolean,
    indicatorCount: number,
    facilityCount: number = 0
  ): boolean {
    // Non-special chart types are never disabled
    if (key !== 'pie' && key !== 'doughnut' && key !== 'Polar_Area' && key !== 'Polar_Scatter') {
      return false;
    }

    // Pie and doughnut charts: disabled when multiple indicators, multiple facilities (crosstab/provider), or comparison year
    if (key === 'pie' || key === 'doughnut') {
      return hasComparisonYear || indicatorCount > 1 || facilityCount > 1;
    }

    // Polar charts: disabled when comparison year
    return hasComparisonYear;
  }
}
