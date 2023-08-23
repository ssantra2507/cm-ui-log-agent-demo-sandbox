import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TextcharcountComponent } from './textcharcount.component';

describe('TextcharcountComponent', () => {
  let component: TextcharcountComponent;
  let fixture: ComponentFixture<TextcharcountComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ TextcharcountComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TextcharcountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
