// server/simulation/desEngine.js
// Discrete Event Simulation for Drug Testing Queue System
// Simulates queue performance under different scheduling strategies

/**
 * Exponential distribution sampler (for arrival/service times)
 */
function exponential(rate) {
  return -Math.log(1 - Math.random()) / rate;
}

/**
 * Normal distribution sampler (Box-Muller transform)
 */
function normal(mean, stddev) {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + stddev * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Priority Queue (min-heap) for events
 */
class EventQueue {
  constructor() { this.heap = []; }
  push(event) {
    this.heap.push(event);
    this._bubbleUp(this.heap.length - 1);
  }
  pop() {
    if (this.heap.length === 0) return null;
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }
  get size() { return this.heap.length; }
  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.heap[parent].time <= this.heap[i].time) break;
      [this.heap[parent], this.heap[i]] = [this.heap[i], this.heap[parent]];
      i = parent;
    }
  }
  _sinkDown(i) {
    const n = this.heap.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.heap[l].time < this.heap[smallest].time) smallest = l;
      if (r < n && this.heap[r].time < this.heap[smallest].time) smallest = r;
      if (smallest === i) break;
      [this.heap[smallest], this.heap[i]] = [this.heap[i], this.heap[smallest]];
      i = smallest;
    }
  }
}

/**
 * Run a single DES simulation
 * @param {Object} params - Simulation parameters
 * @returns {Object} - Simulation results
 */
