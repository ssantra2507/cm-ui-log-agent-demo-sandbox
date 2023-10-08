import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusRestrictionFieldComponent } from './focus-restriction-field.component';

describe('FocusRestrictionFieldComponent', () => {
  let component: FocusRestrictionFieldComponent;
  let fixture: ComponentFixture<FocusRestrictionFieldComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FocusRestrictionFieldComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FocusRestrictionFieldComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
