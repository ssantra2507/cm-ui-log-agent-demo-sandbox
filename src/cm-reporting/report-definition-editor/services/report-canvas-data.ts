import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';

/**
 * Report Definition canvas — the legacy value domains (Phase 0 spikes 0.1 and 0.2).
 *
 * Every map below is read from legacy source, never from the React prototype, and cites where. **Numbering is
 * the contract**: the modern `ServerClasses.ReporTrack_ReportItem` declares `Type`, `ExcelDataType`,
 * `GroupTotalType`, `OrderBy` and `FontStyle` as `Integer` (`Midas.Models/Server/ServerClasses.vb:5992+`), so
 * they travel as numbers even though the WebAPI registers a global `StringEnumConverter` (`Startup.cs:89`) —
 * the converter only touches enum-typed members. A member's value here must never be renumbered.
 *
 * Legacy paths are relative to `grc-cm-application-midasplus`; IRIS paths to `grc-cm-database-iris/src`.
 */

// ---------------------------------------------------------------------------------------------------------------
// Spike 0.1 — units
// ---------------------------------------------------------------------------------------------------------------

/**
 * Every persisted geometry value (`ReportItem.X` / `Y` / `Width`, `Report.PageWidth` / `PageLength`, the four
 * margins) is **inches**, not pixels and not page units — `SQLReporting/ReportItemPanel.vb:150-151` ("report field
 * object uses units of inches instead of pixels"), IRIS `cls/MidasPlus/ReporTrack/Report.cls:82-86`
 * ("units=fractional inches"). Item positions are snapped to 1/16" on every add (`Reporting/ServerCall.vb:349-358`
 * `Normalize`, `GRID_SIZE = 1/16`; `Reporting/ReportItem.vb:306`).
 */
export const LEGACY_GRID_INCHES = 1 / 16;

/**
 * The CSS reference pixel density. Legacy converts with the design surface's own `Graphics.DpiX` / `DpiY`
 * (`SQLReporting/ReporTrack.vb:4751-4753`) — never a fixed constant — so any fixed web density is a choice, and
 * 96 is the one the browser itself uses for `1in`. The React prototype's `PAGE_WIDTH_PX = 765` implies 90
 * (765 / 8.5); that is a presentation choice with no persistence meaning. The canvas passes its density
 * explicitly so the choice lives in one place.
 */
export const CSS_PX_PER_INCH = 96;

/** VB `CInt` — round half to EVEN (banker's rounding), not JavaScript's round-half-up. */
const vbCInt = (value: number): number => {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction === 0.5) {
    return floor % 2 === 0 ? floor : floor + 1;
  }
  return Math.round(value);
};

/**
 * Legacy `Normalize` (`Reporting/ServerCall.vb:349-358`), ported literally: only when `v Mod (1/16) > 0` does it
 * snap, via `CType(v / GRID, Integer) × GRID` — `CType` to Integer is banker's rounding, so an exact half-step
 * rounds to the EVEN sixteenth. A negative value has a non-positive `Mod` and is returned unchanged, as in legacy.
 */
export const normalizeInches = (inches: number): number => {
  if (!Number.isFinite(inches)) {
    return 0;
  }
  if (inches % LEGACY_GRID_INCHES > 0) {
    return vbCInt(inches / LEGACY_GRID_INCHES) * LEGACY_GRID_INCHES;
  }
  return inches;
};

/**
 * Inches → canvas pixels (`ReporTrack.vb:4751` `px = inches × DpiX`, scroll offset excluded — the web canvas
 * owns its own scroll container). NOT normalized: a value read from the server is displayed exactly as stored.
 */
export const inchesToPx = (inches: number, pxPerInch: number = CSS_PX_PER_INCH): number =>
  (Number.isFinite(inches) ? inches : 0) * pxPerInch;

