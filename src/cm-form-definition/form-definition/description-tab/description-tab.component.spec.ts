import { SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { DescriptionTabComponent } from './description-tab.component';

describe('DescriptionTabComponent', () => {
  let component: DescriptionTabComponent;
  let fixture: ComponentFixture<DescriptionTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DescriptionTabComponent],
      providers: [FormBuilder],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DescriptionTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnChanges`, () => {
    it(`when description has some value and having some changes`, () => {
      component.description = 'HVGDUYGU\r\n';
      const changes: SimpleChanges = {
        description: {
          currentValue: 'HVGDUYGU\r\n',
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
      };
      component.ngOnChanges(changes);
    });
  });
});
