import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RipNoteComponent } from './note.component';

describe('RipNoteComponent', () => {
  let fixture: ComponentFixture<RipNoteComponent>;
  let component: RipNoteComponent;

  const setUp = (message: string, type?: 'info' | 'warning', testId?: string): void => {
    fixture.componentRef.setInput('message', message);
    if (type !== undefined) {
      fixture.componentRef.setInput('type', type);
    }
    if (testId !== undefined) {
      fixture.componentRef.setInput('testId', testId);
    }
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RipNoteComponent] });
    fixture = TestBed.createComponent(RipNoteComponent);
    component = fixture.componentInstance;
  });

  it('renders the message text', () => {
    setUp('Add the Worklist Rule to the grid first.');
    expect(fixture.nativeElement.querySelector('.rip-note__text').textContent.trim()).toBe(
      'Add the Worklist Rule to the grid first.'
    );
  });

  it('defaults to type "info": no warning class, role "note", the info icon', () => {
    setUp('An informational note.');
    expect(component.type()).toBe('info');
    const host: HTMLElement = fixture.nativeElement.querySelector('.rip-note');
    expect(host.classList.contains('rip-note--warning')).toBeFalse();
    expect(host.getAttribute('role')).toBe('note');
    expect((fixture.nativeElement.querySelector('sympl-icon') as unknown as { name: string }).name).toBe('si-info');
  });

  it('type "warning" adds the warning class, role "alert", and the warning-triangle icon', () => {
    setUp('A warning note.', 'warning');
    const host: HTMLElement = fixture.nativeElement.querySelector('.rip-note');
    expect(host.classList.contains('rip-note--warning')).toBeTrue();
    expect(host.getAttribute('role')).toBe('alert');
    expect((fixture.nativeElement.querySelector('sympl-icon') as unknown as { name: string }).name).toBe('si-alert-triangle');
  });

  it('defaults testId to "rip-note" and reflects a custom testId', () => {
    setUp('A note.');
    expect(fixture.nativeElement.querySelector('.rip-note').getAttribute('data-testid')).toBe('rip-note');

    setUp('A note.', 'info', 'rip-process-focus-study-note');
    expect(fixture.nativeElement.querySelector('.rip-note').getAttribute('data-testid')).toBe('rip-process-focus-study-note');
  });
});
