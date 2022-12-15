import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QualifyingCriteriaTabComponent } from './qualifying-criteria-tab.component';

describe('QualifyingCriteriaTabComponent', () => {
  let component: QualifyingCriteriaTabComponent;
  let fixture: ComponentFixture<QualifyingCriteriaTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ QualifyingCriteriaTabComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(QualifyingCriteriaTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
