import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { IndicatorActiveModalComponent } from './indicator-active-modal.component';
import { IndicatorActiveModalTestIds } from './indicator-active-modal.testids';

describe('IndicatorActiveModalComponent', () => {
  let component: IndicatorActiveModalComponent;
  let fixture: ComponentFixture<IndicatorActiveModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const el = (testId: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLElement;

  const setup = (activate: boolean): void => {
    fixture = TestBed.createComponent(IndicatorActiveModalComponent);
    component = fixture.componentInstance;
    component.activate = activate;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [IndicatorActiveModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
  });

  it('exposes the test ids', () => {
    setup(true);
    expect(component.testIds).toEqual(IndicatorActiveModalTestIds);
  });

  it('shows the activate copy', () => {
    setup(true);
    expect(el(IndicatorActiveModalTestIds.title).textContent).toContain('Activate rule');
    expect(el(IndicatorActiveModalTestIds.message).textContent).toContain('included in the next scheduled processing run');
    expect((el(IndicatorActiveModalTestIds.confirm) as HTMLElement & { text: string }).text).toBe('Activate');
    expect(el(IndicatorActiveModalTestIds.confirm).classList).not.toContain('iam-confirm--warning');
  });

  it('shows the deactivate copy with the same button styling as activate', () => {
    setup(false);
    expect(el(IndicatorActiveModalTestIds.title).textContent).toContain('Deactivate rule');
    expect(el(IndicatorActiveModalTestIds.message).textContent).toContain('excluded from scheduled background processing');
    expect((el(IndicatorActiveModalTestIds.confirm) as HTMLElement & { text: string }).text).toBe('Deactivate');
    expect(el(IndicatorActiveModalTestIds.confirm).tagName.toLowerCase()).toBe('sympl-primary-button');
    expect(el(IndicatorActiveModalTestIds.confirm).classList).not.toContain('iam-confirm--warning');
  });

  it('confirms and hides on the confirm button', () => {
    setup(true);
    el(IndicatorActiveModalTestIds.confirm).click();
    expect(component.confirmed).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('hides without confirming on Cancel', () => {
    setup(false);
    el(IndicatorActiveModalTestIds.cancel).click();
    expect(component.confirmed).toBeFalse();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('hides without confirming on the close icon', () => {
    setup(true);
    el(IndicatorActiveModalTestIds.close).click();
    expect(component.confirmed).toBeFalse();
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
