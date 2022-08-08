import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MicrobiologyInterfaceComponent } from './interface.component';

describe('MicrobiologyInterfaceComponent', () => {
  let component: MicrobiologyInterfaceComponent;
  let fixture: ComponentFixture<MicrobiologyInterfaceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MicrobiologyInterfaceComponent],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MicrobiologyInterfaceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
