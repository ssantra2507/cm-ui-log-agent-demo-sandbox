import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { SmarTrackActiveModalComponent } from './smartrack-active-modal.component';
import { SmarTrackActiveModalTestIds } from './smartrack-active-modal.testids';

describe('SmarTrackActiveModalComponent', () => {
  let component: SmarTrackActiveModalComponent;
  let fixture: ComponentFixture<SmarTrackActiveModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const el = (testId: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLElement;

  const setup = (activate: boolean): void => {
    fixture = TestBed.createComponent(SmarTrackActiveModalComponent);
    component = fixture.componentInstance;
    component.activate = activate;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [SmarTrackActiveModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
  });

  it('exposes the test ids', () => {
    setup(true);
    expect(component.testIds).toEqual(SmarTrackActiveModalTestIds);
  });

  it('shows the activate copy', () => {
    setup(true);
    expect(el(SmarTrackActiveModalTestIds.title).textContent).toContain('Activate rule');
    expect(el(SmarTrackActiveModalTestIds.message).textContent).toContain('included in the next scheduled processing run');
    expect((el(SmarTrackActiveModalTestIds.confirm) as HTMLElement & { text: string }).text).toBe('Activate');
    expect(el(SmarTrackActiveModalTestIds.confirm).classList).not.toContain('iam-confirm--warning');
  });

  it('shows the deactivate copy with the same button styling as activate', () => {
    setup(false);
    expect(el(SmarTrackActiveModalTestIds.title).textContent).toContain('Deactivate rule');
    expect(el(SmarTrackActiveModalTestIds.message).textContent).toContain('excluded from scheduled background processing');
    expect((el(SmarTrackActiveModalTestIds.confirm) as HTMLElement & { text: string }).text).toBe('Deactivate');
    expect(el(SmarTrackActiveModalTestIds.confirm).tagName.toLowerCase()).toBe('sympl-primary-button');
    expect(el(SmarTrackActiveModalTestIds.confirm).classList).not.toContain('iam-confirm--warning');
  });

  it('confirms and hides on the confirm button', () => {
    setup(true);
    el(SmarTrackActiveModalTestIds.confirm).click();
    expect(component.confirmed).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('hides without confirming on Cancel', () => {
    setup(false);
    el(SmarTrackActiveModalTestIds.cancel).click();
    expect(component.confirmed).toBeFalse();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('hides without confirming on the close icon', () => {
    setup(true);
    el(SmarTrackActiveModalTestIds.close).click();
    expect(component.confirmed).toBeFalse();
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
