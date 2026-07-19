'use server';

import { prisma } from '@/db/prisma';

// Single-user data gateway. Table names remain stable for the existing UI while
// this module maps them to the canonical Supabase/Prisma model names.
const MODEL_MAP: Record<string, string> = {
  tasks: 'task', goals: 'goal', leads: 'lead', healthLogs: 'dailyLog',
  dailyReviews: 'dailyLog', dailyLogs: 'dailyLog', researchPapers: 'researchPaper',
  exams: 'exam', knowledgeNotes: 'knowledgeNote', documents: 'document',
  projects: 'project', habits: 'habits', products: 'product', suppliers: 'supplier',
  transactions: 'transaction', contacts: 'contact', relationshipContacts: 'contact',
  opportunities: 'opportunity', formulations: 'formulation', ingredients: 'ingredient',
  batchRecords: 'batchRecord', studySessions: 'studySession', studyTopics: 'studyTopic',
  mockTests: 'mockTest', contentPieces: 'contentPiece', agentMemory: 'agentMemory',
  notifications: 'notification', budgetCategories: 'budgetCategory',
  automationRules: 'automationRule', sampleRequests: 'sampleRequest',
  skills: 'skill', timeAllocations: 'timeAllocation', knowledgeNodes: 'knowledgeNode',
  healthGoals: 'healthGoal'
  ,quotations: 'quotations', industries: 'industry', applications: 'application',
  leadProducts: 'leadProduct'
};

function modelFor(tableName: string): any | null {
  const modelName = MODEL_MAP[tableName];
  return modelName ? (prisma as any)[modelName] ?? null : null;
}

function asDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function asId(value: unknown): bigint | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return BigInt(value as string | number | bigint);
}

const UUID_TABLES = new Set(['products', 'formulations', 'ingredients', 'leadProducts']);

function asUuid(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return String(value);
}

function recordId(tableName: string, value: unknown): bigint | string | undefined {
  return UUID_TABLES.has(tableName) ? asUuid(value) : asId(value);
}

function outputId(tableName: string, value: bigint | string): number | string {
  return UUID_TABLES.has(tableName) ? String(value) : Number(value);
}