/**
 * Canvas pixels → inches, normalized to 1/16" exactly as legacy does on every drag/resize/place
 * (`ReportItemPanel.vb:104-107`, `:144-155`; `ReporTrack.vb:6781-6785`). This is the only direction that writes a
 * persisted value, so it is the only one that snaps.
 */
export const pxToInches = (px: number, pxPerInch: number = CSS_PX_PER_INCH): number =>
  normalizeInches((Number.isFinite(px) ? px : 0) / pxPerInch);

/**
 * `HorizontalFieldPadding` is an Integer count of **1/16ths of an inch** (`Reporting/ReporTrackReport.vb:70`,
 * always used as `/16` at `:187`), range 1-16 in legacy's spinner (`SQLReporting/PageLayout.vb:394-399`).
 */
export const horizontalPaddingToInches = (sixteenths: number): number => (sixteenths ?? 0) / 16;

/**
 * Legacy minimum width for a click-placed item (`ReporTrack.vb:6784`). Widths below it are legal on load and
 * are echoed unchanged; the constant only bounds what the canvas itself creates.
 */
export const MIN_PLACED_ITEM_WIDTH_INCHES = 0.5;

// ---------------------------------------------------------------------------------------------------------------
// Spike 0.2 — enum maps (by NUMBER)
// ---------------------------------------------------------------------------------------------------------------

/**
 * `ReporTrack_ReportItemType` (`Globals/ServerClasses.vb:13439-13470`; stored in Cache by number, append-only).
 * **The special-field kind is carried HERE, not in `SpecialFormatCode`** — see `SPECIAL_FORMAT_CODES`.
 */
export enum ReportItemType {
  SqlDataField = 0,
  FormulaField = 1,
  Section = 2,
  Label = 3,
  SpecialFieldGroupedValue = 4,
  SpecialFieldPageNumber = 5,
  SpecialFieldPageTotal = 6,
  SpecialFieldPageNofM = 7,
  SpecialFieldReportTitle = 8,
  /** Legacy member; rendered as First Last (`Reporting/Report_ReporTrack.vb:1153`). Never created, only echoed. */
  SpecialFieldReportUser = 9,
  SpecialFieldPrintDate = 10,
  SpecialFieldPrintTime = 11,
  SpecialFieldPrintDateTime = 12,
  SpecialFieldSelectionCriteria = 13,
  SpecialFieldTracer = 14,
  FreeText = 15,
  /** Document-only (R-4 — page breaks belong to the Document spec). Echoed, never authored here. */
  PageBreak = 16,
  SpecialFieldConfidentialityStatement = 17,
  SpecialFieldReportUserFL = 18,
  SpecialFieldReportUserFML = 19,
  SpecialFieldReportUserF = 20,
  SpecialFieldReportUserLFM = 21,
  SpecialFieldReportUserL = 22,
  SpecialFieldReportUserM = 23,
  SpecialFieldReportUserS = 24,
  SpecialFieldReportUserLF = 25,
  /** Word documents only — hidden in a report (`ReporTrack.vb:2343`, `:7527`). */
  SpecialFieldUserPrompt = 26,
  SpecialFieldCptNotice = 27,
}

/**
 * `ReporTrack_ExcelDataType` (`ServerClasses.vb:13390-13396`). Legacy's combo offers only the first four —
 * `Numeric` is commented out (`SQLReporting/ReportItemProperties.vb:1846-1850`) — and it is editable only for
 * non-label items in Tabular Details (`ReporTrack.vb:5930`). A stored `Numeric` is echoed, never offered.
 * The React prototype's 6-value string union (`auto|text|number|date|currency|percentage`) maps onto none of it.
 */
export enum ExcelDataType {
  General = 0,
  Text = 1,
  ExcelDate = 2,
  Time = 3,
  Numeric = 4,
}

