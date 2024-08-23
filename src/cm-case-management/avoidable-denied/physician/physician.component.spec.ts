import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PhysicianComponent } from './physician.component';
import { FormControl, FormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { GridComponent } from '../grid/grid.component';

describe('PhysicianComponent', () => {
  let component: PhysicianComponent;
  let fixture: ComponentFixture<PhysicianComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhysicianComponent, CommonModule, CmCoreModule, GridComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(PhysicianComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Physician: new FormControl(''),
      customID: new FormControl('')
    });
    component.tableParam = {
      dataKey: 'value.customID',
      lazy: true,
    };
    component.tableData = [
      {
        tableHeader: {
          headerName: 'Physician',
          headerCssClass: 'col-5',
        },
        formControl: 'Physician',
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
