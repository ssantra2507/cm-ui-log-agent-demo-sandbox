import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { DatatableTypeComponent } from './grid-type.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('DatatableTypeComponent', () => {
  let component: DatatableTypeComponent;
  let fixture: ComponentFixture<DatatableTypeComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [DatatableTypeComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DatatableTypeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