function cleanData(tableName: string, input: Record<string, any>): Record<string, any> {
  const data = { ...input };
  delete data.id;
  delete data.profile;
  delete data.ingredientsList;

  if (tableName === 'tasks') {
    data.projectId = asId(data.projectId);
    data.dueDate = asDate(data.dueDate);
  } else if (tableName === 'goals') {
    data.dueDate = asDate(data.dueDate);
    const horizonMap: Record<string, string> = { '10 Year': 'DECADE', '5 Year': 'FIVE_YEAR', Annual: 'ANNUAL', Quarterly: 'QUARTERLY', Monthly: 'MONTHLY' };
    data.horizon = data.horizon ?? horizonMap[String(data.category)] ?? 'ANNUAL';
    delete data.category;
  } else if (tableName === 'products') {
    data.productCode = data.productCode ?? data.sku;
    data.productName = data.productName ?? data.name;
    data.isActive = data.isActive ?? data.active ?? true;
    data.productStatus = String(data.productStatus ?? (data.isActive ? 'ACTIVE' : 'INACTIVE')).toUpperCase();
    delete data.sku; delete data.name; delete data.active;
  } else if (tableName === 'ingredients') {
    data.ingredientCode = data.ingredientCode ?? data.code;
    data.category = data.category ?? data.ingredientCategory;
    data.fssaiStatus = data.fssaiStatus ?? data.regulatoryStatus;
    if (data.updatedAt !== undefined) data.updatedAt = asDate(data.updatedAt);
    delete data.code; delete data.ingredientCategory; delete data.type; delete data.costPerKg;
    delete data.meshSizeSpec; delete data.viscositySpecRange; delete data.gelStrengthSpecRange;
    delete data.moistureMax; delete data.ashMax; delete data.phSpecRange; delete data.regulatoryStatus;
    delete data.properties; delete data.suppliers; delete data.chemicalName; delete data.description;
  } else if (tableName === 'leads') {
    data.industryId = data.industryId === null ? null : asUuid(data.industryId);
    data.applicationId = data.applicationId === null ? null : asUuid(data.applicationId);
    data.nextFollowUp = data.nextFollowUp === null ? null : asDate(data.nextFollowUp);
    data.productSentDate = data.productSentDate === null ? null : asDate(data.productSentDate);
    if (data.createdAt !== undefined) data.createdAt = asDate(data.createdAt);
    data.stage = data.stage ?? String(data.status ?? 'LEAD').toUpperCase().replaceAll(' ', '_');
    delete data.status;
    delete data.industry;
    delete data.application;
    delete data.products;
    delete data.industryName;
    delete data.applicationName;
  } else if (tableName === 'leadProducts') {
    data.leadId = asId(data.leadId);
    data.productId = asUuid(data.productId) ?? null;
    data.formulationId = asUuid(data.formulationId) ?? null;
    data.customSolutionName = String(data.customSolutionName ?? '').trim() || null;
    data.quantity = Math.max(0, Number(data.quantity) || 0);
    data.unitPrice = Math.max(0, Number(data.unitPrice) || 0);
  } else if (tableName === 'transactions') {
    data.occurred_on = asDate(data.date) ?? new Date();
    delete data.date;
  } else if (tableName === 'contacts' || tableName === 'relationshipContacts') {
    data.leadId = asId(data.leadId);
    data.linkedin_url = data.linkedin_url ?? data.linkedIn;
    data.relationship_type = data.relationship_type ?? data.type;
    data.relationshipScore = data.relationshipScore ?? data.interactionScore ?? 50;
    data.last_interaction_at = asDate(data.lastInteraction ?? data.lastContact);
    if (typeof data.tags === 'string') data.tags = data.tags.split(',').map((tag: string) => tag.trim()).filter(Boolean);
    delete data.linkedIn; delete data.type; delete data.interactionScore; delete data.interactionCount;
    delete data.lastInteraction; delete data.lastContact; delete data.company;
  } else if (tableName === 'suppliers') {
    data.contact_name = data.contact_name ?? data.contactPerson;
    delete data.contactPerson;
  } else if (tableName === 'researchPapers') {
    data.publication_year = Number(data.publication_year ?? data.year) || undefined;
    data.tags = data.tags ?? (data.topic ? [data.topic] : undefined);
    if (typeof data.tags === 'string') data.tags = data.tags.split(',').map((tag: string) => tag.trim()).filter(Boolean);
    delete data.year; delete data.topic; delete data.citations;
  } else if (tableName === 'exams') {
    data.examDate = asDate(data.examDate);
    data.application_deadline = asDate(data.applicationDeadline);
    data.total_marks = data.total_marks ?? data.totalMarks;
    data.target_score = data.target_score ?? data.targetScore;
    data.focus_areas = data.focus_areas ?? data.focusAreas;
    delete data.applicationDeadline; delete data.totalMarks; delete data.targetScore;
    delete data.focusAreas; delete data.studyHours; delete data.targetHours;
  } else if (tableName === 'healthLogs' || tableName === 'dailyReviews' || tableName === 'dailyLogs') {
    data.log_date = asDate(data.date) ?? new Date();
    data.sleepHours = data.sleepHours ?? data.sleep;
    data.waterIntakeMl = data.waterIntakeMl ?? (data.waterIntake ? Math.round(Number(data.waterIntake) * 250) : undefined);
    data.exercise_minutes = data.exercise_minutes ?? data.exercise;
    data.energyLevel = data.energyLevel ?? data.energy ?? data.energyMorning;
    data.weight_kg = data.weight_kg ?? data.weight;
    delete data.date; delete data.sleep; delete data.waterIntake; delete data.exercise; delete data.energy; delete data.energyMorning; delete data.weight;
  } else if (tableName === 'mockTests') {
    data.examId = asId(data.examId);
    data.taken_at = asDate(data.dateTaken) ?? new Date();
    delete data.dateTaken;
  } else if (tableName === 'studySessions') {
    data.examId = asId(data.examId);
    data.study_topic_id = asId(data.studyTopicId);
    data.occurred_at = asDate(data.date) ?? new Date();
    if (data.subject || data.topic) data.notes = [data.subject, data.topic, data.notes].filter(Boolean).join(' · ');
    delete data.studyTopicId; delete data.date; delete data.subject; delete data.topic;
  } else if (tableName === 'studyTopics') {
    data.examId = asId(data.examId);
    data.topic_name = data.topic_name ?? data.name;
    data.last_revised_on = asDate(data.lastRevised);
    data.next_revision_on = asDate(data.nextRevision);
    data.status = String(data.status ?? 'NOT_STARTED').toUpperCase().replaceAll(' ', '_');
    delete data.name; delete data.lastRevised; delete data.nextRevision; delete data.createdAt;
  } else if (tableName === 'batchRecords') {
    data.formulationId = asUuid(data.formulationId);
    data.batch_number = data.batch_number ?? data.batchId;
    data.status = String(data.status ?? 'PLANNED').toUpperCase().replaceAll(' ', '_');
    data.started_at = asDate(data.startDate) ?? new Date();
    data.completed_at = asDate(data.endDate);
    data.output_quantity = data.output_quantity ?? data.actualWeight ?? data.targetWeight;
    data.process_notes = data.process_notes ?? data.productName ?? data.notes;
    data.qa_result = data.qa_result ?? (data.qcPassed === true ? 'PASSED' : data.qcPassed === false ? 'FAILED' : undefined);
    delete data.batchId; delete data.startDate; delete data.endDate; delete data.targetWeight;
    delete data.actualWeight; delete data.productName; delete data.notes; delete data.qcPassed;
  } else if (tableName === 'formulations' || tableName === 'sampleRequests') {
    data.leadId = asId(data.leadId);
    data.formulationId = asUuid(data.formulationId);
    if (tableName === 'sampleRequests') data.productId = asUuid(data.productId);
    data.dispatchDate = asDate(data.dispatchDate);
    if (tableName === 'formulations') {
      data.productId = asUuid(data.productId);
      data.customerId = asId(data.customerId);
      data.applicationId = asUuid(data.applicationId);
      data.application = data.application ?? data.targetApplication;
      data.remarks = data.remarks ?? data.description ?? data.processingNotes;
      data.version = String(data.version ?? '1.0');
      data.status = String(data.status ?? 'DRAFT').toUpperCase();
      data.approvalStatus = String(data.approvalStatus ?? data.status ?? 'DRAFT').toUpperCase();
      data.updatedAt = asDate(data.updatedAt);
      delete data.leadId; delete data.formulationId; delete data.dispatchDate;
      delete data.targetApplication; delete data.description; delete data.costPerKg; delete data.processingNotes;
      delete data.targetViscosity; delete data.targetGelStrength; delete data.regulatoryStatus;
      delete data.microYeastMoldCfuGMax; delete data.microColiformsCfuGMax;
      delete data.microSalmonellaNeg; delete data.microEcoliNeg;
    } else {
      const parsedQuantity = typeof data.quantity === 'string' ? Number.parseFloat(data.quantity) : data.quantity;
      data.quantity = Number.isFinite(parsedQuantity) ? parsedQuantity : undefined;
      data.testingStartedAt = asDate(data.testingStartedAt);
      data.resultRecordedAt = asDate(data.resultRecordedAt);
    }
  } else if (tableName === 'timeAllocations') {
    data.occurredOn = asDate(data.date) ?? new Date();
    delete data.date;
  } else if (tableName === 'knowledgeNodes') {
    data.nodeType = data.nodeType ?? data.type ?? 'Idea';
    delete data.type;
  } else if (tableName === 'agentMemory') {
    data.memory_type = data.memory_type ?? data.type ?? 'context';
    data.related_entity_id = asId(data.related_entity_id ?? data.relatedId);
    data.related_entity_type =
      data.related_entity_type ?? (data.related_entity_id ? data.memory_type : undefined);
    data.createdAt = asDate(data.createdAt) ?? new Date();
    delete data.agentName;
    delete data.type;
    delete data.relatedId;
  } else if (tableName === 'healthGoals') {
    data.deadline = asDate(data.deadline);
  } else if (tableName === 'contentPieces') {
    data.content_type = data.content_type ?? data.type ?? 'IDEA';
    delete data.type;
    data.scheduled_for = asDate(data.scheduledDate);
    data.published_at = asDate(data.publishedDate);
    delete data.scheduledDate;
    delete data.publishedDate;
    if (typeof data.tags === 'string') data.tags = data.tags.split(',').map((tag: string) => tag.trim()).filter(Boolean);
    delete data.category;
  } else if (tableName === 'quotations') {
    data.lead_id = asId(data.leadId);
    data.quotation_number = data.quotation_number ?? data.quotationNumber;
    data.issue_date = asDate(data.issueDate) ?? new Date();
    data.valid_until = asDate(data.validUntil);
    data.subtotal = Number(data.subtotal ?? data.totalAmount ?? 0);
    data.tax_amount = Number(data.taxAmount ?? 0);
    data.discount_amount = Number(data.discountAmount ?? 0);
    data.total_amount = Number(data.totalAmount ?? data.subtotal ?? 0);
    data.status = String(data.status ?? 'DRAFT').toUpperCase();
    delete data.leadId; delete data.quotationNumber; delete data.issueDate; delete data.validUntil;
    delete data.totalAmount; delete data.taxAmount; delete data.discountAmount;
  }
  const allowedFields: Record<string, string[]> = {
    tasks: ['projectId', 'title', 'description', 'status', 'priority', 'category', 'dueDate', 'completed_at', 'createdAt', 'updatedAt'],
    goals: ['title', 'description', 'horizon', 'status', 'progress', 'dueDate', 'createdAt', 'updatedAt'],
    leads: ['company_id', 'industryId', 'applicationId', 'companyName', 'contactPerson', 'email', 'phone', 'productInterest', 'stage', 'opportunityValue', 'probability', 'nextFollowUp', 'productSentDate', 'source', 'notes', 'won_at', 'lost_at', 'createdAt', 'updatedAt'],
    leadProducts: ['leadId', 'productId', 'formulationId', 'customSolutionName', 'quantity', 'quantityUnit', 'unitPrice', 'currency', 'notes', 'createdAt', 'updatedAt'],
    contacts: ['company_id', 'leadId', 'name', 'role', 'email', 'phone', 'linkedin_url', 'relationship_type', 'relationshipScore', 'last_interaction_at', 'notes', 'tags', 'createdAt'],
    relationshipContacts: ['company_id', 'leadId', 'name', 'role', 'email', 'phone', 'linkedin_url', 'relationship_type', 'relationshipScore', 'last_interaction_at', 'notes', 'tags', 'createdAt'],
    suppliers: ['name', 'contact_name', 'email', 'phone', 'location', 'quality_rating', 'lead_time_days', 'notes', 'createdAt'],
    products: ['productCode', 'productName', 'commercialName', 'category', 'productFamily', 'productType', 'description', 'brand', 'productStatus', 'appearance', 'color', 'odor', 'shelfLifeMonths', 'packaging', 'storageCondition', 'basePricePerKg', 'isActive', 'metadata', 'version', 'createdAt', 'updatedAt'],
    ingredients: ['ingredientCode', 'name', 'commonName', 'scientificName', 'tradeName', 'insNumber', 'casNumber', 'category', 'functionalClass', 'source', 'botanicalSource', 'animalSource', 'originType', 'specification', 'foodGrade', 'color', 'odor', 'fssaiStatus', 'allergen', 'storage', 'shelfLifeMonths', 'metadata', 'isActive', 'createdAt', 'updatedAt'],
    formulations: ['formulationCode', 'productId', 'customerId', 'applicationId', 'name', 'application', 'applicationCategory', 'industry', 'process', 'version', 'customerType', 'customerCategory', 'processingMethod', 'processType', 'additionSequence', 'hydrationTemperature', 'processingTemperature', 'mixingSpeedRpm', 'hydrationTimeMin', 'pHMin', 'pHMax', 'dosageMin', 'dosageRecommended', 'dosageMax', 'dosageUnit', 'shelfLifeMonths', 'batchSize', 'batchUnit', 'yieldPercent', 'storage', 'remarks', 'status', 'approvalStatus', 'metadata', 'isActive', 'createdAt', 'updatedAt'],
    sampleRequests: ['leadId', 'formulationId', 'productId', 'clientName', 'applicationCategory', 'quantity', 'quantityUnit', 'status', 'dispatchDate', 'trialOutcome', 'nextStepAction', 'testingStartedAt', 'resultRecordedAt', 'technical_context', 'createdAt'],
    transactions: ['occurred_on', 'amount', 'type', 'category', 'description', 'counterparty', 'createdAt'],
    healthLogs: ['log_date', 'weight_kg', 'sleepHours', 'sleepQuality', 'waterIntakeMl', 'exercise_minutes', 'energyLevel', 'moodLevel', 'calorieIntakeKcal', 'proteinIntakeG', 'priorities', 'wins', 'challenges', 'learnings'],
    dailyLogs: ['log_date', 'weight_kg', 'sleepHours', 'sleepQuality', 'waterIntakeMl', 'exercise_minutes', 'energyLevel', 'moodLevel', 'calorieIntakeKcal', 'proteinIntakeG', 'priorities', 'wins', 'challenges', 'learnings'],
    dailyReviews: ['log_date', 'weight_kg', 'sleepHours', 'sleepQuality', 'waterIntakeMl', 'exercise_minutes', 'energyLevel', 'moodLevel', 'calorieIntakeKcal', 'proteinIntakeG', 'priorities', 'wins', 'challenges', 'learnings'],
    researchPapers: ['title', 'authors', 'journal', 'publication_year', 'doi', 'abstract', 'tags', 'status', 'notes', 'createdAt', 'updatedAt'],
    exams: ['name', 'authority', 'examDate', 'application_deadline', 'total_marks', 'target_score', 'status', 'focus_areas', 'createdAt', 'updatedAt'],
    studySessions: ['examId', 'study_topic_id', 'occurred_at', 'durationMinutes', 'notes', 'createdAt'],
    studyTopics: ['examId', 'subject', 'topic_name', 'importance', 'status', 'last_revised_on', 'next_revision_on'],
    batchRecords: ['formulationId', 'batch_number', 'status', 'started_at', 'completed_at', 'output_quantity', 'qa_result', 'process_notes', 'createdAt'],
    mockTests: ['examId', 'title', 'subject', 'totalQuestions', 'correctAnswers', 'time_taken_minutes', 'taken_at', 'createdAt'],
    contentPieces: ['title', 'content_type', 'status', 'content', 'tags', 'scheduled_for', 'published_at', 'impressions', 'engagements', 'platform', 'createdAt'],
    skills: ['name', 'level', 'category', 'createdAt'],
    timeAllocations: ['occurredOn', 'category', 'hoursPlanned', 'hoursActual', 'createdAt'],
    knowledgeNodes: ['title', 'nodeType', 'content', 'tags', 'linkedIds', 'createdAt'],
    agentMemory: ['agentId', 'memory_type', 'content', 'related_entity_type', 'related_entity_id', 'createdAt', 'updated_at'],
    healthGoals: ['metric', 'target', 'unit', 'deadline', 'createdAt']
    ,quotations: ['lead_id', 'quotation_number', 'status', 'currency', 'issue_date', 'valid_until', 'subtotal', 'tax_amount', 'discount_amount', 'total_amount', 'notes', 'terms']
  };
  const allowed = allowedFields[tableName];
  const entries = Object.entries(data).filter(([key, value]) => value !== undefined && (!allowed || allowed.includes(key)));
  return Object.fromEntries(entries);
}

