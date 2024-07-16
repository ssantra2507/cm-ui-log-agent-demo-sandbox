import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LineTabComponent } from './line-tab.component';

describe('LineTabComponent', () => {
  let component: LineTabComponent;
  let fixture: ComponentFixture<LineTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ LineTabComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LineTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