/**
 * `ReporTrack_GroupTotalType` (`ServerClasses.vb:13398-13406`). Numeric fields may take any non-None value;
 * Date/Moment/String fields only Count / DistinctCount (`ReportItemProperties.vb:1944-1964`). Defaults to Count
 * for a field dropped into Grand Total or a group band (`ReporTrack.vb:4309`); editable only outside Details /
 * Page Header / Page Footer (`:5932`).
 */
export enum GroupTotalType {
  None = 0,
  Average = 1,
  Count = 2,
  DistinctCount = 3,
  Max = 4,
  Min = 5,
  Sum = 6,
}

/**
 * `ReporTrack_OrderType` for `ReportItem.OrderBy` (`ServerClasses.vb:13426-13430`). `OrderPrecedence` is the
 * 0-based position in the Order By list, 0 = outermost (`ReporTrack.vb:2714`, `:5124`; server builds
 * `OrderBy(precedence)` in ascending order, `mac/mmReporTrackCSQL.MAC:471`). Only `--… (Footer)` group-section
 * items drive the SQL, and the server emits ASC for 1 and DESC for anything else (`:467-471`).
 */
export enum OrderType {
  None = 0,
  Ascending = 1,
  Descending = 2,
}

/**
 * `ReporTrack_ReportType` for `Report.ReportStyle` (`ServerClasses.vb:13472-13479`). **This is the Report vs
 * Document discriminator**: this editor owns 0 and 1 only (legacy's PageLayout offers exactly those two,
 * `PageLayout.vb:364`, `:1287`); 2-5 are the Document editor's (out of scope, 17.18).
 */
export enum ReportStyle {
  Tabular = 0,
  Worksheet = 1,
  WordDocument = 2,
  WordEnvelope = 3,
  WordLabels = 4,
  WordListing = 5,
}

/** True for the two styles this editor owns. */
export const isReportStyle = (style: number): boolean =>
  style === ReportStyle.Tabular || style === ReportStyle.Worksheet;

/**
 * `FontStyle` / `LabelFontStyle` / `DataFontStyle` are `System.Drawing.FontStyle` **bit flags** — written from a
 * `Font` (`Reporting/ServerCall.vb:886`, report level `:1202`, `:1212`) and read back by bit-testing
 * (`:1388-1396`). The numbers are the .NET framework's; the repo does not declare them.
 */
export enum FontStyleFlag {
  Regular = 0,
  Bold = 1,
  Italic = 2,
  Underline = 4,
  Strikeout = 8,
}

/** True when `flag` is set on a stored `FontStyle` integer (a bit-flag value domain — bitwise is the contract). */
// eslint-disable-next-line no-bitwise
export const hasFontStyle = (style: number, flag: FontStyleFlag): boolean => ((style ?? 0) & flag) === flag;

/**
 * `FontColor` / `LabelFontColor` / `DataFontColor` are signed 32-bit ARGB integers (`Color.ToArgb`,
 * `ReportItemProperties.vb:2819`; `Color.FromArgb` on read, `ReporTrack.vb:4758`). Default opaque black
 * (`Reporting/ReportItem.vb:30`). Any ARGB value is legal — never snap one to a named palette (D-33).
 */
export const ARGB_BLACK = -16777216;

/** ARGB integer → `#rrggbb` for display only. Alpha is dropped because CSS colour inputs cannot carry it. */
export const argbToHex = (argb: number): string => {
  // eslint-disable-next-line no-bitwise
  const rgb = (argb ?? ARGB_BLACK) & 0xffffff;
  return `#${rgb.toString(16).padStart(6, '0')}`;
};

// ---------------------------------------------------------------------------------------------------------------
// Spike 0.2 — string literals
// ---------------------------------------------------------------------------------------------------------------

/**
 * The four fixed band literals, exactly as legacy writes them on a new report
 * (`Reporting/ReporTrackReport.vb:114-121`; server `mac/mmReporTrackConvert.MAC:158-179`). Each band is a
 * `ReportItem` of `Type = Section`; every other item points at its band through `ContainerReportItemOID`
 * (`ServerCall.vb:1176-1177`, `:1307-1309`).
 */
