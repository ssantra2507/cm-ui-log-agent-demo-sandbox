import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusRestrictionModalComponent } from './focus-restriction-modal.component';

describe('FocusRestrictionModalComponent', () => {
  let component: FocusRestrictionModalComponent;
  let fixture: ComponentFixture<FocusRestrictionModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FocusRestrictionModalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FocusRestrictionModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
