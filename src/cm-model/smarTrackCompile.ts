import { SmarTrackCompileGINDInput } from 'projects/cm-midas-api/model/smarTrackCompileGINDInput';
import { DictTerm, PredefinedPeriods } from 'projects/cm-midas-api';

export interface WidgetIndicators {
  Indicator?: DictTerm;
}

export interface WidgetFacilities {
  Facility?: DictTerm;
}

/** SmarTrackCompile Interface */
export interface SmarTrackCompile extends SmarTrackCompileGINDInput {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  chartType?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  chartTheme?: string;
  chartTitle?: string;
  predefinedPeriod?: PredefinedPeriods;
  WidgetIndicators?: Array<WidgetIndicators>;
  WidgetFacilities?: Array<WidgetFacilities>;
}