export const SectionName = {
  PageHeader: 'Page Header',
  Details: 'Details',
  GrandTotal: 'Grand Total',
  PageFooter: 'Page Footer',
} as const;

/** One of the four fixed band literals. */
export type FixedSectionName = (typeof SectionName)[keyof typeof SectionName];

/**
 * A sort-created group band is named `"--" & <sort field DisplayName> & " (Footer)"` (`ReporTrack.vb:5122`,
 * `SQLReporting/OrderBy.vb:500`) — this is the literal §0a R-9's "sorting creates a section" produces.
 */
export const groupSectionName = (sortFieldDisplayName: string): string => `--${sortFieldDisplayName ?? ''} (Footer)`;

/** True for a `--… (Footer)` group band. */
export const isGroupSectionName = (name: string): boolean =>
  !!name && name.startsWith('--') && name.endsWith(' (Footer)');

/** The sort field's display name back out of a group band name (`ReporTrack.vb:8214`: `Substring(2, len − 11)`). */
export const groupSectionFieldName = (name: string): string =>
  isGroupSectionName(name) ? name.substring(2, name.length - ' (Footer)'.length) : '';

/**
 * `Justification` — legacy writes `StringAlignment.ToString` (`ServerCall.vb:888`) but IRIS stores
 * `%String(MAXLEN = 1, TRUNCATE = 1)` (`cls/MidasPlus/ReporTrack/ReportItem.cls:56`), so the persisted value is
 * the first letter. New items default to Near (`ReportItem.vb:93`).
 */
export const Justification = {
  Left: 'N',
  Center: 'C',
  Right: 'F',
} as const;

/** The three persisted justification letters. */
export type JustificationCode = (typeof Justification)[keyof typeof Justification];

/**
 * Stored justification → the canvas's alignment. Legacy reads `N`/`Near`, `C`/`Center`, `F`/`Far`
 * (`ServerCall.vb:1416-1423`) and treats anything else — including the `L`/`R` that old converted reports carry
 * (`mac/mmReporTrackConvert.MAC:525`, `:609`, `:734`) — as Near. The stored value itself is always echoed; this
 * only decides how it is DRAWN.
 */
export const toAlignment = (stored: string): 'left' | 'center' | 'right' => {
  const value = (stored ?? '').trim().toUpperCase();
  if (value === 'C' || value === 'CENTER') {
    return 'center';
  }
  if (value === 'F' || value === 'FAR') {
    return 'right';
  }
  return 'left';
};

/**
 * `ReporTrack_DataSource.JoinType` — `"equi"` is an inner join and is the default (`Reporting/DataSource.vb:33`;
 * IRIS `DataSource.cls:25`); `""` is the outer (`+`) join. At most one source is outer — toggling one resets the
 * rest to `"equi"` (`ReporTrack.vb:5358-5368`); the server treats anything other than `"equi"` as OUTER JOIN
 * (`mac/mmReporTrackCSQL.MAC:1005`).
 */
export const JoinType = {
  Inner: 'equi',
  Outer: '',
} as const;

/**
 * `SpecialFormatCode` — only three values are ever written (`ReporTrack.vb:6467-6475`, `:6496`), all date/time
 * formats; every other item carries `""`. The special field's KIND is `ReportItem.Type`, not this code.
 */
export const SPECIAL_FORMAT_CODES: Readonly<Partial<Record<ReportItemType, string>>> = {
  [ReportItemType.SpecialFieldPrintDate]: 'M/d/yyyy',
  [ReportItemType.SpecialFieldPrintTime]: 'hhmm',
  [ReportItemType.SpecialFieldPrintDateTime]: 'M/d/yyyy hhmm',
};

