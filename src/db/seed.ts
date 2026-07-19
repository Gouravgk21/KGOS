import { db } from './database';

/** Seed only the canonical single-user tables used by the command center.
 * Additional records are created through their own screens; this function is
 * deliberately idempotent and never overwrites live data. */
export async function seedDatabase(): Promise<void> {
  const now = new Date().toISOString();
  const dateFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

  if (await db.goals.count() === 0) {
    await db.goals.bulkAdd([
      { title: 'Build KAFS into a leading hydrocolloid systems company', description: 'Create a resilient research, formulation, and commercial operating system.', category: '10 Year', horizon: 'DECADE', progress: 15, dueDate: '2036-12-31', createdAt: now },
      { title: 'Complete the current formulation validation cycle', description: 'Validate the dairy stabilizer blend with documented process controls.', category: 'Quarterly', horizon: 'QUARTERLY', progress: 40, dueDate: dateFromNow(90), createdAt: now }
    ]);
  }

  if (await db.tasks.count() === 0) {
    await db.tasks.bulkAdd([
      { title: 'Review dairy stabilizer trial data', status: 'IN_PROGRESS', priority: 'HIGH', category: 'Business', dueDate: dateFromNow(2), createdAt: now },
      { title: 'Plan this week\'s exam revision blocks', status: 'TODO', priority: 'MEDIUM', category: 'Government Exams', dueDate: dateFromNow(1), createdAt: now },
      { title: 'Log sleep and recovery check-in', status: 'TODO', priority: 'LOW', category: 'Health', dueDate: dateFromNow(0), createdAt: now }
    ]);
  }

  if (await db.leads.count() === 0) {
    await db.leads.bulkAdd([
      { companyName: 'Heritage Foods Ltd', contactPerson: 'Dr. Ramesh Kumar', email: 'ramesh.k@heritage.example', productInterest: 'Kappa Carrageenan', status: 'Trial', stage: 'TRIAL', opportunityValue: 250000, nextFollowUp: dateFromNow(3), notes: 'Dairy stabilizer trial in progress.', createdAt: now },
      { companyName: 'Kwality Confectionery', contactPerson: 'Anil Mehta', email: 'anil.mehta@example.com', productInterest: 'Iota Carrageenan', status: 'Sample Sent', stage: 'SAMPLE_SENT', opportunityValue: 120000, nextFollowUp: dateFromNow(7), notes: 'Sample dispatched for gummy application.', createdAt: now }
    ]);
  }

  if (await db.ingredients.count() === 0) {
    await db.ingredients.bulkAdd([
      { ingredientCode: 'ING-0001', name: 'Kappa Carrageenan', category: 'Hydrocolloid', insNumber: '407', specification: 'Rigid gel; hot soluble', createdAt: now },
      { ingredientCode: 'ING-0002', name: 'Locust Bean Gum', category: 'Hydrocolloid', insNumber: '410', specification: 'Synergistic with Kappa Carrageenan', createdAt: now }
    ]);
  }

  if (await db.formulations.count() === 0) {
    await db.formulations.bulkAdd([
      { formulationCode: 'FORM-0001', name: 'Dairy Stabilizer Blend', version: '1', targetApplication: 'Ice cream', description: 'Initial Kappa/LBG validation blend.', status: 'Active', costPerKg: 0, ingredientsList: '[]', createdAt: now, updatedAt: now }
    ]);
  }
}

export async function resetAndReseed(): Promise<void> {
  await Promise.all([
    db.tasks.clear(), db.goals.clear(), db.leads.clear(), db.ingredients.clear(), db.formulations.clear()
  ]);
  await seedDatabase();
}
