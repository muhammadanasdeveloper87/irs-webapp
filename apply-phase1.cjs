#!/usr/bin/env node
/*
 * Apply the IRS Phase 1 Core Jobs Architecture package.
 * Run from the IRS-FullStack project root: node apply-phase1.cjs
 * All repository modifications are additive or targeted source updates.
 */
const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const packageRoot = __dirname;
const overridesRoot = path.join(packageRoot, 'overrides');

function copyOverrides(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const source = path.join(dir, entry.name);
    const relative = path.relative(overridesRoot, source);
    const destination = path.join(root, relative);
    if (entry.isDirectory()) {
      fs.mkdirSync(destination, { recursive: true });
      copyOverrides(source);
    } else {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(source, destination);
      console.log(`Updated ${relative}`);
    }
  }
}

function patchFile(relative, transform, description) {
  const target = path.join(root, relative);
  if (!fs.existsSync(target)) throw new Error(`Required file not found: ${relative}`);
  const before = fs.readFileSync(target, 'utf8');
  const after = transform(before);
  if (after === before) {
    console.log(`Already current: ${relative} (${description})`);
    return;
  }
  fs.writeFileSync(target, after, 'utf8');
  console.log(`Patched ${relative} (${description})`);
}

function replaceRequired(text, oldValue, newValue, description) {
  if (text.includes(newValue)) return text;
  if (!text.includes(oldValue)) throw new Error(`Could not apply patch: ${description}`);
  return text.replace(oldValue, newValue);
}

// 1. Copy the package's complete new/updated module files.
copyOverrides(overridesRoot);

// 2. Staff read APIs must be available to Admin, Manager and Worker.
const readControllers = [
  'backend/src/buildings/buildings.controller.ts',
  'backend/src/clients/clients.controller.ts',
  'backend/src/roof-sections/roof-sections.controller.ts',
  'backend/src/hvac-units/hvac-units.controller.ts',
  'backend/src/hvac-schedules/hvac-schedules.controller.ts',
];
for (const file of readControllers) {
  patchFile(file, (text) => text.replace(
    /@Roles\(Role\.ADMIN, Role\.MANAGER, Role\.CLIENT\)/g,
    '@Roles(Role.ADMIN, Role.MANAGER, Role.WORKER, Role.CLIENT)',
  ), 'allow Worker read access to staff job pickers');
}

// Staff see the shared company data; only Client logins are restricted to their client.
for (const file of [
  'backend/src/buildings/buildings.service.ts',
  'backend/src/roof-sections/roof-sections.service.ts',
  'backend/src/hvac-units/hvac-units.service.ts',
]) {
  patchFile(file, (text) => text.replace(/user\.role === Role\.MANAGER \|\| user\.role === Role\.CLIENT/g, 'user.role === Role.CLIENT'), 'scope only Client portal reads to one client');
}
patchFile('backend/src/clients/clients.service.ts', (text) => text.replace(/user\.role === Role\.CLIENT \|\| user\.role === Role\.MANAGER/g, 'user.role === Role.CLIENT'), 'allow staff to read clients across the company');
patchFile('backend/src/hvac-schedules/hvac-schedules.service.ts', (text) => replaceRequired(
  text,
  'if (user.role !== Role.MANAGER && user.role !== Role.CLIENT) return {};',
  'if (user.role !== Role.CLIENT) return {};',
  'HVAC schedule reads should be globally visible to staff',
), 'allow staff to read shared HVAC schedules');
patchFile('backend/src/buildings/buildings.service.ts', (text) => replaceRequired(
  text,
  "if (query.clientId && user.role === Role.ADMIN) where.clientId = query.clientId;",
  "if (query.clientId && (user.role === Role.ADMIN || user.role === Role.MANAGER || user.role === Role.WORKER)) where.clientId = query.clientId;",
  'allow staff to filter buildings by client',
), 'allow staff building filters');

