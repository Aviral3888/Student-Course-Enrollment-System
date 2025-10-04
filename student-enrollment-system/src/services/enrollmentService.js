const pool = require('../config/db');

class EnrollmentService {

    // Main function to enroll student in courses
    async enrollStudent(studentId, courseIds) {
        const client = await pool.connect();

        try {
            await client.query('BEGIN');

            // STEP 1: Validate student exists
            const studentResult = await client.query(
                'SELECT id, college_id FROM students WHERE id = $1',
                [studentId]
            );

            if (studentResult.rows.length === 0) {
                throw new Error('STUDENT_NOT_FOUND');
            }

            const student = studentResult.rows[0];

            // STEP 2: Check if course list is empty
            if (!courseIds || courseIds.length === 0) {
                throw new Error('EMPTY_COURSE_LIST');
            }

            // STEP 3: Validate all courses exist and belong to same college
            const coursesResult = await client.query(
                'SELECT id, code, name, college_id FROM courses WHERE id = ANY($1)',
                [courseIds]
            );

            if (coursesResult.rows.length !== courseIds.length) {
                throw new Error('COURSE_NOT_FOUND');
            }

            // Check college match
            const invalidCourses = coursesResult.rows.filter(
                course => course.college_id !== student.college_id
            );

            if (invalidCourses.length > 0) {
                throw new Error('COLLEGE_MISMATCH');
            }

            // STEP 4: Check for already enrolled courses
            const enrolledResult = await client.query(
                `SELECT course_id FROM student_enrollments 
                    WHERE student_id = $1 AND course_id = ANY($2)`,
                [studentId, courseIds]
            );

            if (enrolledResult.rows.length > 0) {
                const alreadyEnrolled = enrolledResult.rows.map(r => r.course_id);
                throw new Error(`ALREADY_ENROLLED: ${alreadyEnrolled.join(',')}`);
            }

            // STEP 5: Get existing enrollments for clash detection
            const existingEnrollments = await client.query(
                `SELECT course_id FROM student_enrollments WHERE student_id = $1`,
                [studentId]
            );

            const allCourseIds = [
                ...existingEnrollments.rows.map(r => r.course_id),
                ...courseIds
            ];

            // STEP 6: Check for timetable clashes
            const clashResult = await this.checkTimetableClash(client, allCourseIds);

            if (clashResult.hasClash) {
                throw new Error(`TIMETABLE_CLASH: ${clashResult.message}`);
            }

            // STEP 7: Insert enrollments
            for (const courseId of courseIds) {
                await client.query(
                    'INSERT INTO student_enrollments (student_id, course_id) VALUES ($1, $2)',
                    [studentId, courseId]
                );
            }

            // Commit transaction
            await client.query('COMMIT');

            // Return success with enrolled courses
            return {
                success: true,
                message: 'Enrollment successful',
                enrolledCourses: coursesResult.rows
            };

        } catch (error) {
            // Rollback on error
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    // Function to check timetable clashes
    async checkTimetableClash(client, courseIds) {
        // Get all timetables for the courses
        const timetables = await client.query(
            `SELECT t.*, c.code as course_code 
       FROM timetables t 
       JOIN courses c ON t.course_id = c.id 
       WHERE t.course_id = ANY($1)
       ORDER BY t.day_of_week, t.start_time`,
            [courseIds]
        );

        // Group by day
        const scheduleByDay = {};

        for (const slot of timetables.rows) {
            const day = slot.day_of_week;
            if (!scheduleByDay[day]) {
                scheduleByDay[day] = [];
            }
            scheduleByDay[day].push(slot);
        }

        // Check for overlaps within each day
        for (const day in scheduleByDay) {
            const slots = scheduleByDay[day];

            for (let i = 0; i < slots.length; i++) {
                for (let j = i + 1; j < slots.length; j++) {
                    const slot1 = slots[i];
                    const slot2 = slots[j];

                    // Check if times overlap
                    const start1 = slot1.start_time;
                    const end1 = slot1.end_time;
                    const start2 = slot2.start_time;
                    const end2 = slot2.end_time;

                    // Overlap condition: start1 < end2 AND start2 < end1
                    if (start1 < end2 && start2 < end1) {
                        return {
                            hasClash: true,
                            message: `${slot1.course_code} and ${slot2.course_code} clash on ${day} (${start1}-${end1} overlaps with ${start2}-${end2})`
                        };
                    }
                }
            }
        }

        return { hasClash: false };
    }

    // Get enrolled courses for a student
    async getEnrolledCourses(studentId) {
        const result = await pool.query(
            `SELECT c.id, c.code, c.name, c.credits,
              array_agg(
                json_build_object(
                  'day', t.day_of_week,
                  'start_time', t.start_time,
                  'end_time', t.end_time,
                  'room', t.room
                )
              ) as timetable
       FROM student_enrollments se
       JOIN courses c ON se.course_id = c.id
       LEFT JOIN timetables t ON c.id = t.course_id
       WHERE se.student_id = $1
       GROUP BY c.id, c.code, c.name, c.credits`,
            [studentId]
        );

        return result.rows;
    }

    // Get available courses for a student (from their college)
    async getAvailableCourses(studentId) {
        const result = await pool.query(
            `SELECT c.id, c.code, c.name, c.credits,
              array_agg(
                json_build_object(
                  'day', t.day_of_week,
                  'start_time', t.start_time,
                  'end_time', t.end_time,
                  'room', t.room
                )
              ) as timetable
       FROM courses c
       LEFT JOIN timetables t ON c.id = t.course_id
       WHERE c.college_id = (SELECT college_id FROM students WHERE id = $1)
       AND c.id NOT IN (SELECT course_id FROM student_enrollments WHERE student_id = $1)
       GROUP BY c.id, c.code, c.name, c.credits`,
            [studentId]
        );

        return result.rows;
    }
    // Admin Methods

    // Add a new timetable slot for a course
    async addCourseTimetable(courseId, dayOfWeek, startTime, endTime, room) {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            // Validate course exists
            const courseExists = await client.query(
                'SELECT id FROM courses WHERE id = $1',
                [courseId]
            );
            
            if (courseExists.rows.length === 0) {
                throw new Error('COURSE_NOT_FOUND');
            }

            // Validate time format and day
            const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
            if (!validDays.includes(dayOfWeek)) {
                throw new Error('INVALID_DAY');
            }

            if (startTime >= endTime) {
                throw new Error('INVALID_TIME_RANGE');
            }

            // Check for existing clashes
            const clashCheck = await client.query(
                `SELECT * FROM timetables 
                 WHERE course_id = $1 
                 AND day_of_week = $2 
                 AND (
                     (start_time < $4 AND end_time > $3) OR
                     (start_time < $3 AND end_time > $3) OR
                     (start_time < $4 AND end_time > $4)
                 )`,
                [courseId, dayOfWeek, startTime, endTime]
            );

            if (clashCheck.rows.length > 0) {
                throw new Error('TIMETABLE_CLASH');
            }

            // Insert new timetable slot
            const result = await client.query(
                `INSERT INTO timetables (course_id, day_of_week, start_time, end_time, room)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING *`,
                [courseId, dayOfWeek, startTime, endTime, room]
            );

            await client.query('COMMIT');
            return result.rows[0];
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    // Update an existing timetable slot
    async updateTimetable(id, dayOfWeek, startTime, endTime, room) {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');

            // Check if timetable exists
            const timetableExists = await client.query(
                'SELECT course_id FROM timetables WHERE id = $1',
                [id]
            );

            if (timetableExists.rows.length === 0) {
                throw new Error('TIMETABLE_NOT_FOUND');
            }

            const courseId = timetableExists.rows[0].course_id;

            // Validate time format and day
            const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
            if (!validDays.includes(dayOfWeek)) {
                throw new Error('INVALID_DAY');
            }

            if (startTime >= endTime) {
                throw new Error('INVALID_TIME_RANGE');
            }

            // Check for clashes with other slots (excluding this one)
            const clashCheck = await client.query(
                `SELECT * FROM timetables 
                 WHERE course_id = $1 
                 AND id != $2
                 AND day_of_week = $3 
                 AND (
                     (start_time < $5 AND end_time > $4) OR
                     (start_time < $4 AND end_time > $4) OR
                     (start_time < $5 AND end_time > $5)
                 )`,
                [courseId, id, dayOfWeek, startTime, endTime]
            );

            if (clashCheck.rows.length > 0) {
                throw new Error('TIMETABLE_CLASH');
            }

            // Update timetable slot
            const result = await client.query(
                `UPDATE timetables 
                 SET day_of_week = $2, start_time = $3, end_time = $4, room = $5
                 WHERE id = $1
                 RETURNING *`,
                [id, dayOfWeek, startTime, endTime, room]
            );

            await client.query('COMMIT');
            return result.rows[0];
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    // Delete a timetable slot
    async deleteTimetable(id) {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');

            // Check if timetable exists
            const timetableExists = await client.query(
                'SELECT id FROM timetables WHERE id = $1',
                [id]
            );

            if (timetableExists.rows.length === 0) {
                throw new Error('TIMETABLE_NOT_FOUND');
            }

            // Delete the timetable slot
            await client.query('DELETE FROM timetables WHERE id = $1', [id]);

            await client.query('COMMIT');
            return { success: true };
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }
}

module.exports = new EnrollmentService();