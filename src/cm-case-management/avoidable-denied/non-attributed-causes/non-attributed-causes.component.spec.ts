import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NonAttributedCausesComponent } from './non-attributed-causes.component';
import { FormControl, FormGroup } from '@angular/forms';

describe('NonAttributedCausesComponent', () => {
  let component: NonAttributedCausesComponent;
  let fixture: ComponentFixture<NonAttributedCausesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NonAttributedCausesComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(NonAttributedCausesComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      NonAttributedCause: new FormControl(''),
      NonAttributedCauseDays: new FormControl(''),
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
