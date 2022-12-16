import { SimpleChange, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';

import { QualifyingCriteriaTabComponent } from './qualifying-criteria-tab.component';

describe('QualifyingCriteriaTabComponent', () => {
  let component: QualifyingCriteriaTabComponent;
  let fixture: ComponentFixture<QualifyingCriteriaTabComponent>;
 
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [QualifyingCriteriaTabComponent],
      providers: [FormBuilder],
    }).compileComponents();

    fixture = TestBed.createComponent(QualifyingCriteriaTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
