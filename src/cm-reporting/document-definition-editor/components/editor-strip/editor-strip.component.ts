import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { DOCUMENT_SPECIAL_FIELDS, DocumentSpecialField } from '../../services/document-items';
import { DocumentTypeVisibility, documentTypeVisibility } from '../../services/document-type';

/** `data-testid` constants. */
export const EditorStripTestIds = {
  strip: 'dde-editor-strip',
  orderBy: 'dde-strip-order-by',
  headerFooter: 'dde-strip-header-footer',
  prompts: 'dde-strip-prompts',
  specialFields: 'dde-strip-special-fields',
  specialFieldsMenu: 'dde-strip-special-fields-menu',
  fields: 'dde-strip-fields',
  formatDateTime: 'dde-strip-format-date-time',
  labelOptions: 'dde-strip-label-options',
  envelopeOptions: 'dde-strip-envelope-options',
  protect: 'dde-strip-protect',
  unprotect: 'dde-strip-unprotect',
  fullScreen: 'dde-strip-full-screen',
} as const;

/** Rail panels the strip can toggle. */
export type StripRailPanel = 'fields' | 'prompts';

/** Menu key prefix for a special field (`ReporTrack_ReportItemType` number). */
const SPECIAL_KEY_PREFIX = 'sf-';

/** The custom strip above the DevExpress ribbon (spec §9.12, capture 08-document-definition-ui-01): an Angular row, not a RibbonTab. */
@Component({
  selector: 'cm-app-dde-editor-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './editor-strip.component.html',
  styleUrl: './editor-strip.component.scss',
})
export class EditorStripComponent {
  readonly reportStyle = input<number>(2);
  readonly readOnly = input(false);
  readonly activePanel = input<string | null>(null);
  readonly fieldsOpen = input(false);
  readonly fullScreen = input(false);
  /** Strip insert actions wait for the iframe (`rtd:ready`). */
  readonly editorReady = input(false);
  /** Shows the Protect action when the client ribbon offers none (spec §9.22, Q-4). */
  readonly showProtect = input(true);
  /** Unprotect is only actionable while the body is protected. */
  readonly isProtected = input(false);

  readonly orderBy = output<void>();
  readonly headerFooter = output<void>();
  readonly prompts = output<void>();
  readonly specialField = output<DocumentSpecialField>();
  readonly fields = output<void>();
  readonly formatDateTime = output<void>();
  readonly labelOptions = output<void>();
  readonly envelopeOptions = output<void>();
  readonly protect = output<void>();
  readonly unprotect = output<void>();
  readonly toggleFullScreen = output<void>();

  readonly testIds = EditorStripTestIds;
  readonly specialMenuOpen = signal(false);
  readonly visibility = computed<DocumentTypeVisibility>(() => documentTypeVisibility(this.reportStyle()));

  /** Legacy items (`ReporTrack.vb:2236-2335`); the Report User ▸ submenu is the trailing header group. */
  readonly specialMenuItems: ISymplContextualMenuItem[] = [
    ...DOCUMENT_SPECIAL_FIELDS.filter((f) => !f.group).map((f) => this.menuItem(f)),
    { key: 'hdr-report-user', text: 'Report User', isHeader: true },
    ...DOCUMENT_SPECIAL_FIELDS.filter((f) => f.group === 'Report User').map((f) => this.menuItem(f)),
  ];

  onSpecialSelected(event: Event): void {
    const key = String((event as CustomEvent<string | number>).detail ?? '');
    this.specialMenuOpen.set(false);
    if (!key.startsWith(SPECIAL_KEY_PREFIX)) {
      return;
    }
    const type = Number(key.slice(SPECIAL_KEY_PREFIX.length));
    const field = DOCUMENT_SPECIAL_FIELDS.find((f) => f.type === type);
    if (field) {
      this.specialField.emit(field);
    }
  }

  private menuItem(field: DocumentSpecialField): ISymplContextualMenuItem {
    return { key: `${SPECIAL_KEY_PREFIX}${field.type}`, text: field.text };
  }
}
