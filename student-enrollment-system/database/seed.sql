-- Clear existing data
TRUNCATE TABLE student_enrollments, timetables, courses, students, colleges RESTART IDENTITY CASCADE;

-- Insert Colleges
INSERT INTO colleges (name, code) VALUES
('IIT Delhi', 'IITD'),
('IIT Mumbai', 'IITM');

-- Insert Students
INSERT INTO students (name, email, college_id, enrollment_year) VALUES
('Jatin Kumar', 'jatin@iitd.edu', 1, 2025),
('Mahesh', 'mahesh@iitd.edu', 1, 2024),
('Neeraj', 'neeraj@iitd.edu', 1, 2025),
('Pradyumn', 'pradyumn@iitm.edu', 2, 2024),
('Nishchay', 'nishchay@iitm.edu', 2, 2025);

-- Insert Courses for IIT Delhi (college_id = 1)
INSERT INTO courses (code, name, college_id, credits) VALUES
('CS101', 'Introduction to Programming', 1, 4),
('CS102', 'Data Structures', 1, 4),
('CS201', 'Algorithms', 1, 3),
('MA101', 'Calculus I', 1, 3),
('MA102', 'Linear Algebra', 1, 3),
('PH101', 'Physics I', 1, 4);

-- Insert Courses for IIT Mumbai (college_id = 2)
INSERT INTO courses (code, name, college_id, credits) VALUES
('BIO101', 'Biology Basics', 2, 4),
('CHEM101', 'Chemistry Fundamentals', 2, 4),
('MATH101', 'Mathematics for Science', 2, 3);

-- Insert Timetables for Delhi Courses
-- CS101: Monday & Wednesday 9:00-11:00
INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room) VALUES
(1, 'Monday', '09:00:00', '11:00:00', 'Room 101'),
(1, 'Wednesday', '09:00:00', '11:00:00', 'Room 101');

-- CS102: Tuesday & Thursday 9:00-11:00
INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room) VALUES
(2, 'Tuesday', '09:00:00', '11:00:00', 'Room 102'),
(2, 'Thursday', '09:00:00', '11:00:00', 'Room 102');

-- CS201: Monday & Wednesday 13:00-14:30
INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room) VALUES
(3, 'Monday', '13:00:00', '14:30:00', 'Room 201'),
(3, 'Wednesday', '13:00:00', '14:30:00', 'Room 201');

-- MA101: Tuesday & Thursday 11:00-12:30
INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room) VALUES
(4, 'Tuesday', '11:00:00', '12:30:00', 'Room 301'),
(4, 'Thursday', '11:00:00', '12:30:00', 'Room 301');

-- MA102: Monday & Wednesday 14:00-15:30 (CLASHES with CS201!)
INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room) VALUES
(5, 'Monday', '14:00:00', '15:30:00', 'Room 302'),
(5, 'Wednesday', '14:00:00', '15:30:00', 'Room 302');

-- PH101: Friday 9:00-12:00
INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room) VALUES
(6, 'Friday', '09:00:00', '12:00:00', 'Lab A');

-- Insert Timetables for Mumbai Courses
INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room) VALUES
(7, 'Monday', '10:00:00', '12:00:00', 'Room S1'),
(8, 'Tuesday', '10:00:00', '12:00:00', 'Room S2'),
(9, 'Wednesday', '10:00:00', '12:00:00', 'Room S3');

-- Add some existing enrollments for testing
INSERT INTO student_enrollments (student_id, course_id) VALUES
(1, 1), -- Jatin enrolled in CS101
(1, 4); -- Jatin enrolled in MA101