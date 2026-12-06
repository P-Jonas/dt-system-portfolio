const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';

const request = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const error = new Error(data.message || `${method} ${path} failed`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return { status: res.status, data };
};

const expectFailure = async (label, expectedStatus, fn) => {
  try {
    await fn();
  } catch (err) {
    if (err.status === expectedStatus) {
      console.log(`PASS ${label}`);
      return err.data;
    }
    throw err;
  }
  throw new Error(`${label} should have failed with ${expectedStatus}`);
};

const formatDate = (date) => date.toISOString().slice(0, 10);

const createUniqueSchedule = async (adminToken) => {
  const slots = [
    { start_time: '08:00', end_time: '09:00', capacity: 3 },
    { start_time: '09:00', end_time: '10:00', capacity: 3 },
  ];

  for (let offset = 14; offset < 90; offset += 1) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const testDate = formatDate(date);

    try {
      const result = await request('POST', '/api/slots/create', {
        token: adminToken,
        body: {
          test_date: testDate,
          description: `E2E Smoke Test ${testDate}`,
          slots,
        },
      });
      return { testDate, scheduleId: result.data.schedule_id };
    } catch (err) {
      if (err.status !== 409) throw err;
    }
  }

  throw new Error('Could not create a unique future schedule date.');
};

const run = async () => {
  console.log(`Running E2E smoke test against ${BASE_URL}`);

  const adminLogin = await request('POST', '/api/auth/login', {
    body: { email: 'admin@icct.edu.ph', password: process.env.E2E_ADMIN_PASSWORD || 'password' },
  });
  const adminToken = adminLogin.data.token;
  console.log('PASS admin login');

  const idSuffix = String(Date.now()).slice(-9);
  const studentId = `CA${idSuffix}`;
  const studentRegister = await request('POST', '/api/auth/register', {
    body: {
      student_id: studentId,
      full_name: 'Smoke Test Student',
      year_level: '1st Year',
      course: 'BS Information Technology',
    },
  });
  const studentToken = studentRegister.data.token;
  const ticketNumber = studentRegister.data.ticket_number;
  if (!studentToken || !ticketNumber) {
    throw new Error('Student registration did not return a token and ticket number.');
  }
  console.log('PASS student registration with valid CA student ID');

  await expectFailure('invalid student ID is rejected', 400, () =>
    request('POST', '/api/auth/register', {
      body: {
        student_id: '12345',
        full_name: 'Bad Student',
        year_level: '1st Year',
        course: 'BS Information Technology',
      },
    })
  );

  const schedule = await createUniqueSchedule(adminToken);
  console.log(`PASS schedule created for ${schedule.testDate}`);

  const slotsResult = await request('GET', `/api/slots/${schedule.testDate}`, { token: studentToken });
  const slot = slotsResult.data.slots[0];
  if (!slot?.id) throw new Error('Created schedule did not return a slot.');
  console.log('PASS student can view available slots');

  const bookingResult = await request('POST', '/api/bookings/book', {
    token: studentToken,
    body: { slot_id: slot.id },
  });
  const bookingId = bookingResult.data.booking.id;
  console.log(`PASS student booked slot with queue #${bookingResult.data.booking.queue_number}`);

  // Track requests intentionally omit the registration token to simulate a fresh session.
  const ticketTrack = await request('POST', '/api/auth/track', {
    body: { ticket_number: ticketNumber },
  });
  if (!ticketTrack.data.token || ticketTrack.data.user?.ticket_number !== ticketNumber) {
    throw new Error('Ticket tracking did not return a valid token for the registered student.');
  }
  console.log('PASS student can track with ticket number in a fresh session');

  const recoveryTrack = await request('POST', '/api/auth/track', {
    body: {
      student_id: studentId,
      year_level: '1st Year',
      course: 'BS Information Technology',
    },
  });
  if (!recoveryTrack.data.token || recoveryTrack.data.user?.student_id !== studentId) {
    throw new Error('Student detail recovery did not return a valid token for the registered student.');
  }
  console.log('PASS student can recover access with Student ID, year level, and course');

  await expectFailure('duplicate active booking is blocked', 409, () =>
    request('POST', '/api/bookings/book', {
      token: studentToken,
      body: { slot_id: slot.id },
    })
  );

  await request('PUT', `/api/queue/start/${bookingId}`, { token: adminToken });
  console.log('PASS booking moved to in_progress');

  await request('PUT', `/api/queue/pending-sample/${bookingId}`, {
    token: adminToken,
    body: { notes: 'E2E test: student could not provide sample yet.' },
  });
  console.log('PASS booking moved to pending_sample');

  await request('PUT', `/api/queue/start/${bookingId}`, { token: adminToken });
  console.log('PASS pending_sample booking resumed');

  await request('PUT', `/api/queue/complete/${bookingId}`, { token: adminToken });
  console.log('PASS booking completed');

  const mine = await request('GET', '/api/bookings/student/me', { token: studentToken });
  if (!mine.data.bookings.some((booking) => booking.id === bookingId && booking.status === 'completed')) {
    throw new Error('Completed booking was not visible in student booking history.');
  }
  console.log('PASS student booking history shows completed booking');

  const simulation = await request('POST', '/api/simulation/run', {
    token: adminToken,
    body: {
      strategy: 'all',
      total_students: 50,
      slot_capacity: 10,
      num_slots: 5,
      mean_service_time: 6,
      std_service_time: 2,
      no_show_rate: 0.1,
      processing_delay: 1,
      simulation_hours: 5,
    },
  });
  if (!simulation.data.results?.manual_queue || !simulation.data.results?.optimized_dynamic) {
    throw new Error('Simulation did not return all strategy results.');
  }
  console.log('PASS simulation comparison returned all strategies');

  console.log('E2E SMOKE TEST PASSED');
};

run().catch((err) => {
  console.error('E2E SMOKE TEST FAILED');
  console.error(err.status ? `HTTP ${err.status}: ${err.message}` : err.message);
  if (err.status === 429) {
    console.error('Rate limiter is active. Wait 15 minutes or restart after the auth limit window clears.');
  }
  process.exit(1);
});
