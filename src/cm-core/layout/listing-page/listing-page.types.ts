/**
 * Public types for `cm-listing-page` (spec-01 §4).
 *
 * Presentation only — nothing in here knows about an API, a permission or a pill.
 */

/** Alloy's own tag severities (`sympl-tag.d.ts`) — there is no `neutral`. */
export type ListingTagSeverity = 'primary' | 'info' | 'success' | 'warning' | 'draft' | 'new' | 'critical';

export interface ListingColumn {
  field: string;
  header: string;
  /** how the cell renders */
  type?: 'text' | 'date' | 'link' | 'status-tag' | 'template';
  width?: string; // '52%' | '48px'
  sortable?: boolean; // default true
  dataType?: 'string' | 'number' | 'date';
  /** row-dependent display text; overrides field lookup */
  value?: (row: unknown) => string;
  /** leading icon for a text cell */
  icon?: string;
  /** for type: 'status-tag' — maps a cell value to a sympl-tag severity */
  tagSeverity?: (value: unknown, row: unknown) => ListingTagSeverity;
  /** for type: 'status-tag' — plain text shown instead of a tag when the value is blank (default: empty cell) */
  emptyText?: string;
  /** projected template name for type: 'template' */
  templateName?: string;
}

export interface ListingSearch {
  label: string;
  placeholder?: string;
  value?: string;
  debounceMs?: number; // default 300
}

export interface ListingAction {
  id: string;
  text: string;
  icon?: string;
  /** button chrome */
  variant?: 'primary' | 'secondary' | 'tertiary' | 'link'; // default 'tertiary'
  /** 'toolbar' = the row above the grid; 'title' = right of the h1 */
  slot?: 'toolbar' | 'title'; // default 'toolbar'
  disabled?: boolean;
  /** button size */
  size?: 'sm' | 'md' | 'lg'; // default 'sm'
}

export interface ListingRowMenuItem {
  id: string;
  /** static label, or resolved per row */
  text: string | ((row: unknown) => string);
  /** static icon, or resolved per row (e.g. an activate/deactivate toggle) */
  icon?: string | ((row: unknown) => string);
  hidden?: (row: unknown) => boolean;
  disabled?: (row: unknown) => boolean;
}

export interface ListingPaging {
  currentPage: number;
  pageSize: number;
  total: number;
  pageSizeOptions?: number[]; // default [10, 25, 50, 100]
  showTotal?: boolean; // default false
}

export interface ListingSort {
  field: string;
  order: 1 | -1 | null;
}

export interface ListingPageEvent {
  page: number;
  pageSize: number;
}