// 3. Expose the Manager role in the existing Admin Team screen.
patchFile('src/app/(dashboard)/team/page.tsx', (text) => {
  let next = text;
  next = replaceRequired(next,
    "  { label: 'Technician', value: 'Technician' },\n  { label: 'Admin', value: 'Admin' },",
    "  { label: 'Technician', value: 'Technician' },\n  { label: 'Manager', value: 'Manager' },\n  { label: 'Admin', value: 'Admin' },",
    'add Manager role to Team role picker');
  next = replaceRequired(next,
    "  { label: 'Admin', value: 'Admin' },\n  { label: 'Inactive', value: 'Inactive' },",
    "  { label: 'Admin', value: 'Admin' },\n  { label: 'Manager', value: 'Manager' },\n  { label: 'Inactive', value: 'Inactive' },",
    'add Manager availability filter');
  next = replaceRequired(next,
    "  else if (value === 'Admin') colorClass = 'bg-sky-50 text-sky-600 border border-sky-100';",
    "  else if (value === 'Admin') colorClass = 'bg-sky-50 text-sky-600 border border-sky-100';\n  else if (value === 'Manager') colorClass = 'bg-violet-50 text-violet-600 border border-violet-100';",
    'style Manager badge');
  next = replaceRequired(next,
    "const [detailRole, setDetailRole] = useState<'Admin' | 'Technician'>('Technician');",
    "const [detailRole, setDetailRole] = useState<'Admin' | 'Manager' | 'Technician'>('Technician');",
    'allow Manager profile role');
  next = replaceRequired(next,
    "const updateValues: { name: string; role: 'Admin' | 'Technician'; email?: string } = {",
    "const updateValues: { name: string; role: 'Admin' | 'Manager' | 'Technician'; email?: string } = {",
    'allow Manager profile update');
  next = replaceRequired(next,
    "setDetailRole(event.target.value as 'Admin' | 'Technician')",
    "setDetailRole(event.target.value as 'Admin' | 'Manager' | 'Technician')",
    'allow Manager role selection');
  return next;
}, 'show and edit Manager profiles');

// The Approvals screen shows the exact flagging actor/time from the shared Job diary.
patchFile('src/services/approvals.service.ts', (text) => replaceRequired(text,
  '  tag: string;\n',
  '  tag: string;\n  flaggedBy: string;\n  approvalRequestedAt: string;\n',
  'type approval flagger and original request timestamp',
), 'type approval actor/time metadata');
patchFile('src/app/(dashboard)/approvals/page.tsx', (text) => replaceRequired(text,
  '<p className="text-xs text-slate-400 font-medium mt-0.5 truncate">{item.location}</p>',
  '<p className="text-xs text-slate-400 font-medium mt-0.5 truncate">{item.location}</p>\n                      <p className="mt-0.5 text-[11px] text-slate-400">Flagged by {item.flaggedBy} · {new Date(item.approvalRequestedAt).toLocaleString()}</p>',
  'display the flagging actor and timestamp on queue cards',
), 'show who flagged each job and when');

// 4. Keep existing Dashboard Quick Create working with the canonical Custom Assignment name.
patchFile('src/app/(dashboard)/dashboard/page.tsx', (text) => {
  let next = text.replaceAll('"Custom"', '"Custom Assignment"').replaceAll("'Custom'", "'Custom Assignment'");
  const oldBlock = `const openWithType = (type: JobType) => {\n    if (type === "Custom Assignment") {\n    } else {\n      setSelectedType(type);\n    }\n    setCreateOpen(true);\n  };`;
  const newBlock = `const openWithType = (type: JobType) => {\n    setSelectedType(type);\n    setCreateOpen(true);\n  };`;
  if (next.includes(oldBlock)) next = next.replace(oldBlock, newBlock);
  return next;
}, 'preserve dashboard quick-create compatibility');

