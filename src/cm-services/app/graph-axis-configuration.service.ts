import { Injectable, ElementRef } from '@angular/core';
import DxChart from 'devextreme/viz/chart';
import { ArgumentAxis } from 'devextreme/viz/chart';
import { HorizontalAlignment } from 'devextreme/common';
import {
  EditAxisTabData,
  AxisTitleData,
} from '../../cm-reporting/indicator-landing/display-graph/edit-axis-modal/edit-axis-modal.component';
import { GRAPH_COLORS, GRAPH_FONTS } from '../../cm-reporting/indicator-landing/display-graph/graph.constants';

/**
 * Service responsible for managing axis configuration and styling for DevExtreme charts.
 * Handles axis titles, labels, fonts, text decorations, rotations, scaling, and interlacing strips.
 */
@Injectable({
  providedIn: 'root',
})
export class GraphAxisConfigurationService {
  /**
   * Build argument axis configuration object for DevExtreme chart
   */
  buildArgumentAxisConfig(
    axisData: EditAxisTabData,
    showLabels: boolean,
    xAxisMargin: { bottom: number },
    xGrid: boolean,
    emptyTitle: AxisTitleData
  ): Partial<ArgumentAxis> & { margin?: { bottom: number } } {
    const labelAngle = parseFloat(axisData.labelAngle) || 0;
    const overlappingBehavior = axisData.labelStaggered ? 'stagger' : labelAngle !== 0 ? 'rotate' : 'hide';

    const titleText = axisData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    const firstTitle = axisData.titles[0] || emptyTitle;

    return {
      title: titleText
        ? {
            text: titleText,
            alignment: firstTitle.alignment as HorizontalAlignment,
            font: {
              family: firstTitle.fontFamily || GRAPH_FONTS.FAMILY,
              size: this.resolveFontSize(firstTitle.fontSize),
              weight: firstTitle.bold ? 700 : this.resolveFontWeight(firstTitle.fontStyle),
              color: firstTitle.textColor || GRAPH_COLORS.TEXT_PRIMARY,
            },
          }
        : { text: '' },
      label: {
        visible: showLabels,
        rotationAngle: labelAngle,
        overlappingBehavior,
        wordWrap: 'none',
        font: {
          family: axisData.labelFontFamily || GRAPH_FONTS.FAMILY,
          size: this.resolveFontSize(axisData.labelFontSize),
          weight: axisData.labelBold ? 700 : this.resolveFontWeight(axisData.labelFontStyle),
          color: axisData.labelTextColor || GRAPH_COLORS.TEXT_SECONDARY,
        },
      },
      margin: xAxisMargin,
      grid: { visible: xGrid },
    };
  }

