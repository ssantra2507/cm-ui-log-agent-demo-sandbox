import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubTabsContentComponent } from './sub-tabs-content.component';

describe('SubTabsContentComponent', () => {
  let component: SubTabsContentComponent;
  let fixture: ComponentFixture<SubTabsContentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ SubTabsContentComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SubTabsContentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