// Legacy Jobs controller remains available for compatibility. Its serializer must handle
// Custom Assignments whose building/client are intentionally optional.
patchFile('backend/src/jobs/jobs.service.ts', (text) => {
  let next = text;
  next = replaceRequired(next,
    'location: job.building.address ? `${job.building.name} · ${job.building.address}` : job.building.name,',
    'location: job.building ? (job.building.address ? `${job.building.name} · ${job.building.address}` : job.building.name) : job.projectName,',
    'handle Custom Assignment location without a building');
  next = replaceRequired(next,
    'client: job.client.name,',
    "client: job.client?.name ?? '',",
    'handle Custom Assignment without a client');
  return next;
}, 'keep legacy Jobs API compatible with optional Custom Assignment relations');

// 5. Make Approvals robust for Custom Assignments (which may not have a building/client)
//    and carry decision notes/completion attribution into the shared Job record.
patchFile('backend/src/approvals/approvals.service.ts', (text) => {
  let next = text.replace("CUSTOM: 'Custom',", "CUSTOM: 'Custom Assignment',");
  next = replaceRequired(next,
    'location: job.building.address\n        ? `${job.building.name} · ${job.building.address}`\n        : job.building.name,\n      client: job.client.name,',
    'location: job.building\n        ? (job.building.address ? `${job.building.name} · ${job.building.address}` : job.building.name)\n        : job.projectName,\n      client: job.client?.name ?? \'\',',
    'handle jobs without building/client in Approvals');
  next = replaceRequired(next,
    'select: { id: true, reference: true, status: true },',
    'select: { id: true, reference: true, status: true, workNote: true },',
    'load existing workNote for decision note persistence');
  next = replaceRequired(next,
    "    const diaryText = note\n      ? `${actor.name}: ${DECISION_LABEL[decision]}. Note: ${note}`\n      : `${actor.name}: ${DECISION_LABEL[decision]}.`;\n\n    await this.prisma.$transaction(async (tx) => {",
    "    const diaryText = note\n      ? `${actor.name}: ${DECISION_LABEL[decision]}. Note: ${note}`\n      : `${actor.name}: ${DECISION_LABEL[decision]}.`;\n    const decidedAt = new Date();\n\n    await this.prisma.$transaction(async (tx) => {",
    'capture one timestamp for the approval transition');
  next = replaceRequired(next,
    '        data: { status: nextStatus },',
    "        data: {\n          status: nextStatus,\n          completedAt: decision === 'COMPLETED' ? decidedAt : null,\n          completedById: decision === 'COMPLETED' ? actor.id : null,\n          completedByName: decision === 'COMPLETED' ? actor.name : null,\n          ...(note ? { workNote: job.workNote ? `${job.workNote}\\n\\n${note}` : note } : {}),\n        },",
    'persist approval note and completion metadata');
  next = replaceRequired(next,
    "          color: diaryColor,\n        },",
    "          color: diaryColor,\n          eventType: 'APPROVAL_DECISION',\n          metadata: { decision, note, oldStatus: 'Needs Approval', newStatus: STATUS_LABEL[nextStatus], decidedById: actor.id, decidedAt: decidedAt.toISOString() },\n        },",
    'record structured approval audit metadata');
  next = replaceRequired(next,
    "    return {\n      id: job.id,\n      reference: job.reference,",
    "    const requestEntry = job.diary.find((entry) => /to needs approval\.?$/i.test(entry.text));\n    return {\n      id: job.id,\n      reference: job.reference,",
    'capture original approval request actor');
  next = replaceRequired(next,
    "      tag: 'Needs approval',",
    "      tag: 'Needs approval',\n      flaggedBy: requestEntry?.author || job.createdByName || job.reporterName,\n      approvalRequestedAt: requestedAt.toISOString(),",
    'return who flagged the job and when');
  next = replaceRequired(next,
    "    return {\n      data: jobs.map((job) => this.serialize(job, now)),",
    "    const oldestFirstJobs = [...jobs].sort((a, b) => this.approvalRequestedAt(a).getTime() - this.approvalRequestedAt(b).getTime());\n    return {\n      data: oldestFirstJobs.map((job) => this.serialize(job, now)),",
    'sort approval queue by actual request time');
  return next;
}, 'align Approvals with core Job record');

console.log('\nPhase 1 Core Jobs Architecture source updates applied.');
