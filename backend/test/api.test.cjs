const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");

const base = process.env.TAVERNUM_TEST_API_URL;
if (!base)
  throw new Error(
    "Set TAVERNUM_TEST_API_URL to the /api/v1 URL of the isolated test API.",
  );

class Browser {
  cookie;
  csrf;

  async call(
    path,
    { method = "GET", json, status = 200, omitCsrf = false, origin } = {},
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        Accept: "application/json",
        ...(json === undefined ? {} : { "Content-Type": "application/json" }),
        ...(origin ? { Origin: origin } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...(this.csrf && !omitCsrf ? { "X-CSRF-Token": this.csrf } : {}),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) {
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=Lax/i);
      this.cookie = setCookie.split(";")[0];
    }
    const csrf = response.headers.get("x-csrf-token");
    if (csrf) this.csrf = csrf;
    const raw = await response.text();
    assert.equal(response.status, status, method + " " + path + " " + raw);
    return raw ? JSON.parse(raw) : undefined;
  }
}

const registration = (label) => ({
  name: label + " owner",
  business: label,
  email: randomUUID() + "@example.test",
  password: "LocalOnlyPass123!",
  size: "1–15 employees",
  industry: "Retail",
});
const organization = (session) =>
  "/organizations/" + session.memberships[0].organizationId;
const setup = (input) => ({
  name: input.business,
  city: "Pune",
  industry: input.industry,
  timezone: "Asia/Kolkata",
  workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  start: "09:00",
  end: "17:30",
  department: "Operations",
});

test("persistent owner workflow and tenant, session, and CSRF boundaries", async () => {
  const owner = new Browser();
  const other = new Browser();
  const guest = new Browser();
  assert.deepEqual(await guest.call("/health"), { status: "ok" });
  await guest.call("/auth/session", { status: 401 });
  const input = registration("Juniper API test");
  const created = await owner.call("/auth/register", {
    method: "POST",
    json: input,
    status: 201,
  });
  const path = organization(created.session);
  assert.equal(created.session.memberships[0].onboarded, false);
  assert.equal((await owner.call(path)).industry, input.industry);
  await owner.call(path + "/employees", { status: 409 });
  await owner.call(path + "/onboarding", {
    method: "POST",
    json: setup(input),
    omitCsrf: true,
    status: 403,
  });
  await owner.call(path + "/onboarding", {
    method: "POST",
    json: setup(input),
    origin: "https://untrusted.example",
    status: 403,
  });
  await owner.call(path + "/onboarding", {
    method: "POST",
    json: setup(input),
    status: 201,
  });
  await owner.call(path + "/onboarding", {
    method: "POST",
    json: setup(input),
    status: 201,
  });
  const { items: departments } = await owner.call(path + "/departments");
  assert.deepEqual(
    departments.map((dept) => dept.name),
    ["Operations"],
  );

  const duplicate = new Browser();
  await duplicate.call("/auth/register", {
    method: "POST",
    json: input,
    status: 409,
  });
  await duplicate.call("/auth/login", {
    method: "POST",
    json: { email: input.email, password: "wrong" },
    status: 401,
  });

  const employeeData = {
    name: "Riya Sethi",
    email: "riya@example.test",
    code: "EMP-101",
    departmentId: departments[0].id,
    designation: "Associate",
    joined: "2026-12-15",
    status: "Active",
  };
  await owner.call(path + "/employees", {
    method: "POST",
    json: { ...employeeData, joined: "2026-02-31" },
    status: 400,
  });
  const employee = await owner.call(path + "/employees", {
    method: "POST",
    json: employeeData,
    status: 201,
  });
  await owner.call(path + "/employees", {
    method: "POST",
    json: employeeData,
    status: 409,
  });
  const target = path + "/employees/" + employee.id;
  const updated = await owner.call(target, {
    method: "PATCH",
    json: { designation: "Team lead" },
  });
  assert.equal(updated.designation, "Team lead");
  assert.equal(
    (
      await owner.call(
        path + "/employees?q=riya&page=1&pageSize=1&status=Active",
      )
    ).total,
    1,
  );
  assert.equal((await owner.call(path + "/summary")).people, 1);

  const otherInput = registration("Saffron API test");
  const otherPath = organization(
    (
      await other.call("/auth/register", {
        method: "POST",
        json: otherInput,
        status: 201,
      })
    ).session,
  );
  await other.call(otherPath + "/onboarding", {
    method: "POST",
    json: setup(otherInput),
    status: 201,
  });
  await other.call(path + "/employees", { status: 403 });
  await other.call(target, { status: 403 });
  await other.call(target, {
    method: "PATCH",
    json: { status: "Archived" },
    status: 403,
  });
  await other.call(otherPath + "/employees/" + employee.id, {
    method: "PATCH",
    json: { status: "Archived" },
    status: 404,
  });
  await other.call(otherPath + "/employees", {
    method: "POST",
    json: employeeData,
    status: 422,
  });

  await owner.call(target, { method: "PATCH", json: { status: "Archived" } });
  assert.equal(
    (await owner.call(path + "/employees?status=Archived")).items[0].id,
    employee.id,
  );
  const revoked = owner.cookie;
  await owner.call("/auth/logout", { method: "POST", status: 204 });
  owner.cookie = revoked;
  await owner.call("/auth/session", { status: 401 });
  const relogin = await owner.call("/auth/login", {
    method: "POST",
    json: { email: input.email, password: input.password },
  });
  assert.equal(relogin.session.memberships[0].onboarded, true);
  assert.equal((await owner.call(target)).status, "Archived");
  assert.equal((await owner.call(target)).designation, "Team lead");
});