  /**
   * Apply axis settings to chart instance
   * Configures value axis (Y-axis) and argument axis (X-axis) titles, labels, scaling, and formatting
   */
  applyAxisSettings(
    chartInstance: DxChart,
    valueAxisData: EditAxisTabData,
    timeLineAxisData: EditAxisTabData,
    showXLabels: boolean,
    yInterlaced: boolean,
    xAxisMargin: { bottom: number },
    xGrid: boolean,
    emptyTitle: AxisTitleData,
    valueAxisTickInterval: number
  ): {
    verticalLabels: boolean;
    staggeredLabels: boolean;
    valueAxisTitleText: string;
    valueAxisTitleAlignment: string;
    valueAxisLabelFont: Record<string, string | number>;
    valueAxisLabelRotationAngle: number;
    valueAxisTickInterval: number;
    valueAxisStrips: { startValue: number; endValue: number; color: string }[];
    argumentAxisLabelRotationAngle: number;
    argumentAxisLabelDisplayMode: 'rotate' | 'stagger' | 'standard';
  } {
    const tLabelAngle = parseFloat(timeLineAxisData.labelAngle) || 0;
    const verticalLabels = tLabelAngle === 90;
    const staggeredLabels = timeLineAxisData.labelStaggered;

    // Configure Value Axis Title
    const vData = valueAxisData;
    const vTitleText = vData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    const vFirstTitle = vData.titles[0] || emptyTitle;

    if (chartInstance) {
      chartInstance.option('valueAxis[0].title', {
        text: vTitleText || undefined,
        alignment: vFirstTitle.alignment,
        font: {
          family: vFirstTitle.fontFamily || GRAPH_FONTS.FAMILY,
          size: this.resolveFontSize(vFirstTitle.fontSize),
          weight: vFirstTitle.bold ? 700 : this.resolveFontWeight(vFirstTitle.fontStyle),
          color: vFirstTitle.textColor || GRAPH_COLORS.TEXT_PRIMARY,
        },
      });
    }

    // Configure Value Axis Labels
    const labelAngle = parseFloat(vData.labelAngle) || 0;
    const valueAxisLabelFont = {
      family: vData.labelFontFamily,
      size: this.resolveFontSize(vData.labelFontSize),
      weight: vData.labelBold ? 700 : this.resolveFontWeight(vData.labelFontStyle),
      color: vData.labelTextColor || GRAPH_COLORS.TEXT_SECONDARY,
      style: vData.labelItalic ? 'italic' : 'normal',
    };

    // Configure Value Axis Scaling
    let updatedValueAxisTickInterval = valueAxisTickInterval;
    if (!vData.automaticScaling) {
      updatedValueAxisTickInterval = vData.scaleTickInterval !== '' ? parseFloat(vData.scaleTickInterval) || 1 : 1;

      if (chartInstance) {
        const visualRange: Record<string, number> = {};
        if (vData.scaleMinimum !== '') visualRange.startValue = parseFloat(vData.scaleMinimum);
        if (vData.scaleMaximum !== '') visualRange.endValue = parseFloat(vData.scaleMaximum);
        if (Object.keys(visualRange).length > 0) {
          chartInstance.option('valueAxis[0].visualRange', visualRange);
        }
      }
    } else {
      updatedValueAxisTickInterval = 1;
      if (chartInstance) {
        chartInstance.getValueAxis().visualRange({});
      }
    }

    // Build Y-axis interlacing strips
    const valueAxisStrips = yInterlaced ? this.buildYStrips(chartInstance, updatedValueAxisTickInterval) : [];

    // Configure Value Axis Format
    if (chartInstance) {
      const decimals = vData.scaleDecimals !== '' ? parseInt(vData.scaleDecimals, 10) : undefined;
      const formatType = vData.scaleFormat || 'number';

      if (formatType === 'percentage') {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'percent',
          precision: decimals,
        });
      } else if (formatType === 'currency') {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'currency',
          precision: decimals,
        });
      } else if (formatType === 'scientific') {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'exponential',
          precision: decimals,
        });
      } else if (decimals !== undefined) {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'fixedPoint',
          precision: decimals,
        });
      } else {
        chartInstance.option('valueAxis[0].label.format', undefined);
      }
    }

    // Configure Argument Axis
    if (chartInstance) {
      const tData = timeLineAxisData;
      const tAxisLabelAngle = parseFloat(tData.labelAngle) || 0;

      const argumentAxisLabelRotationAngle = tAxisLabelAngle;
      const argumentAxisLabelDisplayMode = tData.labelStaggered
        ? 'stagger'
        : tAxisLabelAngle !== 0
        ? 'rotate'
        : 'standard';

      chartInstance.option(
        'argumentAxis',
        this.buildArgumentAxisConfig(tData, showXLabels, xAxisMargin, xGrid, emptyTitle)
      );
      chartInstance.render();

      return {
        verticalLabels,
        staggeredLabels,
        valueAxisTitleText: vTitleText,
        valueAxisTitleAlignment: vFirstTitle.alignment,
        valueAxisLabelFont,
        valueAxisLabelRotationAngle: labelAngle,
        valueAxisTickInterval: updatedValueAxisTickInterval,
        valueAxisStrips,
        argumentAxisLabelRotationAngle,
        argumentAxisLabelDisplayMode,
      };
    }

    return {
      verticalLabels,
      staggeredLabels,
      valueAxisTitleText: vTitleText,
      valueAxisTitleAlignment: vFirstTitle.alignment,
      valueAxisLabelFont,
      valueAxisLabelRotationAngle: labelAngle,
      valueAxisTickInterval: updatedValueAxisTickInterval,
      valueAxisStrips,
      argumentAxisLabelRotationAngle: 0,
      argumentAxisLabelDisplayMode: 'standard' as 'rotate' | 'stagger' | 'standard',
    };
  }

  /**
   * Apply text decorations (underline, strikeout, italic) to axis titles and labels via SVG manipulation
   * DevExtreme doesn't support all text decorations natively, so we manipulate the SVG DOM directly
   */
  applyAxisTextDecoration(
    elementRef: ElementRef,
    valueAxisData: EditAxisTabData,
    timeLineAxisData: EditAxisTabData
  ): void {
    const chartEl = elementRef.nativeElement.querySelector('dx-chart');
    if (!chartEl) return;

    // Apply Value Axis Title Decorations
    const vTitle = valueAxisData.titles[0];
    const vTitleText = valueAxisData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    if (vTitle && vTitleText) {
      const vDecoration = this.resolveTextDecoration(vTitle);
      chartEl.querySelectorAll('.dxc-val-title text, .dxc-val-title tspan').forEach((el: SVGElement) => {
        el.setAttribute('text-decoration', vDecoration);
        el.setAttribute('font-weight', vTitle.bold ? '700' : '400');
        el.setAttribute('font-style', vTitle.italic ? 'italic' : 'normal');
        el.setAttribute('fill', vTitle.textColor || GRAPH_COLORS.TEXT_PRIMARY);
        el.setAttribute('font-family', vTitle.fontFamily || GRAPH_FONTS.FAMILY);
        el.setAttribute('font-size', String(this.resolveFontSize(vTitle.fontSize)));
      });
    }

    // Apply Argument Axis Title Decorations
    const tTitle = timeLineAxisData.titles[0];
    const tTitleText = timeLineAxisData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    if (tTitle && tTitleText) {
      const tDecoration = this.resolveTextDecoration(tTitle);
      chartEl.querySelectorAll('.dxc-arg-title text, .dxc-arg-title tspan').forEach((el: SVGElement) => {
        el.setAttribute('text-decoration', tDecoration);
        el.setAttribute('font-weight', tTitle.bold ? '700' : '400');
        el.setAttribute('font-style', tTitle.italic ? 'italic' : 'normal');
        el.setAttribute('fill', tTitle.textColor || GRAPH_COLORS.TEXT_PRIMARY);
        el.setAttribute('font-family', tTitle.fontFamily || GRAPH_FONTS.FAMILY);
        el.setAttribute('font-size', String(this.resolveFontSize(tTitle.fontSize)));
      });
    }

    // Apply Value Axis Label Decorations
    const valTitleEls = new Set(chartEl.querySelectorAll('.dxc-val-title text, .dxc-val-title tspan'));
    const vLabelEls: SVGTextElement[] = [];
    chartEl.querySelectorAll('.dxc-val-elements text, .dxc-val-elements tspan').forEach((el: SVGTextElement) => {
      if (!valTitleEls.has(el)) {
        vLabelEls.push(el);
      }
    });

    const vLabelDec = this.resolveLabelTextDecoration(valueAxisData);
    const vLabelItalic = valueAxisData.labelItalic;
    if (vLabelDec !== 'none' || vLabelItalic) {
      vLabelEls.forEach((el) => {
        if (vLabelDec !== 'none') el.setAttribute('text-decoration', vLabelDec);
        if (vLabelItalic) el.setAttribute('font-style', 'italic');
      });
    }

    // Apply Y-axis label rotation via SVG transform (DevExtreme ignores rotationAngle on valueAxis)
    // Negate the angle so labels rotate inward (counter-clockwise) rather than outward.
    // Only <text> elements support the transform attribute (tspans do not), and we strip any
    // prior rotate() before re-applying so repeated redraws (e.g. font-size changes) don't
    // accumulate rotations and lose the vertical orientation.
    const vAngle = parseFloat(valueAxisData.labelAngle) || 0;
    vLabelEls
      .filter((el) => el.tagName.toLowerCase() === 'text')
      .forEach((el) => {
        const existing = (el.getAttribute('transform') || '').replace(/rotate\([^)]*\)/g, '').trim();
        if (vAngle === 0) {
          if (existing) {
            el.setAttribute('transform', existing);
          } else {
            el.removeAttribute('transform');
          }
          return;
        }
        const bbox = el.getBBox();
        const cx = bbox.x + bbox.width / 2;
        const cy = bbox.y + bbox.height / 2;
        el.setAttribute('transform', `${existing} rotate(${-vAngle}, ${cx}, ${cy})`.trim());
      });

    // Apply Y-axis label staggering (offset alternate labels horizontally)
    if (vLabelEls.length > 1) {
      vLabelEls.forEach((el, idx) => {
        const baseX = this.getBaseAttribute(el, 'data-dx-base-x', 'x');
        if (valueAxisData.labelStaggered && idx % 2 === 1) {
          el.setAttribute('x', String((parseFloat(baseX) || 0) - 20));
        } else if (baseX !== '') {
          el.setAttribute('x', baseX);
        }
      });
    }

    // Apply X-axis label font styling and text decoration
    const tLabelDec = this.resolveLabelTextDecoration(timeLineAxisData);
    const tLabelItalic = timeLineAxisData.labelItalic;
    if (tLabelDec !== 'none' || tLabelItalic) {
      const argTitleEls = new Set(chartEl.querySelectorAll('.dxc-arg-title text, .dxc-arg-title tspan'));
      chartEl.querySelectorAll('.dxc-arg-elements text, .dxc-arg-elements tspan').forEach((el: SVGElement) => {
        if (!argTitleEls.has(el)) {
          if (tLabelDec !== 'none') el.setAttribute('text-decoration', tLabelDec);
          if (tLabelItalic) el.setAttribute('font-style', 'italic');
        }
      });
    }
  }

  /**
   * Return DevExtreme's original value for an attribute, caching it in a data-* attribute the first
   * time so repeated applies don't compound our own injected mutations. DevExtreme reuses the same
   * SVG elements across re-renders and leaves our injected transform/x in place, so the value present
   * before our first mutation is the authoritative base to rebuild from.
   */
  private getBaseAttribute(el: SVGElement, cacheAttr: string, attr: string): string {
    const cached = el.getAttribute(cacheAttr);
    if (cached !== null) {
      return cached;
    }
    const base = el.getAttribute(attr) || '';
    el.setAttribute(cacheAttr, base);
    return base;
  }

  private resolveTextDecoration(title: AxisTitleData): string {
    if (!title) return 'none';
    const parts: string[] = [];
    if (title.underline) parts.push('underline');
    if (title.strikeout) parts.push('line-through');
    return parts.length > 0 ? parts.join(' ') : 'none';
  }

  private resolveLabelTextDecoration(data: EditAxisTabData): string {
    const parts: string[] = [];
    if (data.labelUnderline) parts.push('underline');
    if (data.labelStrikeout) parts.push('line-through');
    return parts.length > 0 ? parts.join(' ') : 'none';
  }

  private resolveFontSize(size: string): number {
    return parseFloat(size) || 12;
  }

  private resolveFontWeight(fontStyle: string): number {
    return fontStyle === 'bold' || fontStyle === 'boldItalic' ? 700 : 400;
  }

  updateXAxisBottomMargin(
    chartData: Array<{ label?: string | number | Date }>,
    timeLineAxisData: EditAxisTabData
  ): { bottom: number } {
    const labels = chartData?.map((d) => String(d?.label || '')).filter(Boolean) ?? [];
    const longest: number = labels.reduce((m, s) => Math.max(m, s.length), 0);

    const labelAngle = parseFloat(timeLineAxisData.labelAngle) || 0;
    const staggered = timeLineAxisData.labelStaggered;
    let bottom = 20;

    if (labelAngle === 90) {
      bottom = Math.min(200, Math.max(60, 8 * Math.log2(longest + 3) * 7));
    } else if (labelAngle === 45) {
      bottom = Math.min(150, Math.max(50, 6 * Math.log2(longest + 3) * 7));
    } else if (staggered) {
      bottom = 40;
    } else {
      bottom = 20;
    }

    return { bottom };
  }

  buildYStrips(
    chartInstance: DxChart,
    valueAxisTickInterval: number
  ): { startValue: number; endValue: number; color: string }[] {
    const vAxis = chartInstance?.getValueAxis();
    if (!vAxis) return [];

    const range = vAxis.visualRange() ?? {};
    const start = typeof range.startValue === 'number' ? range.startValue : 0;
    const end = typeof range.endValue === 'number' ? range.endValue : 0;

    if (end <= start) return [];

    const step = valueAxisTickInterval > 0 ? valueAxisTickInterval : (end - start) / 10;
    const strips: { startValue: number; endValue: number; color: string }[] = [];
    let currentPos = Math.floor(start / step) * step;
    let shouldPaint = false;

    while (currentPos < end) {
      if (shouldPaint) {
        strips.push({
          startValue: currentPos,
          endValue: Math.min(currentPos + step, end),
          color: 'rgba(198, 198, 198, 1)',
        });
      }
      shouldPaint = !shouldPaint;
      currentPos += step;
    }

    return strips;
  }
}
