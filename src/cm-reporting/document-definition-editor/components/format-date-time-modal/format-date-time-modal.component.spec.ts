import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { WordField } from 'projects/cm-midas-api/model/wordField';
import { formatOptionsFor, USER_DEFINED_FORMAT, wordFieldCode } from '../../services/date-time-formats';
import { FormatDateTimeModalComponent } from './format-date-time-modal.component';
import { FormatDateTimeModalTestIds } from './format-date-time-modal.testids';

describe('FormatDateTimeModalComponent (legacy DateTimeFormat.vb)', () => {
  let fixture: ComponentFixture<FormatDateTimeModalComponent>;
  let component: FormatDateTimeModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const fields = [
    { mergeName: 'Admit_Date', displayName: 'Admit Date', dataType: 1 },
    { mergeName: 'Discharge_Time', displayName: 'Discharge Time', dataType: 1 },
    { mergeName: 'Missing_Date', displayName: 'Missing Date', dataType: 1 },
  ];

  const defaultFields = (): WordField[] => [
    { ReportName: 'OLD', FieldCode: wordFieldCode('Admit_Date'), DisplayName: 'Admit Date', FieldFormatString: 'M/d/yyyy   ' },
    { ReportName: 'OLD', FieldCode: wordFieldCode('Discharge_Time'), DisplayName: 'Discharge Time', FieldFormatString: '' },
    { ReportName: 'OLD', FieldCode: wordFieldCode('Other'), DisplayName: 'Other', FieldFormatString: 'x' },
  ];

  const evt = (detail: unknown): Event => new CustomEvent('change', { detail });
  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  const create = (overrides: Partial<FormatDateTimeModalComponent> = {}): FormatDateTimeModalComponent => {
    fixture = TestBed.createComponent(FormatDateTimeModalComponent);
    const comp = fixture.componentInstance;
    comp.fields = fields;
    comp.defaultFields = defaultFields();
    comp.documentName = 'DOC1';
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  const capture = (comp: FormatDateTimeModalComponent): WordField[][] => {
    const out: WordField[][] = [];
    comp.applied.subscribe((r) => out.push(r));
    return out;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [FormatDateTimeModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    component = create();
  });

  describe('init', () => {
    it('builds a row per field, trimming the stored format of existing default fields', () => {
      expect(component.rows().map((r) => r.mergeName)).toEqual(['Admit_Date', 'Discharge_Time', 'Missing_Date']);
      expect(component.rows()[0].field.FieldFormatString).toBe('M/d/yyyy');
      expect(component.rows().every((r) => !r.changed)).toBeTrue();
    });

    it('gives a field missing from the defaults the default shape under the _DEFAULTFIELDS list', () => {
      const missing = component.rows()[2].field;
      expect(missing.ReportName).toBe('DOC1_DEFAULTFIELDS');
      expect(missing.FieldCode).toBe(wordFieldCode('Missing_Date'));
      expect(missing.DocumentListOrder).toBe(defaultFields().length + 2 + 1);
    });

    it('selects the first field, and its stored format when it is a known one', () => {
      const options = formatOptionsFor('Admit Date');
      expect(component.selectedRow()).toBe(0);
      expect(component.formats().length).toBe(options.length);
      expect(component.formats()[component.selectedFormat()].format).toBe('M/d/yyyy');
      expect(component.formatString()).toBe('M/d/yyyy');
    });

    it('lists fields with display name and format as secondary text', () => {
      expect(component.fieldOptions()[0]).toEqual({ key: '0', text: 'Admit Date', secondaryText: 'M/d/yyyy' });
    });

    it('tolerates null inputs', () => {
      const comp = create({ fields: null as never, defaultFields: null as never, documentName: null as never });
      expect(comp.rows()).toEqual([]);
      expect(comp.formats()).toEqual([]);
      expect(comp.formatString()).toBe('');
      expect(comp.sample()).toBe('');
    });
  });

  describe('selectField via onFieldSelected', () => {
    it('with an empty format picks the first format and shows its string', () => {
      component.onFieldSelected(evt('1'));
      const options = formatOptionsFor('Discharge Time');
      expect(component.selectedRow()).toBe(1);
      expect(component.selectedFormat()).toBe(0);
      expect(component.formatString()).toBe(options[0].format);
    });

    it('with an unknown stored format turns the last row into User Defined carrying it', () => {
      const rows = component.rows();
      component.rows.set([{ ...rows[0], field: { ...rows[0].field, FieldFormatString: 'zz-custom' } }]);
      component.onFieldSelected(evt('0'));
      const last = component.formats().length - 1;
      expect(component.selectedFormat()).toBe(last);
      expect(component.formats()[last]).toEqual({ sample: USER_DEFINED_FORMAT, format: 'zz-custom' });
      expect(component.formatString()).toBe('zz-custom');
    });

    it('with an out-of-range index clears the formats', () => {
      component.onFieldSelected(evt('9'));
      expect(component.formats()).toEqual([]);
      expect(component.formatString()).toBe('');
    });

    it('treats a missing detail as the first field', () => {
      component.onFieldSelected(evt('2'));
      component.onFieldSelected(evt(undefined));
      expect(component.selectedRow()).toBe(0);
    });
  });

  describe('onFormatSelected', () => {
    it('shows the clicked format string without changing the field', () => {
      component.onFormatSelected(evt('1'));
      expect(component.selectedFormat()).toBe(1);
      expect(component.formatString()).toBe(component.formats()[1].format);
      expect(component.rows()[0].changed).toBeFalse();
    });

    it('yields an empty string for an out-of-range index', () => {
      component.onFormatSelected(evt('999'));
      expect(component.formatString()).toBe('');
    });

    it('computes the sample from the format string', () => {
      component.onFormatSelected(evt('0'));
      expect(component.sample()).not.toBe('');
    });
  });

  describe('onFormatDoubleClick', () => {
    it('applies a standard format to the selected field and marks it changed', () => {
      const idx = component.formats().findIndex((f) => f.format === 'MMMM d, yyyy');
      component.onFormatDoubleClick(evt(String(idx)));
      expect(component.rows()[0].field.FieldFormatString).toBe('MMMM d, yyyy');
      expect(component.rows()[0].changed).toBeTrue();
      expect(component.rows()[1].changed).toBeFalse();
      expect(component.formatString()).toBe('MMMM d, yyyy');
    });

    it('User Defined only moves to the format string without applying', () => {
      const last = component.formats().length - 1;
      component.onFormatDoubleClick(evt(String(last)));
      expect(component.rows()[0].changed).toBeFalse();
      expect(component.formatString()).toBe(component.formats()[last].format);
    });

    it('ignores an out-of-range index', () => {
      const before = component.formatString();
      component.onFormatDoubleClick(evt('999'));
      expect(component.formatString()).toBe(before);
      expect(component.rows()[0].changed).toBeFalse();
    });

    it('is a no-op when read-only', () => {
      const comp = create({ readOnly: true });
      const before = comp.formatString();
      comp.onFormatDoubleClick(evt('1'));
      expect(comp.formatString()).toBe(before);
      expect(comp.rows()[0].changed).toBeFalse();
    });
  });

  describe('onFormatString', () => {
    it('applies typed text to the selected field', () => {
      component.onFormatString(evt('yyyy'));
      expect(component.formatString()).toBe('yyyy');
      expect(component.rows()[0].field.FieldFormatString).toBe('yyyy');
      expect(component.rows()[0].changed).toBeTrue();
    });

    it('treats a null detail as empty text', () => {
      component.onFormatString(evt(null));
      expect(component.formatString()).toBe('');
      expect(component.rows()[0].field.FieldFormatString).toBe('');
    });

    it('is a no-op when read-only', () => {
      const comp = create({ readOnly: true });
      comp.onFormatString(evt('yyyy'));
      expect(comp.formatString()).not.toBe('yyyy');
      expect(comp.rows()[0].changed).toBeFalse();
    });

    describe('invalid characters ~ \\ ^ (SetInvalidCharacters, DateTimeFormat.designer.vb:310)', () => {
      it('shows the error, keeps the typed text and does not apply it', () => {
        component.onFormatString(evt('mm/ffi/ff~'));
        expect(component.formatString()).toBe('mm/ffi/ff~');
        expect(component.formatStringError()).toBe('Cannot contain ~');
        expect(component.rows()[0].field.FieldFormatString).toBe('M/d/yyyy');
        expect(component.rows()[0].changed).toBeFalse();
        expect(component.sample()).toBe('');
      });

      it('lists every invalid character in the error', () => {
        component.onFormatString(evt('M^d~y\\'));
        expect(component.formatStringError()).toBe('Cannot contain ^, ~, or \\');
      });

      it('accepts other characters as legacy does', () => {
        component.onFormatString(evt('mm/ffi/ff'));
        expect(component.formatStringError()).toBe('');
        expect(component.rows()[0].field.FieldFormatString).toBe('mm/ffi/ff');
      });

      it('clears once the invalid character is removed and applies the value', () => {
        component.onFormatString(evt('yyyy~'));
        component.onFormatString(evt('yyyy'));
        expect(component.formatStringError()).toBe('');
        expect(component.rows()[0].field.FieldFormatString).toBe('yyyy');
        expect(component.sample()).not.toBe('');
      });

      it('clears when another field is selected, keeping the stored value', () => {
        component.onFormatString(evt('yyyy~'));
        component.onFieldSelected(evt('0'));
        expect(component.formatStringError()).toBe('');
        expect(component.formatString()).toBe('M/d/yyyy');
      });

      it('clears when a format row is clicked or double-clicked', () => {
        component.onFormatString(evt('yyyy~'));
        component.onFormatSelected(evt('1'));
        expect(component.formatStringError()).toBe('');
        component.onFormatString(evt('yyyy~'));
        component.onFormatDoubleClick(evt('1'));
        expect(component.formatStringError()).toBe('');
      });
    });

    describe('re-selects the format row (FindFormatString, DateTimeFormat.vb:180-213)', () => {
      it('selects the matching preset row', () => {
        const idx = component.formats().findIndex((f) => f.format === 'MMMM d, yyyy');
        component.onFormatString(evt('MMMM d, yyyy'));
        expect(component.selectedFormat()).toBe(idx);
      });

      it('selects User Defined carrying an unknown format', () => {
        component.onFormatString(evt('yyyy'));
        const last = component.formats().length - 1;
        expect(component.selectedFormat()).toBe(last);
        expect(component.formats()[last]).toEqual({ sample: USER_DEFINED_FORMAT, format: 'yyyy' });
      });

      it('selects the first row for empty text without rewriting it', () => {
        component.onFormatSelected(evt('2'));
        component.onFormatString(evt(''));
        expect(component.selectedFormat()).toBe(0);
        expect(component.formatString()).toBe('');
      });

      it('does not move the selection for an invalid value', () => {
        component.onFormatSelected(evt('2'));
        component.onFormatString(evt('yyyy^'));
        expect(component.selectedFormat()).toBe(2);
      });
    });
  });

  describe('ok', () => {
    it('emits the whole default list with changed formats, new fields appended, all under the list name', () => {
      const applied = capture(component);
      component.onFormatString(evt('yyyy'));
      component.ok();
      const result = applied[0];
      expect(result.length).toBe(4);
      expect(result.every((wf) => wf.ReportName === 'DOC1_DEFAULTFIELDS')).toBeTrue();
      expect(result[0].FieldFormatString).toBe('yyyy');
      expect(result[1].FieldFormatString).toBe('');
      expect(result[2].FieldFormatString).toBe('x');
      expect(result[3].FieldCode).toBe(wordFieldCode('Missing_Date'));
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('does not append a field that is already in the default list', () => {
      const applied = capture(component);
      component.ok();
      expect(applied[0].filter((wf) => wf.FieldCode === wordFieldCode('Admit_Date')).length).toBe(1);
    });

    it('stays open without emitting while the format string has an invalid character', () => {
      const applied = capture(component);
      modalRef.hide.calls.reset();
      component.onFormatString(evt('yyyy~'));
      component.ok();
      expect(applied).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('is a no-op when read-only', () => {
      const comp = create({ readOnly: true });
      const applied = capture(comp);
      modalRef.hide.calls.reset();
      comp.ok();
      expect(applied).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });
  });

  it('close hides the modal without emitting', () => {
    const applied = capture(component);
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(applied).toEqual([]);
  });

  it('completes the applied emitter on destroy', () => {
    const spy = jasmine.createSpy('complete');
    component.applied.subscribe({ complete: spy });
    fixture.destroy();
    expect(spy).toHaveBeenCalled();
  });

  describe('template', () => {
    it('shows OK when editable and hides it when read-only', () => {
      expect(byId(FormatDateTimeModalTestIds.ok)).not.toBeNull();
      create({ readOnly: true });
      expect(byId(FormatDateTimeModalTestIds.ok)).toBeNull();
      expect(byId(FormatDateTimeModalTestIds.cancel)).not.toBeNull();
    });

    it('list change events route to the handlers', () => {
      byId(FormatDateTimeModalTestIds.fields)?.dispatchEvent(evt('1'));
      expect(component.selectedRow()).toBe(1);
      byId(FormatDateTimeModalTestIds.formats)?.dispatchEvent(evt('1'));
      expect(component.selectedFormat()).toBe(1);
    });

    it('format string symplvalue applies the text', () => {
      byId(FormatDateTimeModalTestIds.formatString)?.dispatchEvent(new CustomEvent('symplvalue', { detail: 'MM' }));
      expect(component.rows()[0].field.FieldFormatString).toBe('MM');
    });

    it('renders the format string error only while invalid', () => {
      expect(byId(FormatDateTimeModalTestIds.formatStringError)).toBeNull();
      component.onFormatString(evt('MM~'));
      fixture.detectChanges();
      expect(byId(FormatDateTimeModalTestIds.formatStringError)?.textContent?.trim()).toBe('Cannot contain ~');
      component.onFormatString(evt('MM'));
      fixture.detectChanges();
      expect(byId(FormatDateTimeModalTestIds.formatStringError)).toBeNull();
    });

    it('OK and Close buttons and the close icon fire their handlers', () => {
      byId(FormatDateTimeModalTestIds.close)?.click();
      byId(FormatDateTimeModalTestIds.cancel)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(2);
      byId(FormatDateTimeModalTestIds.ok)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(3);
    });
  });
});
