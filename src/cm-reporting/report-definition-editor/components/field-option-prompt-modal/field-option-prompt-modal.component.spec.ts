import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { FieldOptionPromptModalComponent } from './field-option-prompt-modal.component';

describe('FieldOptionPromptModalComponent (legacy FieldSelectionDialog ChooseN)', () => {
  let fixture: ComponentFixture<FieldOptionPromptModalComponent>;
  let component: FieldOptionPromptModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const value = (v: string | number): Event => new CustomEvent('x', { detail: v });

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [FieldOptionPromptModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    fixture = TestBed.createComponent(FieldOptionPromptModalComponent);
    component = fixture.componentInstance;
    component.title = 'Trim By';
    component.label = 'Characters To Trim';
    component.fieldName = 'SSN';
    fixture.detectChanges();
  });

  it('renders the title, label and field', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Trim By');
    expect(text).toContain('SSN');
  });

  it('keeps digits only and needs a whole number above zero', () => {
    component.onValue(value('a1b2'));
    expect(component.value()).toBe('12');
    expect(component.valid()).toBeTrue();
    component.onValue(value('0'));
    expect(component.valid()).toBeFalse();
    component.onValue(value(''));
    expect(component.valid()).toBeFalse();
    component.onValue(new CustomEvent('x'));
    expect(component.value()).toBe('');
  });

  it('OK emits the number (leading zeros dropped) and closes; nothing while invalid', () => {
    const emitted: string[] = [];
    component.confirmed.subscribe((v) => emitted.push(v));
    component.ok();
    expect(emitted).toEqual([]);
    expect(modalRef.hide).not.toHaveBeenCalled();
    component.onValue(value('007'));
    component.ok();
    expect(emitted).toEqual(['7']);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('close hides without emitting, and destroy completes the emitter', () => {
    let completed = false;
    component.confirmed.subscribe({ complete: () => (completed = true) });
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    fixture.destroy();
    expect(completed).toBeTrue();
  });
});
