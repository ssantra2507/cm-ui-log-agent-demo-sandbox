import { Component, forwardRef, Input, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ReportDefinitionEditorService } from '../../services/report-definition-editor.service';
import { MoreReportDataModalComponent, MoreReportDataValues } from './more-report-data-modal.component';

/**
 * Stand-in for `cm-text` / `cm-comment`. The real `cm-comment` injects the auth, rules, sidebar, dictionary and
 * core services; this suite tests the dialog's form logic, so a bare value accessor is all the template needs.
 */
@Component({
  selector: 'cm-text, cm-comment',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubFieldComponent), multi: true }],
})
class StubFieldComponent implements ControlValueAccessor {
  @Input() maxlength: number;
  @Input() cmclass: string;
  @Input() secure: boolean;
  @Input() override: boolean;
  @Input() viewonly: boolean;
  @Input() inquire: boolean;
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
  setDisabledState(): void {}
}

describe('MoreReportDataModalComponent (legacy TracerAndComments.vb, "More Report Data")', () => {
  let fixture: ComponentFixture<MoreReportDataModalComponent>;
  let component: MoreReportDataModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let editorService: jasmine.SpyObj<ReportDefinitionEditorService>;
  let onHidden: Subject<void>;

  const create = (overrides: Partial<MoreReportDataModalComponent> = {}): MoreReportDataModalComponent => {
    fixture = TestBed.createComponent(MoreReportDataModalComponent);
    const comp = fixture.componentInstance;
    comp.reportName = 'MYREPORT';
    comp.canRename = true;
    comp.reportOid = 3;
    comp.friendlyName = 'My Title';
    comp.tracer = 'My Tracer';
    comp.comments = 'Some comments';
    comp.secureComments = false;
    comp.secureOverride = false;
    comp.readOnly = false;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    onHidden = new Subject();
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: {}, onHidden } as never);
    editorService = jasmine.createSpyObj('ReportDefinitionEditorService', ['isNameUnique', 'isTitleUnique', 'isTracerUnique']);
    editorService.isNameUnique.and.returnValue(of(true));
    editorService.isTitleUnique.and.returnValue(of(true));
    editorService.isTracerUnique.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [MoreReportDataModalComponent],
      providers: [
        CMValidators,
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
        { provide: ReportDefinitionEditorService, useValue: editorService },
      ],
    })
      .overrideComponent(MoreReportDataModalComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [StubFieldComponent] },
      })
      .compileComponents();
    component = create();
  });

  it('seeds the form from initialState and disables Name when the user cannot rename', () => {
    expect(component.form.controls.Name.value).toBe('MYREPORT');
    component = create({ canRename: false });
    expect(component.form.controls.Name.disabled).toBeTrue();
  });

  it('disables the whole form when readOnly', () => {
    component = create({ readOnly: true });
    expect(component.form.disabled).toBeTrue();
  });

  it('normalizes Name as the user types and clears a stale uniqueness error', () => {
    component.nameUniqueError.set('stale error');
    component.form.controls.Name.setValue('bad name!');
    expect(component.form.controls.Name.value).toBe('BAD_NAME_');
    expect(component.nameUniqueError()).toBe('');
  });

  it('fieldError shows a live uniqueness error immediately for FriendlyName (Title is optional, no required error)', () => {
    // Title (FriendlyName) and Tracer are OPTIONAL fields - no required validator (per user requirement).
    // Only uniqueness errors appear.
    component.form.controls.FriendlyName.setValue('');
    expect(component.fieldError('FriendlyName')).toBe('');
    component.submitted.set(true);
    // No required error for optional field even after submit
    expect(component.fieldError('FriendlyName')).toBe('');
    // Uniqueness error still shows immediately
    component.titleUniqueError.set('Title is already defined. Enter another value.');
    expect(component.fieldError('FriendlyName')).toBe('Title is already defined. Enter another value.');
  });

  it('apply blocks on form-level validation (e.g. a blank Name field) before any uniqueness check', () => {
    // Name is the only required field; Title (FriendlyName) and Tracer are optional (per user requirement).
    component.form.controls.Name.setValue('');
    component.apply();
    expect(component.form.invalid).toBeTrue();
    expect(editorService.isNameUnique).not.toHaveBeenCalled();
  });

  it('apply only checks uniqueness for Name/Title/Tracer that actually changed', () => {
    component.apply();
    expect(editorService.isNameUnique).not.toHaveBeenCalled();
    expect(editorService.isTitleUnique).not.toHaveBeenCalled();
    expect(editorService.isTracerUnique).not.toHaveBeenCalled();
  });

  it('apply emits the applied values and hides the modal when everything is unique', () => {
    component.form.controls.FriendlyName.setValue('New Title');
    const applied: MoreReportDataValues[] = [];
    component.applied.subscribe((a) => applied.push(a));
    component.apply();
    expect(editorService.isTitleUnique).toHaveBeenCalledWith('New Title', 3);
    expect(applied[0]).toEqual(
      jasmine.objectContaining({ Name: 'MYREPORT', FriendlyName: 'New Title', Tracer: 'My Tracer', Comments: 'Some comments' })
    );
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('apply reports a collision and keeps the dialog open', () => {
    editorService.isTitleUnique.and.returnValue(of(false));
    component.form.controls.FriendlyName.setValue('Taken Title');
    const applied: MoreReportDataValues[] = [];
    component.applied.subscribe((a) => applied.push(a));
    component.apply();
    expect(component.titleUniqueError()).toBe('Title is already defined. Enter another value.');
    expect(applied.length).toBe(0);
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  it('apply surfaces a transport error without closing', () => {
    editorService.isTitleUnique.and.returnValue(throwError(() => new Error('boom')));
    component.form.controls.FriendlyName.setValue('New Title');
    component.apply();
    expect(component.errorMessage()).toContain('Unable to verify');
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  it('warns on a renamed name over 20 characters, applying only on Yes', () => {
    component.form.controls.Name.setValue('A VERY LONG REPORT NAME');
    const applied: MoreReportDataValues[] = [];
    component.applied.subscribe((a) => applied.push(a));
    component.apply();
    expect(modalService.show).toHaveBeenCalled();
    (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'Yes';
    onHidden.next();
    expect(applied.length).toBe(1);
  });

  it('apply is a no-op when readOnly or already checking', () => {
    component = create({ readOnly: true });
    const applied: MoreReportDataValues[] = [];
    component.applied.subscribe((a) => applied.push(a));
    component.apply();
    expect(applied.length).toBe(0);
  });

  it('close hides without emitting', () => {
    const applied: MoreReportDataValues[] = [];
    component.applied.subscribe((a) => applied.push(a));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(applied.length).toBe(0);
  });

  describe('branch coverage', () => {
    const collect = (): MoreReportDataValues[] => {
      const applied: MoreReportDataValues[] = [];
      component.applied.subscribe((a) => applied.push(a));
      return applied;
    };

    const answerLongName = (value: string): void => {
      (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = value;
      onHidden.next();
    };

    it('seeds empty strings when the host passes nothing', () => {
      component = create({ reportName: null, friendlyName: null, tracer: null, comments: null });
      expect(component.form.getRawValue()).toEqual({ Name: '', FriendlyName: '', Tracer: '', Comments: '' });
    });

    it('leaves an already-normalized name as typed', () => {
      component.form.controls.Name.setValue('ABC_1');
      expect(component.form.controls.Name.value).toBe('ABC_1');
    });

    it('editing Title or Tracer clears that field\'s stale uniqueness error', () => {
      component.titleUniqueError.set('Title is already defined. Enter another value.');
      component.tracerUniqueError.set('Tracer is already defined. Enter another value.');
      component.form.controls.FriendlyName.setValue('Other title');
      component.form.controls.Tracer.setValue('Other tracer');
      expect(component.titleUniqueError()).toBe('');
      expect(component.tracerUniqueError()).toBe('');
    });

    it('fieldError surfaces the Name and Tracer uniqueness errors, and is empty for a valid field', () => {
      component.nameUniqueError.set('MYREPORT already exists.  Enter a different name.');
      component.tracerUniqueError.set('Tracer is already defined. Enter another value.');
      expect(component.fieldError('Name')).toBe('MYREPORT already exists.  Enter a different name.');
      expect(component.fieldError('Tracer')).toBe('Tracer is already defined. Enter another value.');
      expect(component.hasFieldError('Tracer')).toBeTrue();
      component.submitted.set(true);
      expect(component.fieldError('FriendlyName')).toBe('');
      expect(component.hasFieldError('FriendlyName')).toBeFalse();
    });

    it('apply is a no-op while a check is already running', () => {
      const applied = collect();
      component.checking.set(true);
      component.apply();
      expect(applied.length).toBe(0);
      expect(component.submitted()).toBeFalse();
    });

    it('without RTKR keeps the report\'s own name and never checks it', () => {
      component = create({ canRename: false });
      const applied = collect();
      component.apply();
      expect(editorService.isNameUnique).not.toHaveBeenCalled();
      expect(applied[0].Name).toBe('MYREPORT');
    });

    it('without RTKR and no report name applies an empty name', () => {
      component = create({ canRename: false, reportName: null });
      const applied = collect();
      component.apply();
      expect(applied[0].Name).toBe('');
    });

    it('checks a short new name as a fresh report and applies it without the view warning', () => {
      component.form.controls.Name.setValue('NEWNAME');
      const applied = collect();
      component.apply();
      expect(editorService.isNameUnique).toHaveBeenCalledWith('NEWNAME', 0, 'New Report');
      expect(modalService.show).not.toHaveBeenCalled();
      expect(applied[0].Name).toBe('NEWNAME');
    });

    it('strips trailing underscores from a renamed name before checking it', () => {
      component.form.controls.Name.setValue('NEWNAME__');
      const applied = collect();
      component.apply();
      expect(editorService.isNameUnique).toHaveBeenCalledWith('NEWNAME', 0, 'New Report');
      expect(applied[0].Name).toBe('NEWNAME');
    });

    it('reports a name collision', () => {
      editorService.isNameUnique.and.returnValue(of(false));
      component.form.controls.Name.setValue('TAKEN');
      const applied = collect();
      component.apply();
      expect(component.nameUniqueError()).toBe('TAKEN already exists.  Enter a different name.');
      expect(applied.length).toBe(0);
    });

    it('checks a changed Tracer against other reports and reports a collision', () => {
      editorService.isTracerUnique.and.returnValue(of(false));
      component.form.controls.Tracer.setValue('New Tracer');
      const applied = collect();
      component.apply();
      expect(editorService.isTracerUnique).toHaveBeenCalledWith('New Tracer', 3);
      expect(component.tracerUniqueError()).toBe('Tracer is already defined. Enter another value.');
      expect(applied.length).toBe(0);
    });

    it('does not re-check a Title that only differs by surrounding spaces', () => {
      component.form.controls.FriendlyName.setValue('  My Title  ');
      const applied = collect();
      component.apply();
      expect(editorService.isTitleUnique).not.toHaveBeenCalled();
      expect(applied[0].FriendlyName).toBe('My Title');
    });

    it('keeps the dialog open when the long-name warning is answered No', () => {
      component.form.controls.Name.setValue('A VERY LONG REPORT NAME');
      const applied = collect();
      component.apply();
      answerLongName('No');
      expect(applied.length).toBe(0);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });
  });
});
