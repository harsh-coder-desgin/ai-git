const targets = new Map();
const isObj = (v) => v !== null && typeof v === "object";
const clean = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();

const LIMITS = ["tokens", "price_count", "search_count", "total_cost"];
const OK_STATUS = ["STOP", "completed", "requires_action"];

export const contains = (...words) => (v) =>
  typeof v === "string" && words.every((w) => clean(v).includes(clean(w)));

function matches(actual, expected, isLimit) {
  if (typeof expected === "function") return Boolean(expected(actual));
  if (expected instanceof RegExp) {
    expected.lastIndex = 0;
    return typeof actual === "string" && expected.test(actual);
  }
  if (typeof expected === "string") return typeof actual === "string" && clean(actual) === clean(expected);
  if (typeof expected === "number" && isLimit) return typeof actual === "number" && actual <= expected;
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return false;
    if (!expected.length) return !actual.length; 
    return expected.every((e) => actual.some((a) => matches(a, e, isLimit)));
  }
  if (isObj(expected)) {
    return isObj(actual) && Object.keys(expected).every((k) => matches(actual[k], expected[k], isLimit));
  }
  return Object.is(actual, expected);
}

function compare(log, expect) {
  const checks = Object.entries(expect).map(([field, expected]) => {
    const passed = matches(log[field], expected, LIMITS.includes(field));
    return { field, passed, expected, actual: log[field] };
  });

  const healthy = !log.error && (!log.status || OK_STATUS.includes(log.status));
  if (!healthy && !("error" in expect) && !("status" in expect)) {
    checks.push({ field: "status", passed: false, expected: "no error", actual: log.error ?? log.status });
  }
  return checks;
}

export const logAI = {
  register(name, run) {
    targets.set(name, run);
  },

  async Evals(tests, name) {
    const run = targets.get(name);
    if (!run) throw new Error(`No function registered as "${name}"`);
    if (!Array.isArray(tests) || !tests.length) throw new Error("Evals needs at least one case");

    const results = [];
    for (const { cases, expect = {} } of tests) {
      let checks;
      try {
        if (!Object.keys(expect).length) throw new Error("`expect` is empty");
        checks = compare(await run(cases), expect);
      } catch (error) {
        checks = [{ field: "run", passed: false, actual: error.message }];
      }
      results.push({ cases, passed: checks.every((c) => c.passed), checks });
    }

    const passCount = results.filter((r) => r.passed).length;
    return {
      name,
      passed: passCount === results.length,
      total: results.length,
      passCount,
      failCount: results.length - passCount,
      results,
    };
  },
};