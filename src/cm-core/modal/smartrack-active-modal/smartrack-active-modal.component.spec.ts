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

  it('merges a copy override over the defaults', () => {
    fixture = TestBed.createComponent(SmarTrackActiveModalComponent);
    component = fixture.componentInstance;
    component.activate = true;
    component.copy = { activate: { message: 'Custom message.' } };
    fixture.detectChanges();
    expect(el(SmarTrackActiveModalTestIds.message).textContent).toContain('Custom message.');
    expect(el(SmarTrackActiveModalTestIds.title).textContent).toContain('Activate rule');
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

  describe('prototype spacing', () => {
    const style = (testId: string): CSSStyleDeclaration => getComputedStyle(el(testId));
    const padding = (s: CSSStyleDeclaration): string =>
      [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' ');

    beforeEach(() => setup(false));

    it('pads the header 16px by 24px', () => {
      expect(padding(getComputedStyle(el(SmarTrackActiveModalTestIds.modal).querySelector('.iam-header') as HTMLElement))).toBe(
        '16px 24px 16px 24px',
      );
    });

    it('pads the message 20px by 24px with relaxed 14px text', () => {
      const s = style(SmarTrackActiveModalTestIds.message);
      expect(padding(s)).toBe('20px 24px 20px 24px');
      expect(s.fontSize).toBe('14px');
      expect(s.lineHeight).toBe('22.75px');
    });

    it('pads the footer 16px by 24px with a 12px button gap', () => {
      const s = getComputedStyle(el(SmarTrackActiveModalTestIds.modal).querySelector('.iam-footer') as HTMLElement);
      expect(padding(s)).toBe('16px 24px 16px 24px');
      expect(s.columnGap).toBe('12px');
    });

    it('renders a bold 16px title', () => {
      const s = style(SmarTrackActiveModalTestIds.title);
      expect(s.fontSize).toBe('16px');
      expect(s.fontWeight).toBe('700');
    });

    it('gives the close icon a 4px rounded hit area', () => {
      const s = style(SmarTrackActiveModalTestIds.close);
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
      const { dialog, content } = shell('smartrack-active-dialog');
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
