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
  hasDetailField,
  hasSelectionCriteria,
  isPreviewCountValid,
  previewCountError,
  resolveDelimiter,
} from './compile-rules';

fdescribe('compile-rules (Phase 12, legacy StartCompile / btnView_Click / DelimiterAsk)', () => {
  it('detects a Details data/formula field, excluding system routing fields (CheckFields, ReporTrack.vb:8584-8605)', () => {
    expect(hasDetailField({})).toBeFalse(); // no ReportItems at all
    expect(hasDetailField({ ReportItems: [] })).toBeFalse(); // no Details section

    const details = { OID: 1, Type: 2, SectionName: 'Details' };
    expect(hasDetailField({ ReportItems: [details] })).toBeFalse(); // Details present, no fields in it

    const label = { OID: 2, Type: 3, SectionName: 'Details', ContainerReportItemOID: 1 };
    expect(hasDetailField({ ReportItems: [details, label] })).toBeFalse(); // Label alone doesn't count

    const sqlField = { OID: 3, Type: 0, ContainerReportItemOID: 1, DisplayName: 'Admit Date' };
    expect(hasDetailField({ ReportItems: [details, sqlField] })).toBeTrue();

    const formulaField = { OID: 4, Type: 1, ContainerReportItemOID: 1, DisplayName: 'Calc' };
    expect(hasDetailField({ ReportItems: [details, formulaField] })).toBeTrue();

    const systemField = { OID: 5, Type: 0, ContainerReportItemOID: 1, DisplayName: 'EMailSend_To' };
    expect(hasDetailField({ ReportItems: [details, systemField] })).toBeFalse();

    const outsideDetails = { OID: 6, Type: 0, ContainerReportItemOID: 999, DisplayName: 'Admit Date' };
    expect(hasDetailField({ ReportItems: [details, outsideDetails] })).toBeFalse();
  });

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

    const assoc = autoViewMessage({ ViewResult: [{ BuildViewStatus: 'AssociatedViewName_Error', Message: 'Bad name.' }] }, {});
    expect(assoc.isError).toBeTrue();
    expect(assoc.message).toContain('Bad name.\nContact your System Manager.');

    const sqlErr = autoViewMessage({ ViewResult: [{ BuildViewStatus: 'SQL_Error', Message: 'Bad SQL.' }] }, {});
    expect(sqlErr.isError).toBeTrue();
    expect(sqlErr.message).toContain('Bad SQL.');

    const dup = autoViewMessage({ ViewResult: [{ BuildViewStatus: 'Duplicate', Message: 'Name in use.' }] }, {});
    expect(dup.isError).toBeTrue();
    expect(dup.message).toContain('Name in use.');

    const length = autoViewMessage({ ViewResult: [{ BuildViewStatus: 'Length', Message: 'Too long.' }] }, {});
    expect(length.isError).toBeTrue();
    expect(length.message).toContain('Too long.');

    const unknown = autoViewMessage({ ViewResult: [{ BuildViewStatus: 'SomethingElse' as never, Message: 'ignored' }] }, {});
    expect(unknown).toEqual({ message: '', isError: false }); // default case contributes no message, no error
  });

  it('names and decodes definition files', () => {
    expect(definitionFileName('RPT123.txt.gz', 'R', 0)).toBe('RPT123.txt');
    expect(definitionFileName('', 'R', 1)).toBe('R_Extended_Definition.txt');
    expect(definitionFileName('', 'R', 0)).toBe('R_Basic_Definition.txt');
    expect(definitionFileName('', '', 1)).toBe('Report_Extended_Definition.txt');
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

  it('Preview starts from the stored sample size (0 = no limit, valid) and emits a valid count', () => {
    const fixture = TestBed.createComponent(PreviewCountModalComponent);
    fixture.componentInstance.current = 0;
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.count()).toBe(0); // 0 is a legitimate preview count (PageLayout.vb:319), not "unset"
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