function serialize(value: any) {
  return JSON.parse(JSON.stringify(value, (_key, item) => typeof item === 'bigint' ? Number(item) : item));
}

function databaseField(tableName: string, field: string) {
  const mappings: Record<string, Record<string, string>> = {
    healthLogs: { date: 'log_date', createdAt: 'updated_at' },
    dailyLogs: { date: 'log_date', createdAt: 'updated_at' },
    dailyReviews: { date: 'log_date', createdAt: 'updated_at' },
    transactions: { date: 'occurred_on' },
    mockTests: { dateTaken: 'taken_at', timeTaken: 'time_taken_minutes' },
    studySessions: { date: 'occurred_at', studyTopicId: 'study_topic_id' },
    contentPieces: { type: 'content_type', scheduledDate: 'scheduled_for', publishedDate: 'published_at' },
    leads: { status: 'stage' },
    contacts: { interactionScore: 'relationshipScore', lastInteraction: 'last_interaction_at', lastContact: 'last_interaction_at', linkedIn: 'linkedin_url', type: 'relationship_type' },
    relationshipContacts: { interactionScore: 'relationshipScore', lastInteraction: 'last_interaction_at', lastContact: 'last_interaction_at', linkedIn: 'linkedin_url', type: 'relationship_type' },
    timeAllocations: { date: 'occurred_on' },
    knowledgeNodes: { type: 'node_type' },
    agentMemory: { type: 'memory_type', relatedId: 'related_entity_id' }
  };
  return mappings[tableName]?.[field] ?? field;
}

