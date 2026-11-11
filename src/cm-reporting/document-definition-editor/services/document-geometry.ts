import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import { CUSTOM_ENVELOPE_SIZE, DEFAULT_ENVELOPE_SIZE, findEnvelopeSize } from './envelope-sizes';

/** Page geometry posted to the iframe with `rtd:setPage` (inches). */
export interface PageGeometry {
  widthIn: number;
  heightIn: number;
  margins: { top: number; bottom: number; left: number; right: number };
  landscape: boolean;
}

/** Label 5160, exactly as `ReporTrack.vb:29-42`. */
export const DEFAULT_LABEL: ReporTrackDocumentLabel = {
  Name: '5160',
  NumberAcross: 3,
  NumberDown: 10,
  PageSize: 'Letter (8.5 x 11 in)',
  ProductName: 'Avery Standard (Laser and Inkjet)',
  SideMargin: 0.19,
  TopMargin: 0.5,
  Type: 'Address',
  VerticalPitch: 1.0,
  Width: 2.63,
  Height: 1.0,
  HorizontalPitch: 2.75,
  IsCustom: false,
  IsDotMatrix: false,
};

/** The one label cell the editor shows (`MWord.vb:1958-1966`): margins T .5 L .25 R/B 0, page = label + .5 wide, + 1.0 high. */
export const labelPageGeometry = (label: ReporTrackDocumentLabel | null | undefined): PageGeometry => {
  const source = label ?? DEFAULT_LABEL;
  return {
    widthIn: (source.Width ?? 0) + 0.5,
    heightIn: (source.Height ?? 0) + 1.0,
    margins: { top: 0.5, bottom: 0, left: 0.25, right: 0 },
    landscape: false,
  };
};

/** Envelope page: Word's envelope of `DefaultSize` (`MWord.vb:1094-1099`, `:1343-1347`); custom uses the stored Width x Height. */
export const envelopePageGeometry = (size: string, height: number, width: number): PageGeometry => {
  const name = size || DEFAULT_ENVELOPE_SIZE;
  const row = findEnvelopeSize(name) ?? findEnvelopeSize(DEFAULT_ENVELOPE_SIZE);
  const isCustom = name === CUSTOM_ENVELOPE_SIZE;
  return {
    widthIn: isCustom ? width : (row?.longIn ?? 9.5),
    heightIn: isCustom ? height : (row?.shortIn ?? 4.125),
    // Margins are Word's envelope-insert defaults in legacy, not stored; these values are an approximation.
    margins: { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 },
    landscape: true,
  };
};

/** Label indicator "<Product> - <Label>" (`ReporTrack.vb:7066`, `:7077`). */
export const labelIndicator = (label: ReporTrackDocumentLabel | null | undefined): string =>
  label ? `${label.ProductName ?? ''} - ${label.Name ?? ''}` : '';

/** Envelope indicator "Envelope - <size>" (`ReporTrack.vb:7071`, `:7085`). */
export const envelopeIndicator = (size: string): string => `Envelope - ${size || DEFAULT_ENVELOPE_SIZE}`;
