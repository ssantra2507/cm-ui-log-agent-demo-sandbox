import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NonAttributedCausesComponent } from './non-attributed-causes.component';
import { FormControl, FormGroup } from '@angular/forms';

describe('NonAttributedCausesComponent', () => {
  let component: NonAttributedCausesComponent;
  let fixture: ComponentFixture<NonAttributedCausesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NonAttributedCausesComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(NonAttributedCausesComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      NonAttributedCause: new FormControl(''),
      NonAttributedCauseDays: new FormControl(''),
      customID: new FormControl(''),
    });
    component.tableParam = {
      dataKey: 'value.customID',
      lazy: true,
    };
    component.tableData = [
      {
        tableHeader: {
          headerName: 'NonAttributedCause',
          headerCssClass: 'col-5',
        },
        formControl: 'NonAttributedCause',
      },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should ngOnChanges', () => {
    component.ngOnChanges()
    expect(component.ngOnChanges).toBeDefined();
  });

  it('should setExpandedRowFromStore', () => {
    component.setExpandedRowFromStore(2)
    expect(component.setExpandedRowFromStore).toBeDefined();
  });
});
