import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusRestrictionInnerModalComponent } from './focus-restriction-inner-modal.component';

describe('FocusRestrictionInnerModalComponent', () => {
  let component: FocusRestrictionInnerModalComponent;
  let fixture: ComponentFixture<FocusRestrictionInnerModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FocusRestrictionInnerModalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FocusRestrictionInnerModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
