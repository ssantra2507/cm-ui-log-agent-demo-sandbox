import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StaticdropdownComponent } from './staticdropdown.component';

describe('StaticdropdownComponent', () => {
  let component: StaticdropdownComponent;
  let fixture: ComponentFixture<StaticdropdownComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [StaticdropdownComponent]
    });
    fixture = TestBed.createComponent(StaticdropdownComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
