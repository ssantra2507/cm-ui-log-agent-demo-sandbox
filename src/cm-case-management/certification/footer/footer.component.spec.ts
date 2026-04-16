import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FooterComponent } from './footer.component';

describe('FooterComponent', () => {
  let component: FooterComponent;
  let fixture: ComponentFixture<FooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FooterComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(FooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have disabledStatus default to false', () => {
    expect(component.disabledStatus).toBeFalse();
  });

  it('should have isInquiry undefined by default', () => {
    expect(component.isInquiry).toBeUndefined();
  });

  it('should emit saveCallback with true when saveForm is called with true', () => {
    spyOn(component.saveCallback, 'emit');
    component.saveForm(true);
    expect(component.saveCallback.emit).toHaveBeenCalledWith(true);
  });

  it('should emit saveCallback with false when saveForm is called with false', () => {
    spyOn(component.saveCallback, 'emit');
    component.saveForm(false);
    expect(component.saveCallback.emit).toHaveBeenCalledWith(false);
  });

  it('should emit cancelCallback when cancelForm is called', () => {
    spyOn(component.cancelCallback, 'emit');
    component.cancelForm();
    expect(component.cancelCallback.emit).toHaveBeenCalled();
  });
});
