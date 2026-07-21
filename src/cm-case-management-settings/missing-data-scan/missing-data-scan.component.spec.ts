import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MissingDataScanComponent } from './missing-data-scan.component';

describe('MissingDataScanComponent', () => {
  let component: MissingDataScanComponent;
  let fixture: ComponentFixture<MissingDataScanComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissingDataScanComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MissingDataScanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize theForm with numberOfDays control', () => {
    expect(component.theForm).toBeDefined();
    expect(component.theForm.get('numberOfDays')).toBeTruthy();
  });
});
