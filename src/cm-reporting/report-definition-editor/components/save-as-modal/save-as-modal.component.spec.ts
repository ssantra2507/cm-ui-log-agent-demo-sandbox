import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReportDefinitionEditorService } from '../../services/report-definition-editor.service';
import { SaveAsModalComponent } from './save-as-modal.component';

describe('SaveAsModalComponent (§4.5 step 1, legacy ReportName.vb Save As)', () => {
  let fixture: ComponentFixture<SaveAsModalComponent>;
  let component: SaveAsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let editorService: jasmine.SpyObj<ReportDefinitionEditorService>;
  let onHidden: Subject<void>;

  const create = (overrides: Partial<SaveAsModalComponent> = {}): SaveAsModalComponent => {
    fixture = TestBed.createComponent(SaveAsModalComponent);
    const comp = fixture.componentInstance;
    comp.currentName = 'EXISTING';
    comp.reportOid = 7;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    onHidden = new Subject();
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: {}, onHidden } as never);
    editorService = jasmine.createSpyObj('ReportDefinitionEditorService', ['isNameUnique']);
    editorService.isNameUnique.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [SaveAsModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
        { provide: ReportDefinitionEditorService, useValue: editorService },
      ],
    }).compileComponents();
    component = create();
  });

  it('onNameChange normalizes punctuation/whitespace and uppercases', () => {
    component.onNameChange('new report!');
    expect(component.newName()).toBe('NEW_REPORT_');
  });

  it('nameFieldError is blank until submitted when the name is blank', () => {
    expect(component.nameFieldError).toBe('');
    component.submitted.set(true);
    expect(component.nameFieldError).toBe('Enter a valid report name.');
  });

  it('live-checks uniqueness after a debounce and reports a collision', fakeAsync(() => {
    editorService.isNameUnique.and.returnValue(of(false));
    component.onNameChange('TAKEN');
    expect(component.checkingName()).toBeTrue();
    tick(300);
    expect(component.checkingName()).toBeFalse();
    expect(component.nameError()).toBe('TAKEN already exists.  Enter a different name.');
  }));

  it('confirm on a blank name reports "Enter a valid report name." instead of starting a round trip', () => {
    component.confirm();
    expect(component.nameFieldError).toBe('Enter a valid report name.');
    expect(editorService.isNameUnique).not.toHaveBeenCalled();
  });

  it('confirm emits the validated name and hides the modal', fakeAsync(() => {
    const named: string[] = [];
    component.named.subscribe((n) => named.push(n));
    component.onNameChange('New Report');
    tick(300);
    component.confirm();
    tick();
    expect(named).toEqual(['NEW_REPORT']);
    expect(modalRef.hide).toHaveBeenCalled();
  }));

  it('confirm refuses a name equal to the current one, even after normalization differs only by case', fakeAsync(() => {
    const named: string[] = [];
    component.named.subscribe((n) => named.push(n));
    component.onNameChange('existing');
    tick(300);
    component.confirm();
    tick();
    expect(named.length).toBe(0);
    expect(component.nameError()).toContain('already exists');
  }));

  it('warns and waits for confirmation on a name over 20 characters, applying only on Yes', fakeAsync(() => {
    const named: string[] = [];
    component.named.subscribe((n) => named.push(n));
    component.onNameChange('A Very Long Report Name');
    tick(300);
    component.confirm();
    tick();
    expect(modalService.show).toHaveBeenCalled();
    (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'No';
    onHidden.next();
    expect(named.length).toBe(0);
  }));

  it('AB#1785311: viewNameWarning false (documents) emits a name over 20 characters without the Yes/No', fakeAsync(() => {
    component = create({ viewNameWarning: false });
    const named: string[] = [];
    component.named.subscribe((n) => named.push(n));
    component.onNameChange('A Very Long Document Name');
    tick(300);
    component.confirm();
    tick();
    expect(modalService.show).not.toHaveBeenCalled();
    expect(named).toEqual(['A_VERY_LONG_DOCUMENT_NAME']);
    expect(modalRef.hide).toHaveBeenCalled();
  }));

  it('close hides without emitting', () => {
    const named: string[] = [];
    component.named.subscribe((n) => named.push(n));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(named.length).toBe(0);
  });

  describe('branch coverage', () => {
    const collect = (): string[] => {
      const named: string[] = [];
      component.named.subscribe((n) => named.push(n));
      return named;
    };

    const keydown = (
      key: string,
      options: { value?: string; selection?: boolean; ctrl?: boolean; meta?: boolean; alt?: boolean; noTarget?: boolean } = {}
    ): { event: KeyboardEvent; prevented: jasmine.Spy } => {
      const input = document.createElement('input');
      input.value = options.value ?? '';
      if (options.selection) {
        input.setSelectionRange(0, 1);
      }
      const prevented = jasmine.createSpy('preventDefault');
      const event = {
        key,
        ctrlKey: !!options.ctrl,
        metaKey: !!options.meta,
        altKey: !!options.alt,
        target: options.noTarget ? null : input,
        preventDefault: prevented,
      } as unknown as KeyboardEvent;
      return { event, prevented };
    };

    describe('live name check', () => {
      it('clearing the field resets the name, the error and the checking state', () => {
        component.onNameChange('NEW');
        component.nameError.set('stale');
        component.onNameChange('   ');
        expect(component.newName()).toBe('');
        expect(component.nameError()).toBe('');
        expect(component.checkingName()).toBeFalse();
      });

      it('ignores a result that arrives for a name the user has since cleared', fakeAsync(() => {
        const result = new Subject<boolean>();
        editorService.isNameUnique.and.returnValue(result);
        component.onNameChange('AAA');
        tick(300);
        component.onNameChange('');
        result.next(false);
        expect(component.nameError()).toBe('');
      }));

      it('a failed check does not block the user', fakeAsync(() => {
        const failing = new Subject<boolean>();
        editorService.isNameUnique.and.returnValue(failing);
        component.onNameChange('AAA');
        tick(300);
        failing.error(new Error('boom'));
        expect(component.checkingName()).toBeFalse();
        expect(component.nameError()).toBe('');
      }));

      it('refuses the current name without asking the server', fakeAsync(() => {
        component.onNameChange('Existing');
        tick(300);
        expect(editorService.isNameUnique).not.toHaveBeenCalled();
        expect(component.nameError()).toBe('EXISTING already exists.  Enter a different name.');
      }));

      it('accepts a unique name', fakeAsync(() => {
        component.onNameChange('Fresh');
        tick(300);
        expect(editorService.isNameUnique).toHaveBeenCalledWith('FRESH', 7, 'Save Report As');
        expect(component.nameError()).toBe('');
      }));
    });

    describe('confirm', () => {
      it('waits while a live check is still running', () => {
        component.onNameChange('Pending');
        component.confirm();
        expect(component.submitted()).toBeTrue();
        expect(editorService.isNameUnique).not.toHaveBeenCalled();
      });

      it('strips trailing underscores before checking and emitting', () => {
        const named = collect();
        component.newName.set('ABC__');
        component.confirm();
        expect(editorService.isNameUnique).toHaveBeenCalledWith('ABC', 7, 'Save Report As');
        expect(component.newName()).toBe('ABC');
        expect(named).toEqual(['ABC']);
      });

      it('treats a name of only underscores as blank', () => {
        component.newName.set('___');
        component.confirm();
        expect(editorService.isNameUnique).not.toHaveBeenCalled();
        expect(component.nameFieldError).toBe('Enter a valid report name.');
      });

      it('reports a failed verification and stays open', () => {
        editorService.isNameUnique.and.returnValue(throwError(() => new Error('boom')));
        const named = collect();
        component.newName.set('NEWNAME');
        component.confirm();
        expect(component.errorMessage()).toBe('Unable to verify the report name. Please try again.');
        expect(component.checkingName()).toBeFalse();
        expect(named.length).toBe(0);
      });

      it('reports a collision found at confirm time', () => {
        editorService.isNameUnique.and.returnValue(of(false));
        const named = collect();
        component.newName.set('TAKEN');
        component.confirm();
        expect(component.nameFieldError).toBe('TAKEN already exists.  Enter a different name.');
        expect(named.length).toBe(0);
      });

      it('emits a long name once the view warning is answered Yes', () => {
        const named = collect();
        component.newName.set('A_VERY_LONG_REPORT_NAME');
        component.confirm();
        (modalService.show.calls.mostRecent().returnValue as { content: { value?: string } }).content.value = 'Yes';
        onHidden.next();
        expect(named).toEqual(['A_VERY_LONG_REPORT_NAME']);
        expect(modalRef.hide).toHaveBeenCalled();
      });

      it('checks a never-saved report against OID 0 and tolerates a missing current name', () => {
        component = create({ reportOid: undefined, currentName: null });
        component.newName.set('ABC');
        component.confirm();
        expect(editorService.isNameUnique).toHaveBeenCalledWith('ABC', 0, 'Save Report As');
      });
    });

    describe('onNameInput', () => {
      it('normalizes the typed value and writes it back to the input', () => {
        const input = document.createElement('input');
        input.value = 'a b!';
        component.onNameInput({ target: input } as unknown as Event);
        expect(component.newName()).toBe('A_B_');
        expect(input.value).toBe('A_B_');
      });

      it('treats an event without a target as an empty value', () => {
        component.onNameChange('NEW');
        component.onNameInput({ target: null } as unknown as Event);
        expect(component.newName()).toBe('');
      });
    });

    describe('onNameKeydown (25-character hard stop)', () => {
      const full = 'A'.repeat(25);

      it('blocks another character at the limit', () => {
        const { event, prevented } = keydown('b', { value: full });
        component.onNameKeydown(event);
        expect(prevented).toHaveBeenCalled();
      });

      it('allows typing over a selection at the limit', () => {
        const { event, prevented } = keydown('b', { value: full, selection: true });
        component.onNameKeydown(event);
        expect(prevented).not.toHaveBeenCalled();
      });

      it('allows a character below the limit', () => {
        const { event, prevented } = keydown('b', { value: 'ABC' });
        component.onNameKeydown(event);
        expect(prevented).not.toHaveBeenCalled();
      });

      it('never blocks navigation keys or shortcuts', () => {
        ['Backspace', 'ArrowLeft'].forEach((key) => {
          const { event, prevented } = keydown(key, { value: full });
          component.onNameKeydown(event);
          expect(prevented).not.toHaveBeenCalled();
        });
        [{ ctrl: true }, { meta: true }, { alt: true }].forEach((modifier) => {
          const { event, prevented } = keydown('v', { value: full, ...modifier });
          component.onNameKeydown(event);
          expect(prevented).not.toHaveBeenCalled();
        });
      });

      it('falls back to the current name length when there is no input element', () => {
        component.newName.set(full);
        const { event, prevented } = keydown('b', { noTarget: true });
        component.onNameKeydown(event);
        expect(prevented).toHaveBeenCalled();
      });
    });
  });
});