function legacyShape(tableName: string, item: Record<string, any>): Record<string, any> {
  if (tableName === 'healthLogs' || tableName === 'dailyLogs' || tableName === 'dailyReviews') {
    return { ...item, id: item.log_date, date: item.log_date, sleep: item.sleepHours, waterIntake: item.waterIntakeMl ? Number(item.waterIntakeMl) / 250 : undefined, exercise: item.exercise_minutes, energy: item.energyLevel, energyMorning: item.energyLevel };
  }
  if (tableName === 'leads') {
    const label = String(item.stage ?? 'LEAD').split('_').map((part) => part[0] + part.slice(1).toLowerCase()).join(' ');
    return {
      ...item,
      products: Array.isArray(item.products) ? item.products.map((line: Record<string, any>) => ({ ...line, formulation: line.formulation ? legacyShape('formulations', line.formulation) : line.formulation })) : item.products,
      status: label,
      stage: item.stage,
      opportunityValue: Number(item.opportunityValue ?? 0),
      industryName: item.industry?.industryName,
      applicationName: item.application?.applicationName,
    };
  }
  if (tableName === 'contacts' || tableName === 'relationshipContacts') return { ...item, linkedIn: item.linkedin_url, type: item.relationship_type, interactionScore: item.relationshipScore, interactionCount: item.relationshipScore, lastInteraction: item.last_interaction_at, lastContact: item.last_interaction_at };
  if (tableName === 'products') return { ...item, name: item.productName, basePricePerKg: Number(item.basePricePerKg ?? 0) };
  if (tableName === 'formulations') {
    const recipe = Array.isArray(item.ingredients)
      ? item.ingredients.map((row: Record<string, any>) => ({
          name: row.ingredient?.name ?? 'Ingredient',
          pct: Number(row.percentage ?? 0) / 100,
          cost: Number(row.ingredient?.basePricePerKg ?? 0),
        }))
      : [];
    const costPerKg = recipe.reduce((total: number, row: { pct: number; cost: number }) => total + row.pct * row.cost, 0);
    return { ...item, status: String(item.status).charAt(0) + String(item.status).slice(1).toLowerCase(), targetApplication: item.application ?? '', description: item.remarks, processingNotes: item.remarks, costPerKg, ingredientsList: JSON.stringify(recipe) };
  }
  if (tableName === 'ingredients') return { ...item, type: item.category ?? 'Raw Material', costPerKg: 0, regulatoryStatus: item.fssaiStatus };
  if (tableName === 'researchPapers') return { ...item, year: item.publication_year?.toString(), topic: item.tags?.[0] ?? '', citations: 0 };
  if (tableName === 'exams') return { ...item, applicationDeadline: item.application_deadline, totalMarks: item.total_marks, targetScore: item.target_score, focusAreas: item.focus_areas, studyHours: 0, targetHours: 0 };
  if (tableName === 'studyTopics') return { ...item, name: item.topic_name, lastRevised: item.last_revised_on, nextRevision: item.next_revision_on, status: String(item.status).split('_').map((part: string) => part[0] + part.slice(1).toLowerCase()).join(' ') };
  if (tableName === 'batchRecords') return { ...item, batchId: item.batch_number, productName: item.process_notes ?? 'Batch', targetWeight: item.output_quantity, actualWeight: item.output_quantity, startDate: item.started_at, endDate: item.completed_at, qcPassed: item.qa_result === 'PASSED', status: String(item.status).split('_').map((part: string) => part[0] + part.slice(1).toLowerCase()).join(' ') };
  if (tableName === 'quotations') return { ...item, leadId: item.lead_id, quotationNumber: item.quotation_number, issueDate: item.issue_date, validUntil: item.valid_until, totalAmount: item.total_amount, taxAmount: item.tax_amount, discountAmount: item.discount_amount };
  if (tableName === 'transactions') return { ...item, date: item.occurred_on };
  if (tableName === 'mockTests') return { ...item, dateTaken: item.taken_at, timeTaken: item.time_taken_minutes };
  if (tableName === 'studySessions') return { ...item, date: item.occurred_at, studyTopicId: item.study_topic_id };
  if (tableName === 'contentPieces') return { ...item, type: item.content_type, scheduledDate: item.scheduled_for, publishedDate: item.published_at };
  if (tableName === 'timeAllocations') return { ...item, date: item.occurredOn };
  if (tableName === 'knowledgeNodes') return { ...item, type: item.nodeType };
  if (tableName === 'agentMemory') {
    return {
      ...item,
      agentName: String(item.agentId ?? '').toUpperCase(),
      type: item.memory_type,
      relatedId: item.related_entity_id,
    };
  }
  return item;
}

