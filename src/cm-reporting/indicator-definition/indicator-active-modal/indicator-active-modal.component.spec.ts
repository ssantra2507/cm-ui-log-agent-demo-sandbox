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

  describe('prototype spacing', () => {
    const style = (testId: string): CSSStyleDeclaration => getComputedStyle(el(testId));
    const padding = (s: CSSStyleDeclaration): string =>
      [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' ');

    beforeEach(() => setup(false));

    it('pads the header 16px by 24px', () => {
      expect(padding(getComputedStyle(el(IndicatorActiveModalTestIds.modal).querySelector('.iam-header') as HTMLElement))).toBe(
        '16px 24px 16px 24px',
      );
    });

    it('pads the message 20px by 24px with relaxed 14px text', () => {
      const s = style(IndicatorActiveModalTestIds.message);
      expect(padding(s)).toBe('20px 24px 20px 24px');
      expect(s.fontSize).toBe('14px');
      expect(s.lineHeight).toBe('22.75px');
    });

    it('pads the footer 16px by 24px with a 12px button gap', () => {
      const s = getComputedStyle(el(IndicatorActiveModalTestIds.modal).querySelector('.iam-footer') as HTMLElement);
      expect(padding(s)).toBe('16px 24px 16px 24px');
      expect(s.columnGap).toBe('12px');
    });

    it('renders a bold 16px title', () => {
      const s = style(IndicatorActiveModalTestIds.title);
      expect(s.fontSize).toBe('16px');
      expect(s.fontWeight).toBe('700');
    });

    it('gives the close icon a 4px rounded hit area', () => {
      const s = style(IndicatorActiveModalTestIds.close);
      expect(padding(s)).toBe('4px 4px 4px 4px');
      expect(s.borderRadius).toBe('4px');
      expect(s.cursor).toBe('pointer');
    });
  });

  describe('dialog shell (cm-core/styles/modal.scss)', () => {
    let host: HTMLElement;

    const shell = (dialogClass: string): { dialog: HTMLElement; content: HTMLElement } => {
      host = document.createElement('div');
      host.innerHTML = `<div class="modal-dialog ${dialogClass}"><div class="modal-content"></div></div>`;
      document.body.appendChild(host);
      const dialog = host.firstElementChild as HTMLElement;
      return { dialog, content: dialog.firstElementChild as HTMLElement };
    };

    afterEach(() => host.remove());

    it('sizes the active dialog to 440px with a 4px radius and shadow', () => {
      const { dialog, content } = shell('indicator-active-dialog');
      expect(getComputedStyle(dialog).maxWidth).toBe('440px');
      const s = getComputedStyle(content);
      expect(s.borderTopLeftRadius).toBe('4px');
      expect(s.borderBottomRightRadius).toBe('4px');
      expect(s.boxShadow).not.toBe('none');
    });

    it('leaves the details dialog at 480px', () => {
      const { dialog, content } = shell('indicator-details-dialog');
      expect(getComputedStyle(dialog).maxWidth).toBe('480px');
      expect(getComputedStyle(content).borderBottomRightRadius).toBe('10px');
    });
  });
});
