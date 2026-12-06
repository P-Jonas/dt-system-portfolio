const { runSimulation } = require('../simulation/desEngine');

const baseParams = {
  totalStudents: 170,
  slotCapacity: 20,
  numSlots: 9,
  meanServiceTime: 3.5,
  stdServiceTime: 1.5,
  noShowRate: 0.10,
  processingDelay: 0.5,
  simulationHours: 9.5,
};

function average(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function runBatch(strategy, extraParams = {}, replications = 5) {
  const results = [];
  for (let i = 0; i < replications; i++) {
    results.push(runSimulation({ ...baseParams, strategy, ...extraParams }).results);
  }
  return {
    strategy: extraParams.applyOptimizedBonuses === false
      ? `${strategy} (scheduling only, no bonuses)`
      : strategy,
    avg_wait_time: average(results.map(r => r.avg_wait_time)).toFixed(2),
    throughput: average(results.map(r => r.throughput)).toFixed(2),
    utilization: (average(results.map(r => r.utilization)) * 100).toFixed(1) + '%',
    efficiency_score: (average(results.map(r => r.efficiency_score)) * 100).toFixed(1) + '%',
    completed_students: Math.round(average(results.map(r => r.completed_students))),
  };
}

console.log('Running sensitivity comparison (5 replications each)...\n');

const fixedCapacity = runBatch('fixed_capacity');
const optimizedFull = runBatch('optimized_dynamic');
const optimizedSchedulingOnly = runBatch('optimized_dynamic', { applyOptimizedBonuses: false });

console.table([fixedCapacity, optimizedSchedulingOnly, optimizedFull]);

const waitReductionFull = ((fixedCapacity.avg_wait_time - optimizedFull.avg_wait_time) / fixedCapacity.avg_wait_time * 100).toFixed(1);
const waitReductionSchedulingOnly = ((fixedCapacity.avg_wait_time - optimizedSchedulingOnly.avg_wait_time) / fixedCapacity.avg_wait_time * 100).toFixed(1);

console.log(`\nWait time reduction, Optimized (full) vs Fixed Capacity: ${waitReductionFull}%`);
console.log(`Wait time reduction, Optimized (scheduling only) vs Fixed Capacity: ${waitReductionSchedulingOnly}%`);
console.log(`\nThis isolates how much of the improvement comes from scheduling alone,`);
console.log(`versus how much comes from the additional service-time and no-show assumptions.`);

process.exit(0);