/** Where a special field may be placed — §0a R-12's band-scoped menu (`ReporTrack.vb:6800-6809`). */
export type SpecialFieldScope = 'pageHeaderFooter' | 'groupBand' | 'anyFreeBand';

/** One entry of the in-canvas "Add field → Special fields" menu. */
export interface SpecialFieldOption {
  type: ReportItemType;
  /** Legacy menu text (`ReporTrack.vb:2244-2301`); the text → Type map is at `:6434-6481`. */
  text: string;
  scope: SpecialFieldScope;
}

/**
 * The special-fields vocabulary in legacy's menu order (`ReporTrack.vb:2180`). Tabular Details takes none of
 * them — the toolbar button is disabled there (`:5963-5964`). `SpecialFieldUserPrompt` is Word-only and absent.
 */
export const SPECIAL_FIELD_OPTIONS: readonly SpecialFieldOption[] = [
  { type: ReportItemType.SpecialFieldConfidentialityStatement, text: 'Confidentiality Statement', scope: 'pageHeaderFooter' },
  { type: ReportItemType.SpecialFieldCptNotice, text: 'CPT Notice', scope: 'pageHeaderFooter' },
  { type: ReportItemType.SpecialFieldGroupedValue, text: 'Grouped Value', scope: 'groupBand' },
  { type: ReportItemType.SpecialFieldPageNumber, text: 'Page Number', scope: 'pageHeaderFooter' },
  { type: ReportItemType.SpecialFieldPageTotal, text: 'Page Total', scope: 'pageHeaderFooter' },
  { type: ReportItemType.SpecialFieldPageNofM, text: 'Page N of M', scope: 'pageHeaderFooter' },
  { type: ReportItemType.SpecialFieldReportTitle, text: 'Report Title', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldPrintDate, text: 'Print Date', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldPrintTime, text: 'Print Time', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldPrintDateTime, text: 'Print Date/Time', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldSelectionCriteria, text: 'Selection Criteria', scope: 'pageHeaderFooter' },
  { type: ReportItemType.SpecialFieldTracer, text: 'Tracer', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserFL, text: 'Report User - First Last', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserFML, text: 'Report User - First Middle Last', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserF, text: 'Report User - First Name', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserLF, text: 'Report User - Last First', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserLFM, text: 'Report User - Last First Middle', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserL, text: 'Report User - Last Name', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserM, text: 'Report User - Middle Name', scope: 'anyFreeBand' },
  { type: ReportItemType.SpecialFieldReportUserS, text: 'Report User - Suffix', scope: 'anyFreeBand' },
];

/**
 * The special fields a band may take. `sectionName` is the band's literal; `isTabularDetails` is true only for
 * the Details band of a Tabular report, which takes none (`ReporTrack.vb:5960-5964`).
 */
export const specialFieldsForBand = (sectionName: string, isTabularDetails: boolean): SpecialFieldOption[] => {
  if (isTabularDetails) {
    return [];
  }
  const isPageBand = sectionName === SectionName.PageHeader || sectionName === SectionName.PageFooter;
  const isGroupBand = isGroupSectionName(sectionName);
  return SPECIAL_FIELD_OPTIONS.filter(
    (option) =>
      option.scope === 'anyFreeBand' ||
      (option.scope === 'pageHeaderFooter' && isPageBand) ||
      (option.scope === 'groupBand' && isGroupBand)
  );
};

/**
 * Placement mode per band. Fixed (column) placement is legacy's rule for **Tabular + Details only**
 * (`ReporTrack.vb:5960-5961`, `:6529-6530`, `:7505-7506`); every other band — Grand Total and group bands
 * included — is free-form, where `Y` matters. §3.4 C-4 reads Grand Total as tabular from the captures; legacy
 * does not, so C-4 stays open and this function encodes legacy.
 */
export const isColumnPlacement = (reportStyle: number, sectionName: string): boolean =>
  reportStyle === ReportStyle.Tabular && sectionName === SectionName.Details;

