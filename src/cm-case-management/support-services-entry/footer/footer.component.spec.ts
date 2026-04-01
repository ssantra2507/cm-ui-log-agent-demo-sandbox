import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FooterComponent } from './footer.component';

describe('FooterComponent', () => {
  let component: FooterComponent;
  let fixture: ComponentFixture<FooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FooterComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('default values', () => {
    it('should have isInquiry as undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });

    it('should have disabledStatus as false by default', () => {
      expect(component.disabledStatus).toBeFalse();
    });

    it('should have menuOptions with two items', () => {
      expect(component.menuOptions.length).toBe(2);
      expect(component.menuOptions[0].key).toBe('Save & close');
      expect(component.menuOptions[1].key).toBe('Save & add new entry');
    });
  });

  describe('getSelectedItem', () => {
    it('should call saveForm with true when detail is "Save & close"', () => {
      const saveFormSpy = spyOn(component, 'saveForm');
      component.getSelectedItem({ detail: 'Save & close' });
      expect(saveFormSpy).toHaveBeenCalledWith(true);
    });

    it('should call saveForm with null when detail is not "Save & close"', () => {
      const saveFormSpy = spyOn(component, 'saveForm');
      component.getSelectedItem({ detail: 'Save & add new entry' });
      expect(saveFormSpy).toHaveBeenCalledWith(null);
    });

    it('should call saveForm with null for any other detail value', () => {
      const saveFormSpy = spyOn(component, 'saveForm');
      component.getSelectedItem({ detail: 'other' });
      expect(saveFormSpy).toHaveBeenCalledWith(null);
    });
  });

  describe('saveForm', () => {
    it('should emit saveCallback with the provided action (true)', () => {
      const emitSpy = spyOn(component.saveCallback, 'emit');
      component.saveForm(true);
      expect(emitSpy).toHaveBeenCalledWith(true);
    });

    it('should emit saveCallback with the provided action (false)', () => {
      const emitSpy = spyOn(component.saveCallback, 'emit');
      component.saveForm(false);
      expect(emitSpy).toHaveBeenCalledWith(false);
    });

    it('should emit saveCallback with null action', () => {
      const emitSpy = spyOn(component.saveCallback, 'emit');
      component.saveForm(null);
      expect(emitSpy).toHaveBeenCalledWith(null);
    });
  });

  describe('cancelForm', () => {
    it('should emit cancelCallback', () => {
      const emitSpy = spyOn(component.cancelCallback, 'emit');
      component.cancelForm();
      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