export async function executePrismaQuery(tableName: string, filters: any[], sorts: any[], limitVal: number | null) {
  const model = modelFor(tableName);
  if (!model) return [];
  const where: Record<string, any> = {};
  for (const filter of filters) {
    const field = databaseField(tableName, filter.field);
    if (filter.op === 'equals') where[field] = field.endsWith('Id') || field === 'id' ? recordId(tableName, filter.value) : filter.value;
    if (filter.op === 'anyOf') where[field] = { in: filter.value };
    if (filter.op === 'notEqual') where[field] = { not: filter.value };
  }
  try {
    let rows = await model.findMany({
      where,
      orderBy: sorts.map((sort: any) => ({ [databaseField(tableName, sort.field)]: sort.direction })),
      ...(limitVal ? { take: limitVal } : {}),
      ...(tableName === 'formulations'
        ? { include: { ingredients: { include: { ingredient: true }, orderBy: { sequence: 'asc' } } } }
        : {}),
      ...(tableName === 'leads' ? { include: { industry: true, application: true, products: { include: { product: true, formulation: { include: { ingredients: { include: { ingredient: true }, orderBy: { sequence: 'asc' } } } } }, orderBy: { createdAt: 'asc' } }, sampleRequests: { include: { product: true }, orderBy: { createdAt: 'desc' } } } } : {}),
    });
    for (const filter of filters) if (filter.op === 'filter' && typeof filter.fn === 'function') rows = rows.filter(filter.fn);
    return serialize(rows.map((row: Record<string, any>) => legacyShape(tableName, row)));
  } catch (error) {
    console.error(`Single-user query failed for ${tableName}:`, error);
    return [];
  }
}