// ---------------------------------------------------------------------------------------------------------------
// New-report skeleton
// ---------------------------------------------------------------------------------------------------------------

/** The four band items a new report is created with, in legacy's order (`ReporTrackReport.vb:110-125`). */
const newSectionItem = (sectionName: FixedSectionName): ReporTrackReportItem => ({
  OID: 0,
  Type: ReportItemType.Section,
  SectionName: sectionName,
  DisplayName: '',
  Visible: true,
  X: 0,
  Y: 0,
  Width: 0,
  Justification: Justification.Left,
  ExcelDataType: ExcelDataType.General,
  SpecialFormatCode: '',
  // Legacy `ReportItem.vb:91` default; legacy's GetFont throws on a 0 size (`ServerCall.vb:1388`).
  Font: 'Courier New',
  FontSize: 10,
  FontColor: ARGB_BLACK,
  FontStyle: FontStyleFlag.Regular,
  OrderBy: OrderType.None,
  OrderPrecedence: 0,
  GroupTotalType: GroupTotalType.None,
  AssociatedReportItemOID: 0,
  ContainerReportItemOID: 0,
  FormulaOID: 0,
  SourceData: [],
  RightClickCode: '',
  RightClickSourceSchemaTable: '',
});

/**
 * A never-saved Report definition, carrying **legacy's own client defaults** — `Reporting/ReporTrackReport.vb`
 * `New()` and field initialisers (`:10-125`): Letter 8.5 × 11 portrait, margins T/B 0.5" and L/R 0.25", line
 * spacing 1, field padding 1/16", Courier New 10 regular for both fonts in black, HTML header/footer colours -1,
 * Tabular, and the four band sections. The IRIS class defaults differ (1.0" margins, 9.75pt —
 * `cls/MidasPlus/ReporTrack/Report.cls:22`, `:47`, `:62-71`); legacy always sends explicit values, so a new
 * report must too or it would save with Cache's defaults instead of the client's.
 *
 * `HTMLTabularCellBorders` / `HTMLWSRecordDivider` default to the enum members `All` / `Line`
 * (`ReporTrackReport.vb:23`, `:29`); their numeric values are not established by this pass, so they are left
 * unset and Cache supplies its own default — recorded as an open item, not guessed.
 */
export const newReportSkeleton = (name: string): ReporTrackReport => ({
  OID: 0,
  Name: name,
  FriendlyName: '',
  Tracer: '',
  Comments: '',
  ReportStyle: ReportStyle.Tabular,
  PageWidth: 8.5,
  PageLength: 11,
  Landscape: false,
  MarginTop: 0.5,
  MarginBottom: 0.5,
  MarginLeft: 0.25,
  MarginRight: 0.25,
  LineSpacing: 1,
  HorizontalFieldPadding: 1,
  DataFont: 'Courier New',
  DataFontSize: 10,
  DataFontStyle: FontStyleFlag.Regular,
  DataFontColor: ARGB_BLACK,
  LabelFont: 'Courier New',
  LabelFontSize: 10,
  LabelFontStyle: FontStyleFlag.Regular,
  LabelFontColor: ARGB_BLACK,
  HTMLTabularHeaderColor: -1,
  HTMLTabularFooterColor: -1,
  PreserveManualLinking: false,
  // 0 ⇒ no limit (`ReporTrackReport.vb:57`).
  PreviewSampleSize: 0,
  SuppressDetails: false,
  IsProtected: false,
  ProtectPassword: '',
  SeekerSaveDocWithChecklist: false,
  AssociatedViewName: '',
  DataSources: [],
  LinkInfo: [],
  Parameters: [],
  ReportItems: [
    newSectionItem(SectionName.PageHeader),
    newSectionItem(SectionName.Details),
    newSectionItem(SectionName.GrandTotal),
    newSectionItem(SectionName.PageFooter),
  ],
  LockID: 0,
});
