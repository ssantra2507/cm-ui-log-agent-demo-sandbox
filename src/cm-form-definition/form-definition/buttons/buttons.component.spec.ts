import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ButtonsTabComponent } from './buttons.component';
import { ButtonsTestIds } from './buttons.testids';

describe('ButtonsTabComponent', () => {
  let component: ButtonsTabComponent;
  let fixture: ComponentFixture<ButtonsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ButtonsTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ButtonsTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it(`Should call tertiary button `, () => {
    let button = (HTMLButtonElement = fixture.nativeElement.querySelector('sympl-tertiary-button'));
    button.click();
    expect(component.onCancel).toHaveBeenCalled;
  });

  it(`Should call secondary button `, () => {
    let button = (HTMLButtonElement = fixture.nativeElement.querySelector('sympl-secondary-button'));
    button.click();
    expect(component.onSaveCont).toHaveBeenCalled;
  });

  it(`Should call primary button `, () => {
    let button = (HTMLButtonElement = fixture.nativeElement.querySelector('sympl-primary-button'));
    button.click();
    expect(component.onSaveClose).toHaveBeenCalled;
  });

  it('sympl-tertiary-button', () => {
    const expectedButtonName = 'Cancel';
    const buttonElement: HTMLButtonElement = fixture.nativeElement.querySelector('sympl-tertiary-button');
    expect(buttonElement).toBeTruthy();
    expect(buttonElement.getAttribute('text')).toEqual(expectedButtonName);
  });
  it('sympl-secondary-button', () => {
    const expectedButtonName = 'Save';
    const buttonElement: HTMLButtonElement = fixture.nativeElement.querySelector('sympl-secondary-button');
    expect(buttonElement).toBeTruthy();
    expect(buttonElement.getAttribute('text')).toEqual(expectedButtonName);
  });
  it('sympl-primary-button', () => {
    const expectedButtonName = 'Save & close';
    const buttonElement: HTMLButtonElement = fixture.nativeElement.querySelector('sympl-primary-button');
    expect(buttonElement).toBeTruthy();
    expect(buttonElement.getAttribute('text')).toEqual(expectedButtonName);
  });
  it('should emit formClose event when onCancel is called', () => {
    spyOn(component.formClose, 'emit');
    component.onCancel();
    expect(component.formClose.emit).toHaveBeenCalled();
  });
  it('should emit formSave&Continue event when onSave&Continue is called', () => {
    spyOn(component.formSaveAndContinue, 'emit');
    component.onSaveCont();
    expect(component.formSaveAndContinue.emit).toHaveBeenCalled();
  });
  it('should emit formSave&Close event when onSave&Continue is called', () => {
    spyOn(component.formSaveAndClose, 'emit');
    component.onSaveClose();
    expect(component.formSaveAndClose.emit).toHaveBeenCalled();
  });

  describe('inquiry mode', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('isInquiryMode', true);
      fixture.detectChanges();
    });

    it('should render only the tagged Close button', () => {
      const close: HTMLElement = fixture.nativeElement.querySelector(`[data-testid="${ButtonsTestIds.closeBtn}"]`);
      expect(close?.getAttribute('text')).toBe('Close');
      expect(fixture.nativeElement.querySelector(`[data-testid="${ButtonsTestIds.saveBtn}"]`)).toBeNull();
    });

    /** Replicates `cm-form-footer`: every button — the lone `Close` included — carries `button-pad`, so the
     * rightmost button sits at the same inset in inquiry mode as `Save & close` does in edit mode. */
    it('should give the Close button the same button-pad as cm-form-footer', () => {
      const close: HTMLElement = fixture.nativeElement.querySelector(`[data-testid="${ButtonsTestIds.closeBtn}"]`);
      expect(close.classList).toContain('button-pad');
    });

    it('should emit formClose when Close is clicked', () => {
      spyOn(component.formClose, 'emit');
      fixture.nativeElement.querySelector(`[data-testid="${ButtonsTestIds.closeBtn}"]`).click();
      expect(component.formClose.emit).toHaveBeenCalled();
    });
  });
});