function runSimulation(params) {
  const {
    strategy = 'fixed_capacity',
    totalStudents = 100,
    slotCapacity = 20,
    numSlots = 5,
    meanServiceTime = 8,       // minutes
    stdServiceTime = 2,        // minutes
    meanArrivalOffset = 2,     // minutes before/after scheduled time
    noShowRate = 0.10,
    processingDelay = 1,       // minutes delay between students
    simulationHours = 5,
    applyOptimizedBonuses = true,
  } = params;

  const simulationMinutes = simulationHours * 60;
  const slotDurationMinutes = simulationMinutes / numSlots;

  const events = new EventQueue();
  const timeline = [];

  // Statistics
  let totalWaitTime = 0;
  let totalServiceTime = 0;
  let maxQueueLength = 0;
  let studentsCompleted = 0;
  let studentsNoShow = 0;
  let serverBusyTime = 0;
  let currentQueueLength = 0;
  let serverFree = true;
  let serverFreeAt = 0;

  const waitTimes = [];
  const serviceTimes = [];

  // Generate student arrivals based on strategy
  const students = [];
  let studentId = 1;

  if (strategy === 'manual_queue') {
    // Manual: students arrive randomly, no scheduling - Poisson arrivals
    const arrivalRate = totalStudents / simulationMinutes;
    let t = 0;
    while (students.length < totalStudents) {
      t += exponential(arrivalRate);
      if (t > simulationMinutes) break;
      students.push({ id: studentId++, scheduledTime: t, type: 'manual' });
    }
  } else if (strategy === 'fixed_capacity') {
    // Fixed capacity: students scheduled uniformly across slots
    for (let slot = 0; slot < numSlots; slot++) {
      const slotStart = slot * slotDurationMinutes;
      const slotStudents = Math.min(slotCapacity, Math.ceil(totalStudents / numSlots));
      for (let i = 0; i < slotStudents && students.length < totalStudents; i++) {
        const scheduled = slotStart + (i / slotStudents) * slotDurationMinutes;
        const actualArrival = scheduled + normal(0, meanArrivalOffset);
        students.push({
          id: studentId++,
          scheduledTime: Math.max(0, actualArrival),
          type: 'fixed',
        });
      }
    }
  } else if (strategy === 'optimized_dynamic') {
    // Optimized: staggered arrivals, buffer time between slots, dynamic reallocation
    const bufferMinutes = 5;
    const effectiveSlotDuration = slotDurationMinutes - bufferMinutes;
    for (let slot = 0; slot < numSlots; slot++) {
      const slotStart = slot * slotDurationMinutes + (slot * bufferMinutes * 0.5);
      const slotStudents = Math.min(slotCapacity, Math.ceil(totalStudents / numSlots));
      const spacingMinutes = effectiveSlotDuration / slotStudents;
      for (let i = 0; i < slotStudents && students.length < totalStudents; i++) {
        const scheduled = slotStart + i * spacingMinutes;
        const arrivalJitter = normal(0, meanArrivalOffset * 0.5); // less jitter with optimization
        students.push({
          id: studentId++,
          scheduledTime: Math.max(0, scheduled + arrivalJitter),
          type: 'optimized',
        });
      }
    }
  }

  // Enqueue arrival events
  students.forEach((s) => {
    events.push({ time: s.scheduledTime, type: 'arrival', student: s });
  });

  let currentTime = 0;
  const queueLengthHistory = [];

  // Process events
  while (events.size > 0) {
    const event = events.pop();
    currentTime = event.time;

    if (currentTime > simulationMinutes) break;

    if (event.type === 'arrival') {
      const student = event.student;

      // Determine if student is a no-show (with improvement for optimized)
      const effectiveNoShowRate = (strategy === 'optimized_dynamic' && applyOptimizedBonuses) ? noShowRate * 0.7 : noShowRate;
      if (Math.random() < effectiveNoShowRate) {
        studentsNoShow++;
        continue;
      }

      currentQueueLength++;
      if (currentQueueLength > maxQueueLength) maxQueueLength = currentQueueLength;
      queueLengthHistory.push({ time: currentTime, length: currentQueueLength });

      const waitStart = Math.max(currentTime, serverFreeAt);
      const waitTime = Math.max(0, waitStart - currentTime);
      totalWaitTime += waitTime;
      waitTimes.push(waitTime);

      // Service time
      let svcTime = Math.max(1, normal(meanServiceTime, stdServiceTime));
      if (strategy === 'optimized_dynamic' && applyOptimizedBonuses) svcTime = Math.max(1, svcTime * 0.9); // 10% efficiency gain
      svcTime += processingDelay;
      serviceTimes.push(svcTime);
      totalServiceTime += svcTime;

      const serviceStart = Math.max(currentTime, serverFreeAt);
      const serviceEnd = serviceStart + svcTime;
      serverBusyTime += svcTime;
      serverFreeAt = serviceEnd;

      events.push({ time: serviceEnd, type: 'departure', student, waitTime, svcTime });

    } else if (event.type === 'departure') {
      currentQueueLength = Math.max(0, currentQueueLength - 1);
      studentsCompleted++;
      queueLengthHistory.push({ time: currentTime, length: currentQueueLength });
      timeline.push({
        studentId: event.student.id,
        waitTime: parseFloat(event.waitTime.toFixed(2)),
        serviceTime: parseFloat(event.svcTime.toFixed(2)),
      });
    }
  }

  const avgWaitTime = waitTimes.length > 0 ? waitTimes.reduce((a, b) => a + b, 0) / waitTimes.length : 0;
  const varWaitTime = waitTimes.length > 1
    ? waitTimes.reduce((a, b) => a + Math.pow(b - avgWaitTime, 2), 0) / (waitTimes.length - 1)
    : 0;
  const avgServiceTime = serviceTimes.length > 0 ? serviceTimes.reduce((a, b) => a + b, 0) / serviceTimes.length : 0;
  const utilization = serverBusyTime / simulationMinutes;
  const throughput = studentsCompleted / (simulationMinutes / 60); // per hour
  const completionRate = studentsCompleted / Math.max(1, students.length);
  const waitPenalty = avgWaitTime / (avgWaitTime + 15);
  const efficiencyScore = Math.max(0, Math.min(1, completionRate * (1 - waitPenalty)));

  return {
    strategy,
    params,
    results: {
      avg_wait_time: parseFloat(avgWaitTime.toFixed(4)),
      variance_wait_time: parseFloat(varWaitTime.toFixed(4)),
      std_wait_time: parseFloat(Math.sqrt(varWaitTime).toFixed(4)),
      max_queue_length: maxQueueLength,
      throughput: parseFloat(throughput.toFixed(4)),
      utilization: parseFloat(Math.min(1, utilization).toFixed(4)),
      efficiency_score: parseFloat(efficiencyScore.toFixed(4)),
      total_students: students.length,
      completed_students: studentsCompleted,
      missed_students: studentsNoShow,
      avg_service_time: parseFloat(avgServiceTime.toFixed(4)),
      simulation_duration: simulationMinutes,
    },
    timeline: timeline.slice(0, 100), // return first 100 for chart
    queueHistory: queueLengthHistory.slice(0, 200),
  };
}

