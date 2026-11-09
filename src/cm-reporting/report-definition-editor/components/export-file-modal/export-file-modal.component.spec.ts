import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ExportFileModalComponent } from './export-file-modal.component';

describe('ExportFileModalComponent (legacy Reporting/DelimiterAsk.vb)', () => {
  let fixture: ComponentFixture<ExportFileModalComponent>;
  let component: ExportFileModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [ExportFileModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    fixture = TestBed.createComponent(ExportFileModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('defaults to Tab', () => {
    expect(component.choice()).toBe('tab');
    expect(component.error()).toBe('');
  });

  it('onChoice falls back to tab for an unknown key', () => {
    component.onChoice(detail('bogus'));
    expect(component.choice()).toBe('tab');
  });

  it('requires a delimiter when "Other" is chosen with nothing typed', () => {
    component.onChoice(detail('other'));
    expect(component.error()).toBe('Enter the delimiter to use.');
    component.export();
    expect(component.submitted()).toBeTrue();
  });

  it('onOther clamps to the 3-character max', () => {
    component.onChoice(detail('other'));
    component.onOther(detail('ABCDE'));
    expect(component.other()).toBe('ABC');
  });

  it('export emits the resolved delimiter and hides the modal', () => {
    const confirmed: string[] = [];
    component.confirmed.subscribe((d) => confirmed.push(d));
    component.export();
    expect(confirmed).toEqual(['\t']);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('export emits the right-trimmed "Other" delimiter', () => {
    component.onChoice(detail('other'));
    component.onOther(detail('X  '));
    const confirmed: string[] = [];
    component.confirmed.subscribe((d) => confirmed.push(d));
    component.export();
    expect(confirmed).toEqual(['X']);
  });

  it('export is blocked while invalid', () => {
    component.onChoice(detail('other'));
    const confirmed: string[] = [];
    component.confirmed.subscribe((d) => confirmed.push(d));
    component.export();
    expect(confirmed.length).toBe(0);
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  it('close hides the modal without emitting', () => {
    const confirmed: string[] = [];
    component.confirmed.subscribe((d) => confirmed.push(d));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(confirmed.length).toBe(0);
  });

  it('onChoice defaults to Tab when the event carries no key', () => {
    component.onChoice(detail('comma'));
    expect(component.choice()).toBe('comma');
    component.onChoice(detail(undefined));
    expect(component.choice()).toBe('tab');
  });

  it('onOther treats a non-string detail as empty', () => {
    component.onChoice(detail('other'));
    component.onOther(detail('X'));
    component.onOther(detail(5));
    expect(component.other()).toBe('');
    expect(component.error()).toBe('Enter the delimiter to use.');
  });
});
