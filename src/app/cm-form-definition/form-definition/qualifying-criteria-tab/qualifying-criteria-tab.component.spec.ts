import {  SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';

import { QualifyingCriteriaTabComponent } from './qualifying-criteria-tab.component';

xdescribe('QualifyingCriteriaTabComponent', () => {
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
    component.description = 'wjw';
    expect(component).toBeTruthy();
  });

  xdescribe(`ngOnChanges`, () => {
    it(`when description has some value and having some changes`, () => {
      component.description = 'HVGDUYGU\r\n';
      const changes: SimpleChanges = {
        description: {
          currentValue: 'HVGDUYGU\r\n',
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
      };
      component.ngOnChanges(changes);
    });
  });
});
