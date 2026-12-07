PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT NOT NULL UNIQUE COLLATE NOCASE,name TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('super_admin','lpk_admin','instructor','assessor','participant')),participant_id INTEGER UNIQUE REFERENCES participants(id),active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,csrf_token TEXT NOT NULL,expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS login_attempts(attempt_key TEXT PRIMARY KEY,failures INTEGER NOT NULL,window_started_at TEXT NOT NULL,locked_until TEXT);
CREATE TABLE IF NOT EXISTS programs(id INTEGER PRIMARY KEY,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',duration_hours INTEGER NOT NULL DEFAULT 0 CHECK(duration_hours>=0),active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS participants(id INTEGER PRIMARY KEY,registration_no TEXT NOT NULL UNIQUE,name TEXT NOT NULL,email TEXT NOT NULL DEFAULT '',phone TEXT NOT NULL DEFAULT '',program_id INTEGER REFERENCES programs(id),status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered','active','completed','withdrawn')));
CREATE TABLE IF NOT EXISTS cohorts(id INTEGER PRIMARY KEY,program_id INTEGER NOT NULL REFERENCES programs(id),code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,start_date TEXT NOT NULL,end_date TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','completed','cancelled')));
CREATE TABLE IF NOT EXISTS cohort_members(id INTEGER PRIMARY KEY,cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,enrolled_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(cohort_id,participant_id));
CREATE TABLE IF NOT EXISTS training_sessions(id INTEGER PRIMARY KEY,cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,title TEXT NOT NULL,starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,instructor_user_id INTEGER REFERENCES users(id),location TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','completed','cancelled')));
CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY,participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,class_date TEXT NOT NULL,session_id INTEGER REFERENCES training_sessions(id),status TEXT NOT NULL CHECK(status IN ('present','late','sick','permission','absent')),note TEXT NOT NULL DEFAULT '',recorded_by INTEGER REFERENCES users(id));
CREATE TABLE IF NOT EXISTS exams(id INTEGER PRIMARY KEY,program_id INTEGER REFERENCES programs(id),title TEXT NOT NULL,duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK(duration_minutes BETWEEN 1 AND 600),passing_score INTEGER NOT NULL DEFAULT 70 CHECK(passing_score BETWEEN 0 AND 100),published INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY,exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,prompt TEXT NOT NULL,option_a TEXT NOT NULL DEFAULT '',option_b TEXT NOT NULL DEFAULT '',option_c TEXT NOT NULL DEFAULT '',option_d TEXT NOT NULL DEFAULT '',correct_option TEXT NOT NULL DEFAULT 'A' CHECK(correct_option IN ('A','B','C','D')),points INTEGER NOT NULL DEFAULT 1 CHECK(points>0),position INTEGER NOT NULL DEFAULT 0,question_type TEXT NOT NULL DEFAULT 'mcq' CHECK(question_type IN ('mcq','essay')));
CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,exam_id INTEGER NOT NULL REFERENCES exams(id),participant_id INTEGER NOT NULL REFERENCES participants(id),started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,submitted_at TEXT,score REAL,passed INTEGER);
CREATE TABLE IF NOT EXISTS answers(id INTEGER PRIMARY KEY,attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,question_id INTEGER NOT NULL REFERENCES questions(id),selected_option TEXT,answer_text TEXT,awarded_points REAL,feedback TEXT NOT NULL DEFAULT '',is_correct INTEGER NOT NULL DEFAULT 0,UNIQUE(attempt_id,question_id));
CREATE TABLE IF NOT EXISTS certificates(id INTEGER PRIMARY KEY,certificate_no TEXT NOT NULL UNIQUE,participant_id INTEGER NOT NULL REFERENCES participants(id),program_id INTEGER REFERENCES programs(id),issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,expires_on TEXT,status TEXT NOT NULL DEFAULT 'valid' CHECK(status IN ('valid','revoked')));
CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),action TEXT NOT NULL,entity TEXT NOT NULL,entity_id INTEGER,detail TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(class_date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_person_date_session ON attendance(participant_id,class_date,COALESCE(session_id,0));
CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id,position);
CREATE UNIQUE INDEX IF NOT EXISTS idx_attempt_one_active ON attempts(exam_id,participant_id) WHERE submitted_at IS NULL;
CREATE TABLE IF NOT EXISTS invoices(id INTEGER PRIMARY KEY,invoice_no TEXT NOT NULL UNIQUE,participant_id INTEGER NOT NULL REFERENCES participants(id),description TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),due_date TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','partial','paid','cancelled')),created_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_invoices_participant ON invoices(participant_id,status);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY,invoice_id INTEGER NOT NULL REFERENCES invoices(id),amount INTEGER NOT NULL CHECK(amount>0),payment_date TEXT NOT NULL,reference TEXT NOT NULL DEFAULT '',received_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);

