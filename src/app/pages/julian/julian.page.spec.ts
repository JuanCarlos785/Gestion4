import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JulianPage } from './julian.page';

describe('JulianPage', () => {
  let component: JulianPage;
  let fixture: ComponentFixture<JulianPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(JulianPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
