import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminAlunos } from './admin-alunos';

describe('AdminAlunos', () => {
  let component: AdminAlunos;
  let fixture: ComponentFixture<AdminAlunos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAlunos],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminAlunos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
