import { TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ExportFileModalComponent } from '../components/export-file-modal/export-file-modal.component';
import { PreviewCountModalComponent } from '../components/preview-count-modal/preview-count-modal.component';
import {
  autoViewBlockReason,
  autoViewMessage,
  autoViewNameTooLong,
  base64ToBytes,
  definitionFileName,
  hasSelectionCriteria,
  isPreviewCountValid,
  previewCountError,
  resolveDelimiter,
} from './compile-rules';

describe('compile-rules (Phase 12, legacy StartCompile / btnView_Click / DelimiterAsk)', () => {
  it('treats groups alone as no criteria (R-10 warning)', () => {
    expect(hasSelectionCriteria({ Parameters: [] })).toBeFalse();
    expect(hasSelectionCriteria({ Parameters: [{ ParameterType: 'ParameterGroup' }] })).toBeFalse();
    expect(hasSelectionCriteria({ Parameters: [{ ParameterType: 'Data' }] })).toBeTrue();
  });

  it('resolves legacy delimiters, right-trimming Other', () => {
    expect(resolveDelimiter('tab', '')).toBe('\t');
    expect(resolveDelimiter('semicolon', '')).toBe(';');
    expect(resolveDelimiter('other', '| ')).toBe('|');
    expect(resolveDelimiter('other', '12')).toBe('12');
  });

  it('allows 0 (no limit) or 2–1000 for the preview count, rejecting only 1 (PageLayout.vb:319,328,1532-1540)', () => {
    expect(previewCountError(0)).toBe('');
    expect(previewCountError(10)).toBe('');
    expect(previewCountError(1000)).toBe('');
    expect(previewCountError(1)).not.toBe('');
    expect(previewCountError(1001)).not.toBe('');
    expect(previewCountError(2.5)).not.toBe('');
    expect(previewCountError(-1)).not.toBe('');

    expect(isPreviewCountValid(0)).toBeTrue();
    expect(isPreviewCountValid(2)).toBeTrue();
    expect(isPreviewCountValid(1000)).toBeTrue();
    expect(isPreviewCountValid(1)).toBeFalse();
    expect(isPreviewCountValid(1001)).toBeFalse();
  });

  it('gives Auto view reasons in order: unsaved, dirty, name length', () => {
    expect(autoViewBlockReason({ OID: 0, Name: 'R' }, false)).toBe('Save the report first');
    expect(autoViewBlockReason({ OID: 3, Name: 'R' }, true)).toBe('Save your changes to enable');
    expect(autoViewBlockReason({ OID: 3, Name: 'R' }, false)).toBe('');
    expect(autoViewNameTooLong('A'.repeat(21))).toBeTrue();
    expect(autoViewNameTooLong(`${'A'.repeat(20)}_VIEW`)).toBeFalse();
    expect(autoViewBlockReason({ OID: 3, Name: 'A'.repeat(21) }, false)).toContain('too long');
  });

  it('composes legacy view messages', () => {
    expect(autoViewMessage({ ViewResult: [{ BuildViewStatus: 'Success', Message: 'View built.' }] }, {})).toEqual({
      message: 'View built.',
      isError: false,
    });
    const report = {
      ReportItems: [
        { OID: 1, Type: 3, DisplayName: '', AssociatedReportItemOID: 2 },
        { OID: 2, Type: 0, DisplayName: 'Admit Date' },
      ],
    };
    const failed = autoViewMessage({ ViewResult: [{ BuildViewStatus: 'Empty', Message: 'Empty labels:' }] }, report);
    expect(failed.isError).toBeTrue();
    expect(failed.message).toContain('The following problem(s) occurred:');
    expect(failed.message).toContain('     Admit Date');
  });

  it('names and decodes definition files', () => {
    expect(definitionFileName('RPT123.txt.gz', 'R', 0)).toBe('RPT123.txt');
    expect(definitionFileName('', 'R', 1)).toBe('R_Extended_Definition.txt');
    expect(Array.from(base64ToBytes(btoa('AB')))).toEqual([65, 66]);
  });
});

describe('Phase 12 dialogs', () => {
  let modalRef: jasmine.SpyObj<BsModalRef>;
  const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [ExportFileModalComponent, PreviewCountModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
  });

  it('Export to file defaults to Tab and requires an Other delimiter', () => {
    const fixture = TestBed.createComponent(ExportFileModalComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const sent: string[] = [];
    component.confirmed.subscribe((d) => sent.push(d));
    component.onChoice(detail('other'));
    component.export();
    expect(sent).toEqual([]);
    component.onOther(detail('||||'));
    component.export();
    expect(sent).toEqual(['|||']);
  });

  it('Preview starts from the stored sample size or 10 and emits a valid count', () => {
    const fixture = TestBed.createComponent(PreviewCountModalComponent);
    fixture.componentInstance.current = 0;
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.count()).toBe(10);
    const sent: number[] = [];
    component.confirmed.subscribe((n) => sent.push(n));
    component.onCount(detail(1));
    component.preview();
    expect(sent).toEqual([]);
    component.onCount(detail(25));
    component.preview();
    expect(sent).toEqual([25]);
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
