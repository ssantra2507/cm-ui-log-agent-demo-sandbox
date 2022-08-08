import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { FormlyCategoricalComponent } from './formly-categorical.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('FormlyCategoricalComponent', () => {
  let component: FormlyCategoricalComponent;
  let fixture: ComponentFixture<FormlyCategoricalComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyCategoricalComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyCategoricalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
