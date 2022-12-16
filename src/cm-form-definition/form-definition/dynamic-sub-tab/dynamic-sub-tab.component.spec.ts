import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DynamicSubTabComponent } from './dynamic-sub-tab.component';

describe('DynamicSubTabComponent', () => {
  let component: DynamicSubTabComponent;
  let fixture: ComponentFixture<DynamicSubTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DynamicSubTabComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DynamicSubTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
