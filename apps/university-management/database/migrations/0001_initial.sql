PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS campuses (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE(institution_id, code)
);
CREATE TABLE IF NOT EXISTS faculties (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE(campus_id, code)
);
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  faculty_id TEXT NOT NULL REFERENCES faculties(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE(faculty_id, code)
);
CREATE TABLE IF NOT EXISTS study_programs (
  id TEXT PRIMARY KEY,
  department_id TEXT NOT NULL REFERENCES departments(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  degree_level TEXT NOT NULL,
  UNIQUE(department_id, code)
);
CREATE TABLE IF NOT EXISTS academic_years (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id),
  label TEXT NOT NULL,
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  UNIQUE(campus_id, label)
);
CREATE TABLE IF NOT EXISTS semesters (
  id TEXT PRIMARY KEY,
  academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
  label TEXT NOT NULL,
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE(institution_id, code)
);
CREATE TABLE IF NOT EXISTS permissions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS user_roles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  campus_id TEXT REFERENCES campuses(id),
  PRIMARY KEY(user_id, role_id, campus_id)
);
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id TEXT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY(role_id, permission_id)
);
CREATE TABLE IF NOT EXISTS applicants (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id),
  registration_no TEXT NOT NULL,
  full_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(campus_id, registration_no)
);
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id),
  program_id TEXT NOT NULL REFERENCES study_programs(id),
  user_id TEXT REFERENCES users(id),
  student_no TEXT NOT NULL,
  full_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  UNIQUE(campus_id, student_no)
);
CREATE TABLE IF NOT EXISTS guardians (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  phone TEXT
);
CREATE TABLE IF NOT EXISTS lecturers (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id),
  user_id TEXT REFERENCES users(id),
  employee_no TEXT NOT NULL,
  full_name TEXT NOT NULL,
  UNIQUE(campus_id, employee_no)
);
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  program_id TEXT NOT NULL REFERENCES study_programs(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  credits INTEGER NOT NULL CHECK(credits BETWEEN 0 AND 20),
  UNIQUE(program_id, code)
);
CREATE TABLE IF NOT EXISTS curriculum_items (
  id TEXT PRIMARY KEY,
  program_id TEXT NOT NULL REFERENCES study_programs(id),
  course_id TEXT NOT NULL REFERENCES courses(id),
  recommended_term INTEGER NOT NULL CHECK(recommended_term > 0),
  UNIQUE(program_id, course_id)
);
CREATE TABLE IF NOT EXISTS class_sections (
  id TEXT PRIMARY KEY,
  campus_id TEXT NOT NULL REFERENCES campuses(id),
  semester_id TEXT NOT NULL REFERENCES semesters(id),
  course_id TEXT NOT NULL REFERENCES courses(id),
  lecturer_id TEXT REFERENCES lecturers(id),
  section_code TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK(capacity > 0)
);
CREATE TABLE IF NOT EXISTS enrollments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  semester_id TEXT NOT NULL REFERENCES semesters(id),
  status TEXT NOT NULL DEFAULT 'registered',
  UNIQUE(student_id, semester_id)
);
CREATE TABLE IF NOT EXISTS class_registrations (
  id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  class_section_id TEXT NOT NULL REFERENCES class_sections(id),
  UNIQUE(enrollment_id, class_section_id)
);
CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  class_section_id TEXT NOT NULL REFERENCES class_sections(id),
  student_id TEXT NOT NULL REFERENCES students(id),
  class_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('present','late','excused','absent')),
  UNIQUE(class_section_id, student_id, class_date)
);
CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  class_section_id TEXT NOT NULL REFERENCES class_sections(id),
  title TEXT NOT NULL,
  max_score REAL NOT NULL CHECK(max_score > 0)
);
CREATE TABLE IF NOT EXISTS grades (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id),
  score REAL NOT NULL CHECK(score >= 0),
  UNIQUE(assessment_id, student_id)
);
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  invoice_no TEXT NOT NULL UNIQUE,
  amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0),
  currency TEXT NOT NULL DEFAULT 'IDR',
  status TEXT NOT NULL DEFAULT 'unpaid'
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id),
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  paid_at TEXT,
  reference TEXT
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_students_campus_program ON students(campus_id, program_id);
CREATE INDEX IF NOT EXISTS idx_sections_semester ON class_sections(semester_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_id, class_date);
CREATE INDEX IF NOT EXISTS idx_audit_institution_created ON audit_logs(institution_id, created_at);
