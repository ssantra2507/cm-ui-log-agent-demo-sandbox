import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectFromListComponent } from './select-from-list.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('SelectFromListComponent', () => {
  let component: SelectFromListComponent;
  let fixture: ComponentFixture<SelectFromListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SelectFromListComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SelectFromListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
