// Hands jobs to a few workers. Cancelled jobs never report back.
const MOST = 6;

export function createPool() {
  const size = Math.max(1, Math.min(MOST, (navigator.hardwareConcurrency || 4) - 1));
  const running = new Map(); // job id -> job
  let waiting = [], next = 0;

  const crew = Array.from({ length: size }, () => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    const member = { worker, job: null };
    worker.onmessage = ({ data: { id, result, error, stack } }) => {
      const job = running.get(id);
      running.delete(id);
      if (member.job?.id === id) member.job = null;
      if (job && !job.cancelled) error === undefined ? job.resolve(result) : job.reject(Object.assign(new Error(error), stack ? { stack } : {}));
      feed();
    };
    worker.onerror = event => { // the worker itself could not start
      if (member.job && !member.job.cancelled) member.job.reject(new Error(event.message || 'a background worker stopped'));
      if (member.job) running.delete(member.job.id);
      member.job = null;
    };
    return member;
  });

  const send = (member, job) => {
    running.set(job.id, job);
    member.worker.postMessage({ id: job.id, kind: job.kind, data: job.data });
  };
  function feed() {
    for (const member of crew)
      if (!member.job && waiting.length) {
        member.job = waiting.shift();
        send(member, member.job);
      }
  }
  const newJob = (group, kind, data) => {
    const job = { id: next++, group, kind, data, cancelled: false };
    job.done = new Promise((resolve, reject) => Object.assign(job, { resolve, reject }));
    return job;
  };
  return {
    size,
    /** Result of one job. Jobs of one `group` can be cancelled together. */
    run(group, kind, data) {
      const job = newJob(group, kind, data);
      waiting.push(job);
      feed();
      return job.done;
    },
    /** Tell every worker something, ahead of any job sent later. */
    tell(kind, data) {
      for (const member of crew) send(member, newJob('tell', kind, data));
    },
    cancel(group) {
      waiting = waiting.filter(job => job.group !== group);
      for (const job of running.values()) if (job.group === group) job.cancelled = true;
    },
  };
}