export async function executePrismaMutation(tableName: string, action: string, payload: any) {
  const model = modelFor(tableName);
  if (!model) throw new Error(`${tableName} is not implemented in the single-user schema yet.`);
  const isDailyLog = tableName === 'healthLogs' || tableName === 'dailyLogs' || tableName === 'dailyReviews';
  if (isDailyLog && (action === 'add' || action === 'put')) {
    const data = cleanData(tableName, payload.item);
    const row = await model.upsert({ where: { log_date: data.log_date }, create: data, update: data });
    return serialize(row.log_date);
  }
  if (action === 'add') return outputId(tableName, (await model.create({ data: cleanData(tableName, payload.item) })).id);
  if (action === 'put') {
    const data = cleanData(tableName, payload.item);
    return payload.item.id
      ? outputId(tableName, (await model.update({ where: { id: recordId(tableName, payload.item.id) }, data })).id)
      : outputId(tableName, (await model.create({ data })).id);
  }
  if (action === 'update') {
    const where = isDailyLog ? { log_date: asDate(payload.id) } : { id: recordId(tableName, payload.id) };
    const row = await model.update({ where, data: cleanData(tableName, payload.changes) });
    return isDailyLog ? serialize(row.log_date) : outputId(tableName, row.id);
  }
  if (action === 'delete') { await model.delete({ where: isDailyLog ? { log_date: asDate(payload.id) } : { id: recordId(tableName, payload.id) } }); return true; }
  if (action === 'clear') { await model.deleteMany(); return true; }
  if (action === 'bulkAdd') { await model.createMany({ data: payload.items.map((item: Record<string, any>) => cleanData(tableName, item)), skipDuplicates: true }); return true; }
  throw new Error(`Unsupported mutation: ${action}`);
}

