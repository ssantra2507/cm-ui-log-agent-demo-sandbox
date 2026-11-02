import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { PreviewCountModalComponent } from './preview-count-modal.component';

fdescribe('PreviewCountModalComponent (Compile ▾ → Preview entry-count prompt)', () => {
  let fixture: ComponentFixture<PreviewCountModalComponent>;
  let component: PreviewCountModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });

  const create = (current = 0): PreviewCountModalComponent => {
    fixture = TestBed.createComponent(PreviewCountModalComponent);
    fixture.componentInstance.current = current;
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [PreviewCountModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    component = create();
  });

  it('defaults to 10 when there is no current sample size', () => {
    expect(component.count()).toBe(10);
  });

  it('seeds from the current sample size when it is already a valid preview count', () => {
    component = create(50);
    expect(component.count()).toBe(50);
  });

  it('seeds from 0 (no limit) rather than falling back to the default', () => {
    component = create(0);
    expect(component.count()).toBe(0);
  });

  it('falls back to the default when current is 1, the only invalid preview count', () => {
    component = create(1);
    expect(component.count()).toBe(10);
  });

  it('rejects a value outside 0 or 2-1000, or a non-integer', () => {
    component.onCount(detail(1));
    expect(component.error()).toContain('2 to 1000');
    component.onCount(detail(1001));
    expect(component.error()).not.toBe('');
    component.onCount(detail('abc'));
    expect(component.error()).not.toBe('');
  });

  it('preview is blocked when invalid, and sets submitted', () => {
    component.onCount(detail(1));
    const confirmed: number[] = [];
    component.confirmed.subscribe((n) => confirmed.push(n));
    component.preview();
    expect(confirmed.length).toBe(0);
    expect(component.submitted()).toBeTrue();
  });

  it('preview emits 0 (no limit) as a valid count', () => {
    component.onCount(detail(0));
    expect(component.error()).toBe('');
    const confirmed: number[] = [];
    component.confirmed.subscribe((n) => confirmed.push(n));
    component.preview();
    expect(confirmed).toEqual([0]);
  });

  it('preview emits the count and hides the modal when valid', () => {
    component.onCount(detail(25));
    const confirmed: number[] = [];
    component.confirmed.subscribe((n) => confirmed.push(n));
    component.preview();
    expect(confirmed).toEqual([25]);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('close hides without emitting', () => {
    const confirmed: number[] = [];
    component.confirmed.subscribe((n) => confirmed.push(n));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(confirmed.length).toBe(0);
  });
});
