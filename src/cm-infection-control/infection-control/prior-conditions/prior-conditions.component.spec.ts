import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PriorConditionsComponent } from './prior-conditions.component';

describe('PriorConditionsComponent', () => {
  let component: PriorConditionsComponent;
  let fixture: ComponentFixture<PriorConditionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ PriorConditionsComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PriorConditionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
