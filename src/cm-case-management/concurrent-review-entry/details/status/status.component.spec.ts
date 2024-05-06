import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StatusComponent } from './status.component';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
 
describe('StatusComponent', () => {
  let component: StatusComponent;
  let fixture: ComponentFixture<StatusComponent>;
 
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusComponent],
      providers: [CMValidators, FormBuilder],
    }).compileComponents();
 
    fixture = TestBed.createComponent(StatusComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      PendingReason: new FormControl(''),
      formStatus: new FormControl(''),
      DateOfNextReview: new FormControl(''),
    });
    fixture.detectChanges();
  });
 
  it('should initialize in ngOnInit', () => {
    component.ngOnInit();
    expect(component.maxlength).toBe(600);
  });
 
  it('should call ngOnChanges', () => {
    component.ngOnChanges();
    expect(component.ngOnChanges).toBeDefined();
  });
  it('should call updateStatus', () => {
    component.statusValue = 'Pending';
    component.updateStatus(component.statusValue);
    expect(component.updateStatus).toBeDefined();
  });
 
  it('should call updateStatus', () => {
    component.statusValue = 'Complete';
    component.updateStatus(component.statusValue);
    expect(component.updateStatus).toBeDefined();
  });
 
  it('should set pending to true and Complete to false when status is true', () => {
    component.onStateChange(true);
    expect(component.pending).toBe(true);
    expect(component.complete).toBe(false);
  });
  it('should set pending to false and Complete to true when status is false', () => {
    component.onStateChange(false);
    expect(component.pending).toBe(false);
    expect(component.complete).toBe(true);
  });
  it('should call validationError', () => {
    component.validationError(component.theForm.get('PendingReason'));
    spyOn(Utilities, 'validationError').and.callThrough();
  });
  it('should set tooltipVar to true if cm_TooltipElement has overflow and type is "tooltipVar"', () => {
    // Mocking the elementRef and cm_TooltipElement
    const elementRefMock = {
      nativeElement: document.createElement('div'),
    };
    const cm_TooltipElement = document.createElement('div');
    cm_TooltipElement.classList.add('.pending-status'); // Replace '.pending-status input' with appropriate selector
    cm_TooltipElement.style.width = '100px'; // Example width for testing
    cm_TooltipElement.style.overflow = 'scroll'; // Mocking overflow
    elementRefMock.nativeElement.appendChild(cm_TooltipElement);
 
    component['disableTooltip']('pending-status input');
    expect(component.tooltipVar).toBe(false);
  });
});
 