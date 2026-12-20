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
    if (Array.isArray(status)) {
      assert.ok(status.includes(response.status), method + " " + path + " " + raw);
    } else {
      assert.equal(response.status, status, method + " " + path + " " + raw);
    }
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

test("scopes invitations, attendance and published shifts to the right employees", async () => {
  const owner = new Browser();
  const recipient = new Browser();
  const other = new Browser();
  const input = registration("Invitation API test");
  const recipientInput = registration("Existing employee account");
  const otherSession = await other.call("/auth/register", {
    method: "POST",
    json: recipientInput,
    status: 201,
  });
  const ownerSession = await owner.call("/auth/register", {
    method: "POST",
    json: input,
    status: 201,
  });
  const path = organization(ownerSession.session);
  const pendingEmail = randomUUID() + "@example.test";
  const { invitation: onboarding } = await owner.call(path + "/onboarding", {
    method: "POST",
    json: { ...setup(input), inviteEmail: pendingEmail },
    status: 201,
  });
  const tokenFrom = (link) => new URL(link.url).hash.slice(1);
  assert.equal(onboarding.delivery, "manual");
  assert.match(new URL(onboarding.url).pathname, /^\/invite$/);
  assert.equal(
    (await owner.call(path + "/employees/" + onboarding.employeeId)).code,
    "EMP-001",
  );
  const originalToken = tokenFrom(onboarding);
  await owner.call(path + "/employees/" + onboarding.employeeId, {
    method: "PATCH",
    json: { status: "Archived" },
  });
  await recipient.call("/auth/invite/preview", {
    method: "POST",
    json: { token: originalToken },
    status: 410,
  });

  const {
    items: [department],
  } = await owner.call(path + "/departments");
  const details = {
    name: "Team member",
    departmentId: department.id,
    designation: "Associate",
    joined: "2026-12-16",
    status: "Active",
  };
  const create = (email, code) =>
    owner.call(path + "/employees", {
      method: "POST",
      json: { ...details, email, code },
      status: 201,
    });
  const legacy = await create("legacy@example.test", "EMP-002");
  const staff = await Promise.all([
    create(recipientInput.email),
    create("colleague@example.test"),
  ]);
  assert.deepEqual(staff.map(({ code }) => code).sort(), ["EMP-003", "EMP-004"]);
  assert.equal((await owner.call(path + "/employees/" + legacy.id)).code, "EMP-002");
  const target = path + "/employees/" + staff[0].id;
  await other.call(target + "/invite", { method: "POST", status: 403 });
  await owner.call(target + "/invite", { method: "POST", omitCsrf: true, status: 403 });
  const first = await owner.call(target + "/invite", { method: "POST", status: 201 });
  const second = await owner.call(target + "/invite", { method: "POST", status: 201 });
  const token = tokenFrom(second);
  assert.notEqual(token, tokenFrom(first));
  await recipient.call("/auth/invite/preview", {
    method: "POST",
    json: { token: tokenFrom(first) },
    status: 410,
  });
  assert.deepEqual(
    await recipient.call("/auth/invite/preview", { method: "POST", json: { token } }),
    {
      email: recipientInput.email,
      organization: input.business,
      existingAccount: true,
    },
  );
  await recipient.call("/auth/invite", {
    method: "POST",
    json: { token, password: "WrongPassword!" },
    status: 401,
  });
  const accepted = await recipient.call("/auth/invite", {
    method: "POST",
    json: { token, password: recipientInput.password },
  });
  assert.equal(
    accepted.organizationId,
    ownerSession.session.memberships[0].organizationId,
  );
  assert.equal(
    accepted.session.memberships.find(
      (item) => item.organizationId === accepted.organizationId,
    ).role,
    "employee",
  );
  assert.ok(
    accepted.session.memberships.find(
      (item) =>
        item.organizationId === otherSession.session.memberships[0].organizationId,
    ),
  );
  await other.call("/auth/invite", {
    method: "POST",
    json: { token, password: recipientInput.password },
    status: 410,
  });
  assert.equal((await recipient.call(target)).id, staff[0].id);
  await recipient.call(path + "/employees/" + legacy.id, { status: 403 });
  await recipient.call(path + "/employees", { status: 403 });

  const attendance = path + "/attendance";
  const punchIn = { method: "POST", json: { action: "in" } };
  await owner.call(attendance + "/check", { ...punchIn, status: 403 });
  await owner.call(organization(otherSession.session) + "/attendance", { status: 403 });
  await recipient.call(attendance + "/check", {
    ...punchIn,
    omitCsrf: true,
    status: 403,
  });
  await recipient.call(attendance + "/check", {
    method: "POST",
    json: { action: "in", employeeId: legacy.id },
    status: 400,
  });
  assert.equal((await recipient.call(attendance + "/today")).entry, null);
  const [firstPunch, retryPunch] = await Promise.all([
    recipient.call(attendance + "/check", punchIn),
    recipient.call(attendance + "/check", punchIn),
  ]);
  assert.deepEqual(firstPunch, retryPunch);
  assert.equal(firstPunch.employeeId, staff[0].id);
  assert.equal(firstPunch.checkOut, "");
  const dayPath = attendance + "?date=" + firstPunch.date;
  assert.equal(
    (await owner.call(dayPath)).items.find((row) => row.id === firstPunch.id)
      .employeeName,
    staff[0].name,
  );
  assert.equal((await owner.call(path + "/summary")).current.present, 1);
  assert.equal((await recipient.call(dayPath)).total, 1);
  await recipient.call(attendance + "/check", {
    method: "POST",
    json: { action: "out", attendanceId: legacy.id },
    status: 409,
  });
  const punchOut = {
    method: "POST",
    json: { action: "out", attendanceId: firstPunch.id },
  };
  const complete = await recipient.call(attendance + "/check", punchOut);
  assert.ok(Date.parse(complete.checkOut) >= Date.parse(complete.checkIn));
  assert.deepEqual(await recipient.call(attendance + "/check", punchOut), complete);
  await recipient.call(attendance + "/check", { ...punchIn, status: 409 });
  assert.equal(
    (await owner.call(attendance + "?month=" + firstPunch.date.slice(0, 7))).items[0]
      .checkOut,
    complete.checkOut,
  );

  const shifts = path + "/shifts";
  const template = { title: "Morning opening", start: "09:00", end: "13:00" };
  const assignment = { ...template, employeeId: staff[0].id, date: firstPunch.date };
  await owner.call(path + "/templates", {
    method: "POST",
    json: template,
    status: 201,
  });
  assert.equal((await owner.call(path + "/templates")).items[0].title, template.title);
  await recipient.call(path + "/templates", { status: 403 });
  await recipient.call(shifts, { method: "POST", json: assignment, status: 403 });
  await owner.call(shifts, {
    method: "POST",
    json: assignment,
    omitCsrf: true,
    status: 403,
  });
  await owner.call(shifts, {
    method: "POST",
    json: { ...assignment, start: "14:00" },
    status: 400,
  });
  await owner.call(shifts, {
    method: "POST",
    json: { ...assignment, employeeId: onboarding.employeeId },
    status: 422,
  });
  const attempts = await Promise.all([
    owner.call(shifts, { method: "POST", json: assignment, status: [201, 409] }),
    owner.call(shifts, { method: "POST", json: assignment, status: [201, 409] }),
  ]);
  const [saved] = attempts.filter((row) => row.id);
  assert.equal(attempts.filter((row) => row.id).length, 1);
  assert.equal(saved.status, "Draft");
  const otherShift = await owner.call(shifts, {
    method: "POST",
    json: { ...assignment, employeeId: staff[1].id },
    status: 201,
  });
  assert.equal((await recipient.call(shifts)).total, 0);
  const draft = await owner.call(shifts);
  assert.equal(draft.total, 2);

  const revised = await owner.call(shifts + "/" + saved.id, {
    method: "PATCH",
    json: { ...assignment, title: "Updated opening", revision: saved.revision },
  });
  await owner.call(shifts + "/" + saved.id, {
    method: "PATCH",
    json: { ...assignment, revision: saved.revision },
    status: 409,
  });
  await owner.call(shifts + "/publish", {
    method: "POST",
    json: { week: draft.week, version: draft.draftVersion },
    status: 409,
  });
  assert.equal((await recipient.call(shifts)).total, 0);
  const ready = await owner.call(shifts);
  const publish = {
    method: "POST",
    json: { week: ready.week, version: ready.draftVersion },
  };
  await recipient.call(shifts + "/publish", { ...publish, status: 403 });
  assert.deepEqual(await owner.call(shifts + "/publish", publish), { published: 2 });
  assert.deepEqual(await owner.call(shifts + "/publish", publish), { published: 0 });
  const ownShifts = await recipient.call(shifts);
  assert.deepEqual(
    ownShifts.items.map((item) => [item.id, item.title, item.status]),
    [[revised.id, revised.title, "Published"]],
  );
  assert.ok(
    (await owner.call(path + "/summary")).shifts.some(
      (item) => item.id === otherShift.id,
    ),
  );

  const publishedRevision = ownShifts.items[0].revision;
  await owner.call(shifts + "/" + saved.id, {
    method: "PATCH",
    json: { ...assignment, revision: publishedRevision },
  });
  assert.equal((await recipient.call(shifts)).total, 0);

  await owner.call(target + "/invite", { method: "POST", status: 409 });
  await owner.call(target, { method: "PATCH", json: { status: "Archived" } });
  await recipient.call(target, { status: 403 });
  await recipient.call(attendance + "/today", { status: 403 });
  await recipient.call(shifts, { status: 403 });
  await recipient.call(attendance + "/check", { ...punchIn, status: 403 });
  assert.equal(
    (await owner.call(dayPath)).items.find((row) => row.id === firstPunch.id).checkOut,
    complete.checkOut,
  );
  assert.ok(
    !(await recipient.call("/auth/session")).memberships.some(
      (item) => item.organizationId === accepted.organizationId,
    ),
  );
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
    (await owner.call(path + "/employees?q=riya&page=1&pageSize=1&status=Active"))
      .total,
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
