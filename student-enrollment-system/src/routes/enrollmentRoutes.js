const express = require('express');
const router = express.Router();
const enrollmentService = require('../services/enrollmentService');

// POST /api/enroll - Enroll student in courses
router.post('/enroll', async (req, res) => {
  try {
    const { studentId, courseIds } = req.body;
    
    // Basic validation
    if (!studentId || !courseIds) {
      return res.status(400).json({
        success: false,
        error: 'Missing studentId or courseIds'
      });
    }
    
    const result = await enrollmentService.enrollStudent(studentId, courseIds);
    
    res.status(201).json(result);
    
  } catch (error) {
    console.error('Enrollment error:', error.message);
    
    // Handle specific errors
    if (error.message === 'STUDENT_NOT_FOUND') {
      return res.status(404).json({ success: false, error: 'Student not found' });
    }
    if (error.message === 'COURSE_NOT_FOUND') {
      return res.status(404).json({ success: false, error: 'One or more courses not found' });
    }
    if (error.message === 'COLLEGE_MISMATCH') {
      return res.status(400).json({ success: false, error: 'Student and courses must belong to same college' });
    }
    if (error.message.startsWith('ALREADY_ENROLLED')) {
      return res.status(400).json({ success: false, error: error.message });
    }
    if (error.message.startsWith('TIMETABLE_CLASH')) {
      return res.status(400).json({ success: false, error: error.message });
    }
    if (error.message === 'EMPTY_COURSE_LIST') {
      return res.status(400).json({ success: false, error: 'Course list cannot be empty' });
    }
    
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// GET /api/students/:id/courses - Get enrolled courses
router.get('/students/:id/courses', async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const courses = await enrollmentService.getEnrolledCourses(studentId);
    
    res.json({
      success: true,
      courses: courses
    });
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// GET /api/students/:id/available-courses - Get available courses
router.get('/students/:id/available-courses', async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const courses = await enrollmentService.getAvailableCourses(studentId);
    
    res.json({
      success: true,
      courses: courses
    });
  } catch (error) {
    console.error('Error fetching available courses:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Admin Routes

// POST /api/admin/timetable - Add a new timetable slot
router.post('/admin/timetable', async (req, res) => {
  try {
    const { courseId, dayOfWeek, startTime, endTime, room } = req.body;
    
    // Basic input validation
    if (!courseId || !dayOfWeek || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }
    
    const result = await enrollmentService.addCourseTimetable(
      courseId,
      dayOfWeek,
      startTime,
      endTime,
      room
    );
    
    res.status(201).json({
      success: true,
      timetable: result
    });
    
  } catch (error) {
    console.error('Add timetable error:', error.message);
    
    if (error.message === 'COURSE_NOT_FOUND') {
      return res.status(404).json({ success: false, error: 'Course not found' });
    }
    if (error.message === 'INVALID_DAY') {
      return res.status(400).json({ success: false, error: 'Invalid day of week' });
    }
    if (error.message === 'INVALID_TIME_RANGE') {
      return res.status(400).json({ success: false, error: 'End time must be after start time' });
    }
    if (error.message === 'TIMETABLE_CLASH') {
      return res.status(400).json({ success: false, error: 'Timetable slot clashes with existing slot' });
    }
    
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// PUT /api/admin/timetable/:id - Update a timetable slot
router.put('/admin/timetable/:id', async (req, res) => {
  try {
    const { dayOfWeek, startTime, endTime, room } = req.body;
    const id = parseInt(req.params.id);
    
    // Basic input validation
    if (!dayOfWeek || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }
    
    const result = await enrollmentService.updateTimetable(
      id,
      dayOfWeek,
      startTime,
      endTime,
      room
    );
    
    res.json({
      success: true,
      timetable: result
    });
    
  } catch (error) {
    console.error('Update timetable error:', error.message);
    
    if (error.message === 'TIMETABLE_NOT_FOUND') {
      return res.status(404).json({ success: false, error: 'Timetable slot not found' });
    }
    if (error.message === 'INVALID_DAY') {
      return res.status(400).json({ success: false, error: 'Invalid day of week' });
    }
    if (error.message === 'INVALID_TIME_RANGE') {
      return res.status(400).json({ success: false, error: 'End time must be after start time' });
    }
    if (error.message === 'TIMETABLE_CLASH') {
      return res.status(400).json({ success: false, error: 'Timetable slot clashes with existing slot' });
    }
    
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// DELETE /api/admin/timetable/:id - Delete a timetable slot
router.delete('/admin/timetable/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await enrollmentService.deleteTimetable(id);
    res.status(204).send();
  } catch (error) {
    console.error('Delete timetable error:', error.message);
    
    if (error.message === 'TIMETABLE_NOT_FOUND') {
      return res.status(404).json({ success: false, error: 'Timetable slot not found' });
    }
    
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

module.exports = router;