export type LeadOfferingInput = {
  productId?: string;
  formulationId?: string;
  customSolutionName?: string;
  quantity: number;
  quantityUnit: string;
  unitPrice: number;
  notes?: string;
};

export async function replaceLeadOfferings(leadId: number, offerings: LeadOfferingInput[]) {
  const normalized = offerings.map((offering) => {
    const productId = offering.productId?.trim() || null;
    const formulationId = offering.formulationId?.trim() || null;
    const customSolutionName = offering.customSolutionName?.trim() || null;
    if ([productId, formulationId, customSolutionName].filter(Boolean).length !== 1) {
      throw new Error('Every lead offering must be a product, formulation, or named custom solution.');
    }
    return {
      leadId: BigInt(leadId),
      productId,
      formulationId,
      customSolutionName,
      quantity: Math.max(0, Number(offering.quantity) || 0),
      quantityUnit: offering.quantityUnit.trim() || 'kg',
      unitPrice: Math.max(0, Number(offering.unitPrice) || 0),
      currency: 'INR',
      notes: offering.notes?.trim() || null,
    };
  });
  const opportunityValue = normalized.reduce((total, row) => total + row.quantity * row.unitPrice, 0);

  await prisma.$transaction(async (transaction) => {
    await transaction.leadProduct.deleteMany({ where: { leadId: BigInt(leadId) } });
    if (normalized.length) await transaction.leadProduct.createMany({ data: normalized });
    await transaction.lead.update({ where: { id: BigInt(leadId) }, data: { opportunityValue } });
  });
  return { opportunityValue };
}
