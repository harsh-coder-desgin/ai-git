const targets = new Map();
const isObj = (v) => v !== null && typeof v === "object";
const clean = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();

const LIMITS = ["tokens", "price_count", "search_count", "total_cost"];
const OK_STATUS = ["STOP", "completed", "requires_action"];

export const contains = (...words) => {
  const check = (v) => typeof v === "string" && words.every((w) => clean(v).includes(clean(w)));
  check.label = `contains(${words.map((w) => JSON.stringify(w)).join(", ")})`;
  return check;
};

const readable = (value) => {
  if (typeof value === "function") return value.label ?? value.toString();
  if (value instanceof RegExp) return String(value);
  if (Array.isArray(value)) return value.map(readable);
  if (!isObj(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, readable(v)]));
};

const js = (v) => {
  if (v === undefined) return "nothing";
  if (Array.isArray(v)) return v.length ? `[${v.map(js).join(", ")}]` : "[]";
  if (!isObj(v)) return JSON.stringify(v);
  const entries = Object.entries(v).map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${js(x)}`);
  return entries.length ? `{ ${entries.join(", ")} }` : "{}";
};

const gotText = (result) => {
  const failed = result.checks.filter((c) => !c.passed);
  if (failed[0].field === "run") return `error: ${failed[0].actual}`;
  if (failed.length === 1) {
    const { actual } = failed[0];
    return js(Array.isArray(actual) && actual.length === 1 ? actual[0] : actual);
  }
  return js(Object.fromEntries(failed.map((c) => [c.field, c.actual])));
};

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

export const Evals = {
  register(name, run) {
    targets.set(name, run);
  },

  async Evals(tests, name) {
    const run = targets.get(name);
    if (!run) throw new Error(`No function registered as "${name}"`);
    if (!Array.isArray(tests) || !tests.length) throw new Error("Evals needs at least one case");

    const results = [];
    for (const { cases, expect = {} } of tests) {
      let response, checks;
      try {
        if (!Object.keys(expect).length) throw new Error("`expect` is empty");
        response = await run(cases);
        checks = compare(response, expect);
      } catch (error) {
        checks = [{ field: "run", passed: false, actual: error.message }];
      }
      const passed = checks.every((c) => c.passed);
      results.push({
        cases,
        passed,
        checks,
        ...(!passed && { expect: readable(expect), response: response ?? null }),
      });
    }

    const fail_why = results
      .map((r, i) =>
        r.passed
          ? ""
          : [
              `❌ Case ${i + 1} was wrong, AI response:`,
              `cases: ${js(r.cases)}`,
              `expect: ${js(r.expect)}`,
              `Got: ${gotText(r)}`,
            ].join("\n")
      )
      .filter(Boolean)
      .join("\n\n");

    const passCount = results.filter((r) => r.passed).length;
    const failCount = results.length - passCount;
    const summary = [
      `${results.length} cases:`,
      `passed ${passCount}/${results.length}`,
      `passed:${passCount} fail:${failCount}`,
      `score: ${passCount}/${results.length}`,
      fail_why,
    ]
      .filter(Boolean)
      .join("\n");

    return {
      name,
      passed: passCount === results.length,
      total: results.length,
      passCount,
      failCount,
      summary,
      results,
    };
  },
};