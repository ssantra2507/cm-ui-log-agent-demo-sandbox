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
    isCrosstabGraph: boolean,
    isProviderGraph: boolean,
    hasComparisonYear: boolean,
    indicatorCount: number
  ): boolean {
    if (isCrosstabGraph || isProviderGraph) {
      return key === 'pie' || key === 'doughnut' || key === 'Polar_Area' || key === 'Polar_Scatter';
    }

    if (key !== 'pie' && key !== 'doughnut' && key !== 'Polar_Area' && key !== 'Polar_Scatter') {
      return false;
    }

    if (key === 'pie' || key === 'doughnut') {
      return hasComparisonYear || indicatorCount > 1;
    }

    return hasComparisonYear;
  }
}
