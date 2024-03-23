import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LookupTabComponent } from './lookup-tab.component';

describe('LookupTabComponent', () => {
  let component: LookupTabComponent;
  let fixture: ComponentFixture<LookupTabComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [LookupTabComponent],
    });
    fixture = TestBed.createComponent(LookupTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
