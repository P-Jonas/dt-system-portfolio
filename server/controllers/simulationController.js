// server/controllers/simulationController.js
const db = require('../config/db');
const { runSimulation, runFullComparison } = require('../simulation/desEngine');

// POST /api/simulation/run
const runSim = async (req, res) => {
  const {
    strategy = 'all',
    total_students = 100,
    slot_capacity = 20,
    num_slots = 5,
    mean_service_time = 8,
    std_service_time = 2,
    no_show_rate = 0.10,
    processing_delay = 1,
    simulation_hours = 5,
  } = req.body;

  try {
    const params = {
      totalStudents: parseInt(total_students),
      slotCapacity: parseInt(slot_capacity),
      numSlots: parseInt(num_slots),
      meanServiceTime: parseFloat(mean_service_time),
      stdServiceTime: parseFloat(std_service_time),
      noShowRate: parseFloat(no_show_rate),
      processingDelay: parseFloat(processing_delay),
      simulationHours: parseFloat(simulation_hours),
    };

    let results;
    if (strategy === 'all') {
      results = runFullComparison(params);
    } else {
      const single = runSimulation({ ...params, strategy });
      results = { [strategy]: single.results, timeline: single.timeline, queueHistory: single.queueHistory };
    }

    // Save to database
    if (strategy === 'all') {
      for (const strat of ['manual_queue', 'fixed_capacity', 'optimized_dynamic']) {
        const r = results[strat];
        await db.query(
          `INSERT INTO simulation_runs 
           (strategy, slot_capacity, arrival_rate, service_rate, no_show_rate, 
            avg_wait_time, max_queue_length, throughput, utilization, efficiency_score,
            total_students, completed_students, missed_students, simulation_duration, raw_data, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            strat,
            slot_capacity,
            params.totalStudents / (params.simulationHours * 60),
            1 / params.meanServiceTime,
            params.noShowRate,
            r.avg_wait_time,
            r.max_queue_length,
            r.throughput,
            r.utilization,
            r.efficiency_score,
            r.total_students,
            r.completed_students,
            r.missed_students,
            params.simulationHours * 60,
            JSON.stringify({ timeline: r.timeline, queueHistory: r.queueHistory }),
            req.user.id,
          ]
        );
      }
    }

    return res.json({ message: 'Simulation completed.', results, params });
  } catch (err) {
    console.error('Simulation error:', err);
    return res.status(500).json({ message: 'Simulation error.', error: err.message });
  }
};

// GET /api/simulation/results
const getResults = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT sr.*, u.full_name as run_by
       FROM simulation_runs sr
       LEFT JOIN users u ON sr.created_by = u.id
       ORDER BY sr.created_at DESC
       LIMIT 50`
    );
    return res.json({ results: rows });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/simulation/latest-comparison
const getLatestComparison = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT * FROM simulation_runs 
       WHERE created_at = (SELECT MAX(created_at) FROM simulation_runs WHERE created_at = (
         SELECT MAX(s2.created_at) FROM simulation_runs s2
       ))
       OR strategy IN (
         SELECT strategy FROM simulation_runs 
         GROUP BY strategy 
         HAVING MAX(created_at) IN (
           SELECT MAX(created_at) FROM simulation_runs 
           WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
           GROUP BY strategy
         )
       )
       ORDER BY strategy, created_at DESC`
    );
    return res.json({ results: rows });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = { runSim, getResults, getLatestComparison };
