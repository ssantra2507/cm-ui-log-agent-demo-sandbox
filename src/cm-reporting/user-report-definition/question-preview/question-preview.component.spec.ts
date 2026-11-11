/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { QuestionPreviewComponent, QuestionPreviewRow } from './question-preview.component';

describe('QuestionPreviewComponent', () => {
  let component: QuestionPreviewComponent;
  let fixture: ComponentFixture<QuestionPreviewComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  /**
   * A question row as the detail surface hands it over. Prompt-type OIDs are the dictionary's own
   * (`DictEnumLoad^mmUserReportDefn`:196-200): 1 ComboYN · 2 Label · 3 List · 4 Text Box · 5 Unevaluated.
   */
  const row = (over: Partial<QuestionPreviewRow> = {}): QuestionPreviewRow => ({
    prompt: 'Facility(s)',
    promptTypeOid: 3,
    promptTypeName: 'List (multiple items)',
    dataType: 'MDICT\\2066',
    newLine: true,
    ...over,
  });

  const load = (questions: QuestionPreviewRow[]) => {
    component.questions = questions;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [QuestionPreviewComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(QuestionPreviewComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should hide the modal on close', () => {
    fixture.detectChanges();
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  describe('fieldKind (btnPreview_Click mapping)', () => {
    // Data Type decides first and Prompt Type only breaks the ties — `UserReportDefn.vb`:1392-1428.
    it('should map a DATE data type to a date field whatever the prompt type', () => {
      expect(component.fieldKind(row({ dataType: 'DATE', promptTypeOid: 4 }))).toBe('date');
      expect(component.fieldKind(row({ dataType: 'DATE', promptTypeOid: 1 }))).toBe('date');
    });

    it('should map MDICT before DICT, since the first contains the second', () => {
      expect(component.fieldKind(row({ dataType: 'MDICT\\2066' }))).toBe('multiLookup');
      expect(component.fieldKind(row({ dataType: 'DICT\\2066' }))).toBe('singleLookup');
    });

    it('should split ENC and PAT on prompt type 3', () => {
      expect(component.fieldKind(row({ dataType: 'ENC', promptTypeOid: 3 }))).toBe('multiRecord');
      expect(component.fieldKind(row({ dataType: 'ENC', promptTypeOid: 4 }))).toBe('singleRecord');
      expect(component.fieldKind(row({ dataType: 'PAT', promptTypeOid: 3 }))).toBe('multiRecord');
      expect(component.fieldKind(row({ dataType: 'PAT', promptTypeOid: 4 }))).toBe('singleRecord');
    });

    it('should map UP to plain text even for a prompt type that would otherwise be a label', () => {
      expect(component.fieldKind(row({ dataType: 'UP', promptTypeOid: 5 }))).toBe('text');
      expect(component.fieldKind(row({ dataType: 'UP', promptTypeOid: 2 }))).toBe('text');
    });

    it('should fall back to the prompt type when there is no data type', () => {
      expect(component.fieldKind(row({ dataType: '', promptTypeOid: 2 }))).toBe('literal');
      expect(component.fieldKind(row({ dataType: '', promptTypeOid: 1 }))).toBe('comboYesNoNA');
      expect(component.fieldKind(row({ dataType: '', promptTypeOid: 4 }))).toBe('text');
    });

    it('should read the OID, not the Code — the codes are words and 4/5 share one', () => {
      // A component reading `Code` would see `'Label'` here and render a control anyway.
      const label = { prompt: '**Cannot be scheduled**', promptTypeOid: 2, promptTypeName: '', dataType: '', newLine: true };
      expect(component.fieldKind(label)).toBe('literal');
    });

    /**
     * D-22 — the OID arrives from the detail surface's payload, where it is `Number(term?.OID)`. A string
     * `'1'` must still resolve to the ComboYN branch, since `===` on an unconverted string would not.
     */
    it('should coerce a numeric-string prompt type OID', () => {
      const asString = { promptTypeOid: '1' } as unknown as QuestionPreviewRow;
      expect(component.fieldKind({ ...row({ dataType: '' }), ...asString })).toBe('comboYesNoNA');
    });

    /** Verifies the `?? 0` guard — a row with no prompt type at all falls through to a text box. */
    it('should treat a missing prompt type OID as a text box', () => {
      const noOid = { prompt: 'X', promptTypeName: '', dataType: '' } as unknown as QuestionPreviewRow;
      expect(component.fieldKind(noOid)).toBe('text');
    });

    /** Verifies the `?? ''` guard on the data type — a missing one must not throw on `.toUpperCase()`. */
    it('should treat a missing data type as no data type', () => {
      const noDataType = { prompt: 'X', promptTypeOid: 2, promptTypeName: '' } as unknown as QuestionPreviewRow;
      expect(component.fieldKind(noDataType)).toBe('literal');
    });

    /** Verifies the case fold — legacy compares upper-case, so a stored `date`/`mdict\` must still match. */
    it('should match the data type case-insensitively', () => {
      expect(component.fieldKind(row({ dataType: 'date' }))).toBe('date');
      expect(component.fieldKind(row({ dataType: 'mdict\\2066' }))).toBe('multiLookup');
      expect(component.fieldKind(row({ dataType: 'dict\\2066' }))).toBe('singleLookup');
      expect(component.fieldKind(row({ dataType: 'up' }))).toBe('text');
    });

    /**
     * Verifies prompt type 3 splits ONLY the record types. A `List` prompt on an ordinary data type is not
     * a multi-record grid — it falls through to a text box, as `btnPreview_Click` has no branch for it.
     */
    it('should not treat prompt type 3 as a grid outside ENC and PAT', () => {
      expect(component.fieldKind(row({ dataType: '', promptTypeOid: 3 }))).toBe('text');
    });
  });

  describe('control shape', () => {
    it('should treat the two grid kinds as list boxes and the single kinds as one-line boxes', () => {
      expect(component.isListBox(row({ dataType: 'MDICT\\1' }))).toBeTrue();
      expect(component.isListBox(row({ dataType: 'ENC', promptTypeOid: 3 }))).toBeTrue();
      expect(component.isListBox(row({ dataType: 'DICT\\1' }))).toBeFalse();

      expect(component.isSingleLine(row({ dataType: 'DICT\\1' }))).toBeTrue();
      expect(component.isSingleLine(row({ dataType: 'UP' }))).toBeTrue();
      expect(component.isSingleLine(row({ dataType: '', promptTypeOid: 2 }))).toBeFalse();
    });

    it("should carry legacy's own character widths", () => {
      expect(component.widthCh(row({ dataType: '', promptTypeOid: 1 }))).toBe(8);
      expect(component.widthCh(row({ dataType: 'DATE' }))).toBe(10);
      expect(component.widthCh(row({ dataType: 'UP' }))).toBe(15);
      expect(component.widthCh(row({ dataType: 'MDICT\\1' }))).toBe(30);
      expect(component.widthCh(row({ dataType: 'DICT\\1' }))).toBe(30);
      // A Literal has no control at all, so it has no width.
      expect(component.widthCh(row({ dataType: '', promptTypeOid: 2 }))).toBe(0);
    });

    /** Verifies the record kinds share the 30-character lookup width of the dictionary kinds. */
    it('should size both record kinds at 30 characters', () => {
      expect(component.widthCh(row({ dataType: 'ENC', promptTypeOid: 3 }))).toBe(30);
      expect(component.widthCh(row({ dataType: 'ENC', promptTypeOid: 4 }))).toBe(30);
      expect(component.widthCh(row({ dataType: 'PAT', promptTypeOid: 3 }))).toBe(30);
      expect(component.widthCh(row({ dataType: 'PAT', promptTypeOid: 4 }))).toBe(30);
    });

    /**
     * Verifies the two kinds with their own template branch are in neither shape predicate — a date and a
     * ComboYN get `cm-date`/`cm-staticdropdown`, not the `@default` text/list box.
     */
    it('should exclude the date and ComboYN kinds from both shape predicates', () => {
      expect(component.isListBox(row({ dataType: 'DATE' }))).toBeFalse();
      expect(component.isSingleLine(row({ dataType: 'DATE' }))).toBeFalse();
      expect(component.isListBox(row({ dataType: '', promptTypeOid: 1 }))).toBeFalse();
      expect(component.isSingleLine(row({ dataType: '', promptTypeOid: 1 }))).toBeFalse();
    });

    /** Verifies a single record is a one-line box, not a grid — only prompt type 3 makes it a grid. */
    it('should treat a single record as a one-line box', () => {
      expect(component.isSingleLine(row({ dataType: 'ENC', promptTypeOid: 4 }))).toBeTrue();
      expect(component.isListBox(row({ dataType: 'ENC', promptTypeOid: 4 }))).toBeFalse();
    });
  });

  describe('yesNoNaOptions', () => {
    /**
     * Verifies the ComboYN list is exactly Yes/No/NA. Legacy adds `NA` outside dictionary maintenance but
     * WITHHOLDS `<blank>` when `bReporting` is true (`FieldProcessingBaseForm.vb`:3460-3467), and the
     * Preview is a reporting surface (`Preview.vb`:141) — so a fourth blank entry would be wrong.
     */
    it('should offer Yes, No and NA and no blank entry', () => {
      expect(component.yesNoNaOptions).toEqual([
        { key: 'Yes', text: 'Yes' },
        { key: 'No', text: 'No' },
        { key: 'NA', text: 'NA' },
      ]);
    });
  });

  describe('line layout', () => {
    it('should break AFTER a New Line row, not before it', () => {
      // The legacy date range: `StartDate` is Same Line, so the paired `To:` joins it and closes the line.
      load([
        row({ prompt: 'StartDate', dataType: 'DATE', promptTypeOid: 4, newLine: false }),
        row({ prompt: 'To:', dataType: 'DATE', promptTypeOid: 4, newLine: true }),
        row({ prompt: 'Facility(s)', newLine: true }),
      ]);

      expect(component.lines.length).toBe(2);
      expect(component.lines[0].fields.map((f) => f.prompt)).toEqual(['StartDate', 'To:']);
      expect(component.lines[1].fields.map((f) => f.prompt)).toEqual(['Facility(s)']);
    });

    it('should close the last line even when its stored value is Same Line', () => {
      // `LongestLabel` force-sets `NewLine = True` on the final field (`FieldProcessingBaseForm.vb`:4727).
      load([row({ prompt: 'Only', newLine: false })]);

      expect(component.lines.length).toBe(1);
      expect(component.lines[0].fields.map((f) => f.prompt)).toEqual(['Only']);
    });

    it('should size the label gutter from the longest line-leading prompt', () => {
      load([
        row({ prompt: 'Facility(s)', newLine: true }),
        row({ prompt: 'A much longer prompt', newLine: true }),
      ]);

      expect(component.labelWidthCh).toBe('A much longer prompt'.length);
    });

    it('should exclude a Literal from the gutter measurement', () => {
      // Legacy leaves a label row at its natural width and out of `mnLongest` (`:4234`, `:4737-4741`).
      load([
        row({ prompt: 'Short', dataType: 'UP', promptTypeOid: 5, newLine: true }),
        row({ prompt: '**This Report Cannot be scheduled**', dataType: '', promptTypeOid: 2, newLine: true }),
      ]);

      expect(component.labelWidthCh).toBe('Short'.length);
    });

    it('should render nothing but the empty message when there are no questions', () => {
      load([]);

      expect(component.lines.length).toBe(0);
      expect(component.labelWidthCh).toBe(0);
      expect((fixture.nativeElement as HTMLElement).querySelector('.preview-empty')).toBeTruthy();
    });

    /** Verifies the `questions ?? []` guard — the modal must open even if `initialState` set nothing. */
    it('should render the empty state when questions were never assigned', () => {
      component.questions = undefined as unknown as QuestionPreviewRow[];
      fixture.detectChanges();

      expect(component.lines.length).toBe(0);
      expect(component.labelWidthCh).toBe(0);
    });

    /** Verifies several Same Line fields accumulate onto one line rather than one line each. */
    it('should keep every Same Line field on the same line', () => {
      load([
        row({ prompt: 'A', newLine: false }),
        row({ prompt: 'B', newLine: false }),
        row({ prompt: 'C', newLine: false }),
      ]);

      expect(component.lines.length).toBe(1);
      expect(component.lines[0].fields.map((f) => f.prompt)).toEqual(['A', 'B', 'C']);
    });

    /**
     * Verifies the gutter is measured from LINE LEADERS only. A long prompt sitting second on its line is
     * left at its natural width by legacy (`CreateLabel`:4213-4254), so it must not widen the gutter.
     */
    it('should ignore a long prompt that does not start its line', () => {
      load([
        row({ prompt: 'Short', dataType: 'UP', newLine: false }),
        row({ prompt: 'A much longer trailing prompt', dataType: 'UP', newLine: true }),
      ]);

      expect(component.labelWidthCh).toBe('Short'.length);
    });

    /** Verifies a preview made only of label rows has no gutter at all. */
    it('should leave the gutter at zero when every line leads with a Literal', () => {
      load([
        row({ prompt: '**Cannot be scheduled**', dataType: '', promptTypeOid: 2, newLine: true }),
        row({ prompt: '**Second note**', dataType: '', promptTypeOid: 2, newLine: true }),
      ]);

      expect(component.labelWidthCh).toBe(0);
    });

    /** Verifies the `prompt ?? ''` guard in the measurement — a row with no prompt must not throw. */
    it('should measure a missing prompt as zero-length', () => {
      const noPrompt = { promptTypeOid: 4, promptTypeName: '', dataType: 'UP', newLine: true };
      load([noPrompt as unknown as QuestionPreviewRow]);

      expect(component.labelWidthCh).toBe(0);
    });
  });

  describe('rendering', () => {
    it('should render the screenshot case: a list box, two date boxes on their own lines, and a bare label', () => {
      load([
        row({ prompt: 'Facility(s)', promptTypeOid: 3, dataType: 'MDICT\\2066', newLine: true }),
        row({ prompt: 'StartDate', promptTypeOid: 4, dataType: 'DICT\\2066', newLine: true }),
        row({ prompt: 'EndDate', promptTypeOid: 4, dataType: 'DICT\\2066', newLine: true }),
        row({ prompt: '**This Report Cannot be scheduled**', promptTypeOid: 2, dataType: '', newLine: true }),
      ]);

      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelectorAll('.preview-line').length).toBe(4);
      // One grid box, for Facility(s) only.
      expect(host.querySelectorAll('.preview-listbox').length).toBe(1);
      // The label row gets no control and no gutter.
      const labels = Array.from(host.querySelectorAll('.field-label')) as HTMLElement[];
      const literal = labels.find((l) => l.textContent?.includes('Cannot be scheduled'));
      expect(literal?.classList.contains('field-label-gutter')).toBeFalse();
    });

    /**
     * D-21 — a ComboYN previews as a DISABLED drop-down. Legacy's read-only preview degrades the same
     * control to a plain 8-character text box (`FieldProcessingBaseForm.vb`:3514-3527), which hides its
     * shape; this is the one reported presentation divergence, so the drop-down must actually be there.
     */
    it('should render a ComboYN as a disabled drop-down at 8 characters', () => {
      load([row({ prompt: 'Include Inactive?', dataType: '', promptTypeOid: 1, newLine: true })]);

      const combo = (fixture.nativeElement as HTMLElement).querySelector('cm-staticdropdown');
      expect(combo).toBeTruthy();
      expect((combo as HTMLElement).style.width).toBe('8ch');
      // No text box in its place — that is exactly what the divergence is about.
      expect((fixture.nativeElement as HTMLElement).querySelector('cm-text')).toBeNull();
    });

    /** Verifies a DATE row gets the date control at legacy's 10 characters. */
    it('should render a date row as a date control at 10 characters', () => {
      load([row({ prompt: 'StartDate', dataType: 'DATE', promptTypeOid: 4, newLine: true })]);

      const date = (fixture.nativeElement as HTMLElement).querySelector('cm-date');
      expect(date).toBeTruthy();
      expect((date as HTMLElement).style.width).toBe('10ch');
    });

    /** Verifies the reporting-surface text width: 15 characters, not the 30 a non-reporting form uses. */
    it('should render a text row at the reporting width of 15 characters', () => {
      load([row({ prompt: 'Comment', dataType: 'UP', promptTypeOid: 4, newLine: true })]);

      const text = (fixture.nativeElement as HTMLElement).querySelector('cm-text');
      expect((text as HTMLElement).style.width).toBe('15ch');
    });

    /**
     * D-12 — the preview runs nothing and collects no answer, so there is no submit action. Only Close.
     */
    it('should offer no action but Close', () => {
      load([row({ prompt: 'Facility(s)', newLine: true })]);

      const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.modal-footer sympl-primary-button'
      );
      expect(buttons.length).toBe(1);
      expect(buttons[0].getAttribute('text')).toBe('Close');
    });

    /** Verifies the header close button also hides the modal. */
    it('should hide the modal from the header close button', () => {
      load([row({ prompt: 'Facility(s)', newLine: true })]);

      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.btn-close')?.click();

      expect(modalRef.hide).toHaveBeenCalled();
    });

    /** Verifies only the line-leading, non-Literal label carries the gutter width. */
    it('should apply the gutter width to the line leader only', () => {
      load([
        row({ prompt: 'StartDate', dataType: 'DATE', promptTypeOid: 4, newLine: false }),
        row({ prompt: 'To:', dataType: 'DATE', promptTypeOid: 4, newLine: true }),
      ]);

      const labels = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('.field-label')
      ) as HTMLElement[];
      expect(labels[0].classList.contains('field-label-gutter')).toBeTrue();
      expect(labels[0].style.minWidth).toBe(`${component.labelWidthCh}ch`);
      expect(labels[1].classList.contains('field-label-gutter')).toBeFalse();
      expect(labels[1].style.minWidth).toBe('');
    });
  });
});
