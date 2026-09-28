
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { ComponentCriteriaComponent } from './component-criteria.component';

describe('ComponentCriteriaComponent', () => {
  let component: ComponentCriteriaComponent;
  let fixture: ComponentFixture<ComponentCriteriaComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [ComponentCriteriaComponent],
      providers: [{ provide: BsModalRef, useValue: mockModalRef }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ComponentCriteriaComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default the componentName and criteriaText to empty strings', () => {
    expect(component.componentName).toBe('');
    expect(component.criteriaText).toBe('');
  });

  it('should render the component name in the heading when provided', () => {
    component.componentName = 'Red Blood Cells';
    fixture.detectChanges();
    const header: HTMLElement = fixture.nativeElement.querySelector('.modal-header');
    expect(header.textContent).toContain('Component Criteria');
    expect(header.textContent).toContain('Red Blood Cells');
  });

  it('should render the criteria text when present', () => {
    component.criteriaText = 'Transfuse when Hgb < 7.';
    fixture.detectChanges();
    const body: HTMLElement = fixture.nativeElement.querySelector('.criteria-text');
    expect(body).toBeTruthy();
    expect(body.textContent).toContain('Transfuse when Hgb < 7.');
  });

  it('should show the empty-state message when no criteria are configured', () => {
    component.criteriaText = '';
    fixture.detectChanges();
    const empty: HTMLElement = fixture.nativeElement.querySelector('.text-muted');
    expect(empty).toBeTruthy();
    expect(empty.textContent).toContain('No criteria have been configured for this component.');
    expect(fixture.nativeElement.querySelector('.criteria-text')).toBeNull();
  });

  it('should hide the modal on close()', () => {
    component.close();
    expect(mockModalRef.hide).toHaveBeenCalled();
  });
});
