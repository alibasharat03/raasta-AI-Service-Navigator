// Opt-in local-only load test. Never targets government sources or hosted services.
const base = process.env.LOAD_TEST_ORIGIN || "http://127.0.0.1:4000";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname))
  throw new Error("This script intentionally supports localhost only.");
const count = 100,
  concurrency = 10,
  results = [];
let next = 0;
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (next++ < count) {
      const started = performance.now();
      try {
        const r = await fetch(`${base}/api/health`, {
          signal: AbortSignal.timeout(5000),
        });
        results.push({ status: r.status, ms: performance.now() - started });
      } catch {
        results.push({ status: 0, ms: performance.now() - started });
      }
    }
  }),
);
const times = results.map((r) => r.ms).sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      requests: results.length,
      concurrency,
      success: results.filter((r) => r.status === 200).length,
      failures: results.filter((r) => r.status !== 200).length,
      p95Ms: Math.round(times[Math.floor(times.length * 0.95)]),
    },
    null,
    2,
  ),
);
