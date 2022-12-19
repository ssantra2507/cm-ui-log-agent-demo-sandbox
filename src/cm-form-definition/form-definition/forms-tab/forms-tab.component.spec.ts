import { SimpleChange, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FormsTabComponent } from './forms-tab.component';

describe('FormsTabComponent', () => {
  let component: FormsTabComponent;
  let fixture: ComponentFixture<FormsTabComponent>;
  const fakeActivatedRoute = {
    snapshot: { data: {} },
  } as ActivatedRoute;
  let change: SimpleChange;
  let changes: SimpleChanges;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormsModule, RouterTestingModule],
      declarations: [FormsTabComponent],
      providers: [
        BsModalService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 1 }),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FormsTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });
  it('should create', () => {
    expect(component).toBeTruthy();
    component.isFocusDefinition = true;
  });


  describe(`ngOnChanges`, () => {
    it(`defaultPromptWidth has some value`, () => {
      const changes: SimpleChanges = {
        defaultPromptWidth: {
          currentValue: 120,
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
        focusRestriction: {
          currentValue: {
            OID: 0,
            Name: '',
            Code: '',
          },
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
      };
      component.ngOnChanges(changes);
    });
  });
});