/**
 * Run all three strategies and compare
 */
function runFullComparison(params) {
  const strategies = ['manual_queue', 'fixed_capacity', 'optimized_dynamic'];
  const results = {};

  for (const strategy of strategies) {
    // Run multiple times for statistical stability
    const runs = [];
    for (let i = 0; i < 5; i++) {
      runs.push(runSimulation({ ...params, strategy }));
    }

    // Average the results
    const avg = (key) => runs.reduce((a, r) => a + r.results[key], 0) / runs.length;
    results[strategy] = {
      strategy,
      avg_wait_time: parseFloat(avg('avg_wait_time').toFixed(4)),
      variance_wait_time: parseFloat(avg('variance_wait_time').toFixed(4)),
      std_wait_time: parseFloat(avg('std_wait_time').toFixed(4)),
      max_queue_length: Math.round(avg('max_queue_length')),
      throughput: parseFloat(avg('throughput').toFixed(4)),
      utilization: parseFloat(avg('utilization').toFixed(4)),
      efficiency_score: parseFloat(avg('efficiency_score').toFixed(4)),
      total_students: runs[0].results.total_students,
      completed_students: Math.round(avg('completed_students')),
      missed_students: Math.round(avg('missed_students')),
      avg_service_time: parseFloat(avg('avg_service_time').toFixed(4)),
      timeline: runs[0].timeline,
      queueHistory: runs[0].queueHistory,
    };
  }

  // Compute improvement percentages (vs manual)
  const base = results.manual_queue;
  results.comparison = {
    fixed_vs_manual: {
      wait_time_reduction: parseFloat(((base.avg_wait_time - results.fixed_capacity.avg_wait_time) / Math.max(0.001, base.avg_wait_time) * 100).toFixed(2)),
      throughput_improvement: parseFloat(((results.fixed_capacity.throughput - base.throughput) / Math.max(0.001, base.throughput) * 100).toFixed(2)),
      utilization_change: parseFloat(((results.fixed_capacity.utilization - base.utilization) * 100).toFixed(2)),
    },
    optimized_vs_manual: {
      wait_time_reduction: parseFloat(((base.avg_wait_time - results.optimized_dynamic.avg_wait_time) / Math.max(0.001, base.avg_wait_time) * 100).toFixed(2)),
      throughput_improvement: parseFloat(((results.optimized_dynamic.throughput - base.throughput) / Math.max(0.001, base.throughput) * 100).toFixed(2)),
      utilization_change: parseFloat(((results.optimized_dynamic.utilization - base.utilization) * 100).toFixed(2)),
    },
    optimized_vs_fixed: {
      wait_time_reduction: parseFloat(((results.fixed_capacity.avg_wait_time - results.optimized_dynamic.avg_wait_time) / Math.max(0.001, results.fixed_capacity.avg_wait_time) * 100).toFixed(2)),
      throughput_improvement: parseFloat(((results.optimized_dynamic.throughput - results.fixed_capacity.throughput) / Math.max(0.001, results.fixed_capacity.throughput) * 100).toFixed(2)),
    },
  };

  return results;
}

module.exports = { runSimulation, runFullComparison };
