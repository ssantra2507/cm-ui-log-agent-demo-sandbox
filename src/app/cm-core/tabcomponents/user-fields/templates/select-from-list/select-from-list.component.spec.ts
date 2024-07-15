import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectFromListComponent } from './select-from-list.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FieldRulesService } from 'src/app/cm-services/core/field-rules.service';
import { RulesService } from 'src/app/cm-services/core/rules.service';
import { DictionaryService } from 'src/app/cm-services/public-api';
import { FormlyBaseComponent } from '../formly-base.component';

xdescribe('SelectFromListComponent', () => {
  let component: SelectFromListComponent;
  let fixture: ComponentFixture<SelectFromListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SelectFromListComponent],
      providers: [
        FieldRulesService,
        RulesService,
        DictionaryService,
        { provide: FormlyBaseComponent, useClass: SelectFromListComponent },
      ],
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