CREATE TABLE IF NOT EXISTS learning_materials(id INTEGER PRIMARY KEY,cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,title TEXT NOT NULL,content TEXT NOT NULL DEFAULT '',resource_url TEXT NOT NULL DEFAULT '',created_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_learning_materials_cohort ON learning_materials(cohort_id,created_at);
CREATE TABLE IF NOT EXISTS assignments(id INTEGER PRIMARY KEY,cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,title TEXT NOT NULL,instructions TEXT NOT NULL,due_date TEXT NOT NULL,max_score REAL NOT NULL DEFAULT 100 CHECK(max_score>0),created_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_assignments_cohort ON assignments(cohort_id,due_date);
CREATE TABLE IF NOT EXISTS assignment_submissions(id INTEGER PRIMARY KEY,assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,submission_text TEXT NOT NULL,submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,score REAL,feedback TEXT NOT NULL DEFAULT '',graded_by INTEGER REFERENCES users(id),graded_at TEXT,status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','graded')),UNIQUE(assignment_id,participant_id));
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_participant ON assignment_submissions(participant_id,status);

CREATE TABLE IF NOT EXISTS competency_units(id INTEGER PRIMARY KEY,program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,code TEXT NOT NULL,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',criteria TEXT NOT NULL DEFAULT '',active INTEGER NOT NULL DEFAULT 1,UNIQUE(program_id,code));
CREATE INDEX IF NOT EXISTS idx_competency_units_program ON competency_units(program_id,active);
CREATE TABLE IF NOT EXISTS cohort_assessors(id INTEGER PRIMARY KEY,cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,assessor_user_id INTEGER NOT NULL REFERENCES users(id),assigned_by INTEGER REFERENCES users(id),assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(cohort_id,assessor_user_id));
CREATE INDEX IF NOT EXISTS idx_cohort_assessors_user ON cohort_assessors(assessor_user_id,cohort_id);
CREATE TABLE IF NOT EXISTS practical_assessments(id INTEGER PRIMARY KEY,cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,competency_unit_id INTEGER NOT NULL REFERENCES competency_units(id),assessor_user_id INTEGER NOT NULL REFERENCES users(id),assessment_date TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','competent','not_yet_competent')),score REAL CHECK(score IS NULL OR (score>=0 AND score<=100)),feedback TEXT NOT NULL DEFAULT '',created_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,assessed_at TEXT,UNIQUE(cohort_id,participant_id,competency_unit_id,assessment_date));
CREATE INDEX IF NOT EXISTS idx_practical_assessments_assessor ON practical_assessments(assessor_user_id,assessment_date,status);
CREATE INDEX IF NOT EXISTS idx_practical_assessments_participant ON practical_assessments(participant_id,assessment_date);
CREATE TABLE IF NOT EXISTS practical_assessment_evidence(
 id INTEGER PRIMARY KEY,
 assessment_id INTEGER NOT NULL REFERENCES practical_assessments(id) ON DELETE CASCADE,
 uploaded_by INTEGER NOT NULL REFERENCES users(id),
 file_name TEXT NOT NULL,
 file_key TEXT NOT NULL UNIQUE,
 mime_type TEXT NOT NULL,
 file_size INTEGER NOT NULL CHECK(file_size>0 AND file_size<=524288),
 sha256 TEXT NOT NULL,
 scan_status TEXT NOT NULL CHECK(scan_status='clean'),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_practical_evidence_assessment ON practical_assessment_evidence(assessment_id,created_at);

CREATE TABLE IF NOT EXISTS competency_rubric_criteria(id INTEGER PRIMARY KEY,competency_unit_id INTEGER NOT NULL REFERENCES competency_units(id) ON DELETE CASCADE,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',max_points REAL NOT NULL CHECK(max_points>0 AND max_points<=1000),position INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(competency_unit_id,title));
CREATE INDEX IF NOT EXISTS idx_competency_rubric_unit ON competency_rubric_criteria(competency_unit_id,active,position);
CREATE TABLE IF NOT EXISTS practical_assessment_rubric_scores(id INTEGER PRIMARY KEY,assessment_id INTEGER NOT NULL REFERENCES practical_assessments(id) ON DELETE CASCADE,criterion_id INTEGER NOT NULL REFERENCES competency_rubric_criteria(id),awarded_points REAL NOT NULL CHECK(awarded_points>=0),note TEXT NOT NULL DEFAULT '',assessed_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(assessment_id,criterion_id));

CREATE TABLE IF NOT EXISTS alumni_followups(id INTEGER PRIMARY KEY,participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,followup_date TEXT NOT NULL,employment_status TEXT NOT NULL CHECK(employment_status IN ('employed','self_employed','unemployed','continuing_study','unknown')),employer_name TEXT NOT NULL DEFAULT '',job_title TEXT NOT NULL DEFAULT '',industry TEXT NOT NULL DEFAULT '',next_followup_date TEXT,notes TEXT NOT NULL DEFAULT '',created_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(participant_id,followup_date));
CREATE INDEX IF NOT EXISTS idx_alumni_followups_date_status ON alumni_followups(followup_date,employment_status);
CREATE INDEX IF NOT EXISTS idx_alumni_followups_participant ON alumni_followups(participant_id,followup_date DESC);


-- Applicant intake and admission decisions; additive so existing installations migrate on next start.
CREATE TABLE IF NOT EXISTS applications(
 id INTEGER PRIMARY KEY,
 application_no TEXT NOT NULL UNIQUE,
 applicant_name TEXT NOT NULL,
 email TEXT NOT NULL DEFAULT '',
 phone TEXT NOT NULL DEFAULT '',
 program_id INTEGER NOT NULL REFERENCES programs(id),
 education TEXT NOT NULL DEFAULT '',
 address TEXT NOT NULL DEFAULT '',
 notes TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','under_review','accepted','rejected')),
 decision_note TEXT NOT NULL DEFAULT '',
 reviewed_by INTEGER REFERENCES users(id),
 reviewed_at TEXT,
 participant_id INTEGER UNIQUE REFERENCES participants(id),
 consent_at TEXT,
 consent_version TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_applications_status_created ON applications(status,created_at);
CREATE INDEX IF NOT EXISTS idx_applications_email ON applications(email);


-- Program-specific admission document checklist and evidence metadata.
CREATE TABLE IF NOT EXISTS application_document_requirements(
 id INTEGER PRIMARY KEY,
 program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
 document_code TEXT NOT NULL,
 title TEXT NOT NULL,
 required INTEGER NOT NULL DEFAULT 1 CHECK(required IN (0,1)),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 UNIQUE(program_id,document_code)
);
CREATE TABLE IF NOT EXISTS application_documents(
 id INTEGER PRIMARY KEY,
 application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
 requirement_id INTEGER NOT NULL REFERENCES application_document_requirements(id),
 file_name TEXT NOT NULL,
 file_reference TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','verified','rejected')),
 review_note TEXT NOT NULL DEFAULT '',
 reviewed_by INTEGER REFERENCES users(id),
 reviewed_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(application_id,requirement_id)
);
CREATE INDEX IF NOT EXISTS idx_application_documents_app ON application_documents(application_id,status);
