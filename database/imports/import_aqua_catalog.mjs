import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const csvPath = process.argv[2] ?? '/Users/gouravgk21/Downloads/Formulations(Formulations).csv';
const sourceName = 'Flyer Aqua colloids.pdf';

const common = {
  brand: 'Aqua Colloids',
  productFamily: 'Carrageenan Solutions',
  appearance: 'Fine powder',
  color: 'Off-white',
  odor: 'Neutral',
  packaging: '25 kg multi-walled paper bag with polyethylene liner',
  storageCondition: 'Store in a cool and dry place',
  shelfLifeMonths: 24,
  productStatus: 'ACTIVE',
  isActive: true,
  version: '1.0',
};

const products = [
  { code: 'AQUAGEL-250', name: 'AQUAGEL 250', category: 'Carrageenan', type: 'Semi-refined Kappa Carrageenan', dose: [0.3, 0.4, 0.5], applications: ['CHOCOLATE_MILK','JELLY','SAUSAGE','BEER','WET_PET_FOOD','AIR_FRESHENER','TOOTHPASTE'], description: 'Kappa carrageenan powder extracted from natural seaweed for gelling, thickening, stabilizing, emulsifying, and texture enhancement.' },
  { code: 'AQUAIOTA', name: 'AQUAIOTA', category: 'Carrageenan', type: 'Iota Carrageenan', applications: ['CHOCOLATE_MILK','JELLY','SAUSAGE','WET_PET_FOOD'], description: 'Iota carrageenan solution providing elastic gels, emulsion stability, and smooth texture.' },
  { code: 'AQUA-IC', name: 'AQUA IC', category: 'Dairy Stabilizer', type: 'Ice Cream Stabilizer', dose: [0.3, 0.4, 0.5], applications: ['ICE_CREAM'], description: 'Carrageenan-based ice cream stabilizer supporting homogeneous meltdown, ice-crystal control, smooth texture, and creamy mouthfeel.', odor: 'Almost neutral' },
  { code: 'AQUABIND', name: 'AQUABIND', category: 'Meat Stabilizer', type: 'Processed Meat Binder', dose: [0.3, 0.4, 0.5], applications: ['PROCESSED_MEAT'], description: 'Carrageenan-based solution for processed meat that enhances texture, juiciness, and binding.' },
  { code: 'AQUATEXTURE', name: 'AQUATEXTURE', category: 'Meat Stabilizer', type: 'Whole Meat Texturizer', dose: [0.3, 0.4, 0.5], applications: ['PROCESSED_MEAT'], description: 'Carrageenan formulation for whole meat that improves texture and moisture retention.' },
  { code: 'AQUAGEL-PBM', name: 'AQUAGEL PBM', category: 'Plant-based Stabilizer', type: 'Plant-based Meat Binder', dose: [0.3, 0.4, 0.5], applications: ['PLANT_BASED_MEAT'], description: 'Carrageenan solution for plant-based meat providing texture, stability, and moisture retention.' },
  { code: 'AQUATHICK', name: 'AQUATHICK', category: 'Dairy Stabilizer', type: 'Flavoured Milk Stabilizer', dose: [0.3, 0.4, 0.5], applications: ['FLAVOURED_MILK'], description: 'Carrageenan product for flavoured milk, supporting smoothness, stability, and thick texture.' },
  { code: 'AQUALACTA', name: 'AQUALACTA', category: 'Dairy Stabilizer', type: 'Chocolate Milk Stabilizer', dose: [0.3, 0.4, 0.5], applications: ['CHOCOLATE_MILK'], description: 'Carrageenan product for chocolate milk, providing stability and a smooth, thick texture.' },
  { code: 'AQUAWHIP', name: 'AQUAWHIP', category: 'Dairy Stabilizer', type: 'Whipping Cream Stabilizer', dose: [0.3, 0.4, 0.5], applications: ['WHIPPING_CREAM'], description: 'Carrageenan solution for dairy and non-dairy whipping cream, supporting stability, texture, and overrun.' },
  { code: 'AQUAGUM', name: 'AQUAGUM', category: 'Dairy Stabilizer', type: 'Khoya Stabilizer', dose: [0.3, 0.4, 0.5], applications: ['KHOYA'], description: 'Specialized solution for khoya texture and stability.' },
  { code: 'AQUA-CS-JL', name: 'AQUA CS JL', category: 'Confectionery Stabilizer', type: 'Jelly Gelling System', dose: [0.3, 1.65, 3.0], applications: ['JELLY'], description: 'Carrageenan system for water gels and jellies, providing texture and stability.' },
  { code: 'AQUA-CS-JM', name: 'AQUA CS JM', category: 'Confectionery Stabilizer', type: 'Jam and Dessert Gel System', dose: [0.3, 1.65, 3.0], applications: ['JAM'], description: 'Carrageenan system for fruit desserts and jam texture and stability.' },
  { code: 'AQUACARRAGUM', name: 'AQUACARRAGUM', category: 'Confectionery Stabilizer', type: 'Gummy Gelling System', dose: [0.3, 1.65, 3.0], applications: ['GUMMIES'], description: 'Carrageenan system for gummy candies with texture and stability.' },
  { code: 'AQUAFLOC', name: 'AQUAFLOC', category: 'Brewing Processing Aid', type: 'Beer Clarifier', dose: [0.3, 0.4, 0.5], applications: ['BEER'], description: 'Seaweed-derived carrageenan solution for beer clarity, stability, protein flocculation, and wort recovery.' },
  { code: 'AQUAFRESH', name: 'AQUAFRESH', category: 'Home Care', type: 'Air Freshener Gel System', dose: [0.3, 2.65, 5.0], applications: ['AIR_FRESHENER'], description: 'Carrageenan system for stable air-freshener gels and controlled fragrance release.' },
];

const aliases = new Map(Object.entries({
  'src': 'SRC_KAPPA', 'src (kappa)': 'SRC_KAPPA',
  'iota': 'IOTA', 'refined iota': 'IOTA',
  'src iota': 'SRC_IOTA', 'b-iota': 'B_IOTA',
  'kappa': 'KAPPA', 'refined kappa': 'KAPPA', 'rc kappa': 'KAPPA',
  'bsrc': 'BSRC', 'dextrose': 'DEXTROSE', 'xanthan': 'XANTHAN',
  'kcl': 'KCL', 'konjac': 'KONJAC', 'na-citrate': 'SODIUM_CITRATE',
  'k-citrate': 'POTASSIUM_CITRATE', 'potassium citrate': 'POTASSIUM_CITRATE',
  'guar': 'GUAR', 'guar gum': 'GUAR', 'guargum': 'GUAR',
  'caco3': 'CALCIUM_CARBONATE', 'caso4': 'CALCIUM_SULFATE',
  'lbg': 'LBG', 'fumaric': 'FUMARIC_ACID', 'gms': 'GMS', 'cmc': 'CMC',
  'tapioca starch': 'TAPIOCA_STARCH', 'tetra sodium pyrophosphate': 'TSPP',
  'tspp': 'TSPP', 'tara': 'TARA_GUM', 'p80': 'POLYSORBATE_80',
  'nacl': 'SODIUM_CHLORIDE', 'lg': 'LG',
}));

const ingredientMaster = {
  SRC_KAPPA: { code: 'ING-SRC-KAPPA', name: 'Semi-refined Kappa Carrageenan', commonName: 'Processed Eucheuma Seaweed', insNumber: '407a', category: 'Hydrocolloid', functionalClass: 'Gelling agent; Stabilizer; Thickener', source: 'Red seaweed', botanicalSource: 'Kappaphycus alvarezii', originType: 'NATURAL', foodGrade: true, specification: 'Semi-refined kappa carrageenan' },
  IOTA: { code: 'ING-IOTA', name: 'Iota Carrageenan', commonName: 'Carrageenan', insNumber: '407', casNumber: '9000-07-1', category: 'Hydrocolloid', functionalClass: 'Gelling agent; Stabilizer; Thickener', source: 'Red seaweed', originType: 'NATURAL', foodGrade: true, specification: 'Refined iota carrageenan' },
  SRC_IOTA: { code: 'ING-SRC-IOTA', name: 'Semi-refined Iota Carrageenan', commonName: 'Processed Eucheuma Seaweed', insNumber: '407a', category: 'Hydrocolloid', functionalClass: 'Gelling agent; Stabilizer; Thickener', source: 'Red seaweed', originType: 'NATURAL', foodGrade: true },
  B_IOTA: { code: 'ING-B-IOTA', name: 'B-Iota Carrageenan', commonName: 'Iota Carrageenan', insNumber: '407', casNumber: '9000-07-1', category: 'Hydrocolloid', source: 'Red seaweed', originType: 'NATURAL', foodGrade: true },
  KAPPA: { code: 'ING-0001', name: 'Kappa Carrageenan', commonName: 'Carrageenan', insNumber: '407', casNumber: '9000-07-1', category: 'Hydrocolloid', functionalClass: 'Gelling agent; Stabilizer; Thickener', source: 'Red seaweed', botanicalSource: 'Kappaphycus alvarezii', originType: 'NATURAL', foodGrade: true, specification: 'Refined kappa carrageenan' },
  BSRC: { code: 'ING-BSRC', name: 'Bleached Semi-refined Carrageenan', commonName: 'Processed Eucheuma Seaweed', insNumber: '407a', category: 'Hydrocolloid', source: 'Red seaweed', originType: 'NATURAL', foodGrade: true },
  DEXTROSE: { code: 'ING-DEXTROSE', name: 'Dextrose', commonName: 'D-Glucose', category: 'Sugar', source: 'Plant starch', originType: 'NATURAL', foodGrade: true },
  XANTHAN: { code: 'ING-XANTHAN', name: 'Xanthan Gum', insNumber: '415', casNumber: '11138-66-2', category: 'Hydrocolloid', functionalClass: 'Thickener; Stabilizer', source: 'Microbial fermentation', originType: 'NATURAL', foodGrade: true },
  KCL: { code: 'ING-KCL', name: 'Potassium Chloride', commonName: 'KCl', insNumber: '508', casNumber: '7447-40-7', category: 'Mineral Salt', functionalClass: 'Gelling aid; Firming agent', foodGrade: true },
  KONJAC: { code: 'ING-KONJAC', name: 'Konjac Flour', commonName: 'Konjac Gum', insNumber: '425(i)', category: 'Hydrocolloid', source: 'Konjac tuber', botanicalSource: 'Amorphophallus konjac', originType: 'NATURAL', foodGrade: true },
  SODIUM_CITRATE: { code: 'ING-SODIUM-CITRATE', name: 'Sodium Citrate', insNumber: '331', category: 'Acidity Regulator', functionalClass: 'Acidity regulator; Sequestrant', foodGrade: true },
  POTASSIUM_CITRATE: { code: 'ING-POTASSIUM-CITRATE', name: 'Potassium Citrate', insNumber: '332', category: 'Acidity Regulator', functionalClass: 'Acidity regulator; Sequestrant', foodGrade: true },
  GUAR: { code: 'ING-GUAR', name: 'Guar Gum', insNumber: '412', casNumber: '9000-30-0', category: 'Hydrocolloid', functionalClass: 'Thickener; Stabilizer', source: 'Guar seed', botanicalSource: 'Cyamopsis tetragonoloba', originType: 'NATURAL', foodGrade: true },
  CALCIUM_CARBONATE: { code: 'ING-CALCIUM-CARBONATE', name: 'Calcium Carbonate', commonName: 'CaCO3', insNumber: '170(i)', casNumber: '471-34-1', category: 'Mineral Salt', foodGrade: true },
  CALCIUM_SULFATE: { code: 'ING-CALCIUM-SULFATE', name: 'Calcium Sulfate', commonName: 'CaSO4', insNumber: '516', casNumber: '7778-18-9', category: 'Mineral Salt', foodGrade: true },
  LBG: { code: 'ING-0002', name: 'Locust Bean Gum', commonName: 'Carob Bean Gum', insNumber: '410', casNumber: '9000-40-2', category: 'Hydrocolloid', functionalClass: 'Thickener; Stabilizer', source: 'Carob seed', botanicalSource: 'Ceratonia siliqua', originType: 'NATURAL', foodGrade: true },
  FUMARIC_ACID: { code: 'ING-FUMARIC', name: 'Fumaric Acid', insNumber: '297', casNumber: '110-17-8', category: 'Acidity Regulator', foodGrade: true },
  GMS: { code: 'ING-GMS', name: 'Glycerol Monostearate', commonName: 'GMS', insNumber: '471', category: 'Emulsifier', functionalClass: 'Emulsifier; Stabilizer', foodGrade: true },
  CMC: { code: 'ING-CMC', name: 'Sodium Carboxymethyl Cellulose', commonName: 'CMC', insNumber: '466', casNumber: '9004-32-4', category: 'Hydrocolloid', functionalClass: 'Thickener; Stabilizer', foodGrade: true },
  TAPIOCA_STARCH: { code: 'ING-TAPIOCA-STARCH', name: 'Tapioca Starch', category: 'Starch', source: 'Cassava root', botanicalSource: 'Manihot esculenta', originType: 'NATURAL', foodGrade: true },
  TSPP: { code: 'ING-TSPP', name: 'Tetrasodium Pyrophosphate', commonName: 'TSPP', insNumber: '450(iii)', casNumber: '7722-88-5', category: 'Phosphate', functionalClass: 'Acidity regulator; Emulsifying salt; Sequestrant', foodGrade: true },
  TARA_GUM: { code: 'ING-TARA', name: 'Tara Gum', insNumber: '417', casNumber: '39300-88-4', category: 'Hydrocolloid', source: 'Tara seed', botanicalSource: 'Caesalpinia spinosa', originType: 'NATURAL', foodGrade: true },
  POLYSORBATE_80: { code: 'ING-P80', name: 'Polysorbate 80', insNumber: '433', casNumber: '9005-65-6', category: 'Emulsifier', functionalClass: 'Emulsifier; Stabilizer', foodGrade: true },
  SODIUM_CHLORIDE: { code: 'ING-NACL', name: 'Sodium Chloride', commonName: 'Common salt', casNumber: '7647-14-5', category: 'Mineral Salt', foodGrade: true },
  LG: { code: 'ING-LG', name: 'LG (source abbreviation)', category: 'Unclassified', specification: 'Source abbreviation retained; full identity requires confirmation', foodGrade: true },
};

const categoryApplication = {
  'Meat Applications': 'PROCESSED_MEAT', 'Air Freshner Gel': 'AIR_FRESHENER',
  'Beer Refining': 'BEER', 'Tilley formulation': 'PROCESSED_MEAT',
};

function parseCsv(text) {
  const rows = text.split(/\r?\n/).filter((_, index, all) => index < all.length - 1 || all[index]).map(line => line.split(','));
  const starts = [0, 3, 6, 9, 12, 15, 18];
  const recipes = [];
  for (const start of starts) {
    const category = (rows[0]?.[start] ?? '').trim();
    let pendingName = null;
    let current = null;
    for (let index = 1; index < rows.length; index += 1) {
      const label = (rows[index]?.[start] ?? '').trim();
      const value = (rows[index]?.[start + 1] ?? '').trim();
      if (!label && !value) continue;
      if (label.toLowerCase() === 'ingredients' && value === '%') {
        if (pendingName) {
          current = { category, name: pendingName, sourceRow: index + 1, ingredients: [] };
          recipes.push(current);
          pendingName = null;
        }
      } else if (label && !value) {
        pendingName = label;
        current = null;
      } else if (label && Number.isFinite(Number(value)) && current) {
        current.ingredients.push({ sourceName: label, percentage: Number(value) });
      }
    }
  }
  const seen = new Set();
  return recipes.filter(recipe => {
    const signature = JSON.stringify([recipe.name.toLowerCase(), recipe.ingredients.map(i => [i.sourceName.trim().toLowerCase(), i.percentage]).sort()]);
    if (seen.has(signature)) return false;
    seen.add(signature);
    const total = recipe.ingredients.reduce((sum, row) => sum + row.percentage, 0);
    if (Math.abs(total - 100) > 0.0001) throw new Error(`${recipe.name} totals ${total}, not 100`);
    return true;
  });
}

function formulationCode(name, index) {
  const slug = name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 42);
  return `CSV-${String(index + 1).padStart(3, '0')}-${slug}`;
}

function applicationFor(recipe) {
  const name = recipe.name.toLowerCase();
  if (name.includes('burger')) return 'BURGER_PATTY';
  if (name.includes('jelly') || name === 'jelly') return 'JELLY';
  if (name.includes('gummy')) return 'GUMMIES';
  if (name === 'jam') return 'JAM';
  if (name.includes('aqualacta') || name.includes('cm 922')) return 'CHOCOLATE_MILK';
  if (name.includes('aquathick') || name.includes('uhm 822')) return 'FLAVOURED_MILK';
  if (name.includes('aqu ic')) return 'ICE_CREAM';
  if (name.includes('afg')) return 'AIR_FRESHENER';
  if (name.includes('floc')) return 'BEER';
  return categoryApplication[recipe.category] ?? null;
}

function productFor(recipe) {
  const name = recipe.name.toLowerCase();
  if (name.includes('aqualacta') || name.includes('cm 922')) return 'AQUALACTA';
  if (name.includes('aquathick') || name.includes('uhm 822')) return 'AQUATHICK';
  if (name.includes('aquagum')) return 'AQUAGUM';
  if (name.includes('aqu ic')) return 'AQUA-IC';
  if (name.includes('floc')) return 'AQUAFLOC';
  if (name.includes('afg')) return 'AQUAFRESH';
  if (name.includes('gummy')) return 'AQUACARRAGUM';
  if (name === 'jelly' || name.includes('water jelly')) return 'AQUA-CS-JL';
  if (name === 'jam') return 'AQUA-CS-JM';
  if (recipe.category === 'Meat Applications' || recipe.category === 'Tilley formulation') return 'AQUABIND';
  return null;
}

const csvText = await fs.readFile(csvPath, 'utf8');
const recipes = parseCsv(csvText);

const result = await prisma.$transaction(async tx => {
  const extraApplications = [
    ['MEAT','PROCESSED_MEAT','Processed Meat'],['MEAT','PLANT_BASED_MEAT','Plant-based Meat'],
    ['DAIRY','KHOYA','Khoya'],
  ];
  for (const [industryCode, applicationCode, applicationName] of extraApplications) {
    const industry = await tx.industry.findUniqueOrThrow({ where: { industryCode } });
    await tx.application.upsert({ where: { applicationCode }, update: { applicationName, industryId: industry.id }, create: { applicationCode, applicationName, industryId: industry.id } });
  }

  const certificationRows = await tx.certification.findMany({ where: { certificationCode: { in: ['HALAL', 'KOSHER', 'VEGAN', 'ISO_22000'] } } });
  const fssai = await tx.regulatoryAuthority.findUniqueOrThrow({ where: { authorityCode: 'FSSAI' } });

  const productIds = new Map();
  for (const item of products) {
    const row = await tx.product.upsert({
      where: { productCode: item.code },
      update: { ...common, productName: item.name, commercialName: item.name, category: item.category, productType: item.type, description: item.description, odor: item.odor ?? common.odor, metadata: { source: sourceName, evidence: 'marketing_flyer' } },
      create: { ...common, productCode: item.code, productName: item.name, commercialName: item.name, category: item.category, productType: item.type, description: item.description, odor: item.odor ?? common.odor, metadata: { source: sourceName, evidence: 'marketing_flyer' } },
    });
    productIds.set(item.code, row.id);
    await tx.productCertification.deleteMany({ where: { productId: row.id } });
    for (const certification of certificationRows) {
      await tx.productCertification.create({ data: { productId: row.id, certificationId: certification.id, status: 'CLAIMED_FROM_FLYER', remarks: `Certification logo shown in ${sourceName}; certificate number and validity were not provided.` } });
    }
    await tx.productRegulatoryRecord.deleteMany({ where: { productId: row.id, authorityId: fssai.id } });
    await tx.productRegulatoryRecord.create({ data: { productId: row.id, authorityId: fssai.id, complianceStatus: 'CLAIMED_FROM_FLYER - DOCUMENT VERIFICATION REQUIRED', regulationReference: sourceName, remarks: 'FSSAI logo appears in the source flyer; license and supporting certificate were not supplied.' } });
    await tx.productApplication.deleteMany({ where: { productId: row.id } });
    await tx.dosageLibrary.deleteMany({ where: { productId: row.id, formulationId: null } });
    for (const applicationCode of item.applications) {
      const application = await tx.application.findUniqueOrThrow({ where: { applicationCode }, include: { industry: true } });
      await tx.productApplication.create({ data: { productId: row.id, applicationId: application.id, notes: `Source: ${sourceName}` } });
      if (item.dose) await tx.dosageLibrary.create({ data: { productId: row.id, applicationId: application.id, industryId: application.industryId, minimumDose: item.dose[0], recommendedDose: item.dose[1], maximumDose: item.dose[2], unit: '%', basis: 'FINISHED_PRODUCT', referenceStandard: sourceName, remarks: 'Recommended value is the midpoint of the flyer range.', isActive: true } });
    }
  }

  const ingredientIds = new Map();
  for (const [key, item] of Object.entries(ingredientMaster)) {
    const data = { ingredientCode: item.code, name: item.name, commonName: item.commonName, insNumber: item.insNumber, casNumber: item.casNumber, category: item.category, functionalClass: item.functionalClass, source: item.source, botanicalSource: item.botanicalSource, originType: item.originType, foodGrade: item.foodGrade ?? true, specification: item.specification, fssaiStatus: item.insNumber ? 'IDENTIFIED_FOR_FSSAI_REVIEW' : 'INGREDIENT_IDENTITY_REVIEW_REQUIRED', metadata: { source: 'Formulations(Formulations).csv', normalizedFromAliases: [...aliases.entries()].filter(([, v]) => v === key).map(([k]) => k) }, isActive: true };
    const row = await tx.ingredient.upsert({ where: { ingredientCode: item.code }, update: data, create: data });
    ingredientIds.set(key, row.id);
  }

  const supplier = await tx.supplier.upsert({
    where: { name: 'AquaAgri Processing Pvt. Ltd.' },
    update: { contact_name: 'Krity Kishore', email: 'krity@aquagri.in', phone: '+91 9871091564 / +91 8368869428', location: 'SIPCOT Industrial Complex, Manamadurai, Sivagangai 630606, Tamil Nadu, India', notes: `Producer and supplier identified in ${sourceName}.` },
    create: { name: 'AquaAgri Processing Pvt. Ltd.', contact_name: 'Krity Kishore', email: 'krity@aquagri.in', phone: '+91 9871091564 / +91 8368869428', location: 'SIPCOT Industrial Complex, Manamadurai, Sivagangai 630606, Tamil Nadu, India', notes: `Producer and supplier identified in ${sourceName}.` },
  });
  for (const key of ['KAPPA', 'IOTA', 'SRC_KAPPA', 'SRC_IOTA', 'B_IOTA', 'BSRC']) {
    const ingredientId = ingredientIds.get(key);
    await tx.supplierIngredient.upsert({
      where: { supplierId_ingredientId: { supplierId: supplier.id, ingredientId } },
      update: { manufacturer: 'AquaAgri Processing Pvt. Ltd.', countryOrigin: 'India', isPreferred: true, isActive: true },
      create: { supplierId: supplier.id, ingredientId, manufacturer: 'AquaAgri Processing Pvt. Ltd.', countryOrigin: 'India', isPreferred: true, isActive: true },
    });
  }

  for (const [key, item] of Object.entries(ingredientMaster)) {
    if (!item.insNumber) continue;
    const ingredientId = ingredientIds.get(key);
    await tx.ingredientRegulatoryRecord.deleteMany({ where: { ingredientId, authorityId: fssai.id, identifier: `INS ${item.insNumber}` } });
    await tx.ingredientRegulatoryRecord.create({ data: { ingredientId, authorityId: fssai.id, identifier: `INS ${item.insNumber}`, complianceStatus: 'IDENTIFIED - VERIFY APPLICATION LIMIT', regulationReference: 'FSSAI Food Products Standards and Food Additives Regulations; Appendix A', remarks: 'Permission and maximum level depend on the finished-food category.' } });
  }

  const parameterData = [
    ['LOSS_ON_DRYING','Loss on Drying','NUMERIC','%'],['SULFATE','Sulfate (as SO4)','NUMERIC','%'],
    ['ACID_INSOLUBLE_ASH','Acid-insoluble Ash','NUMERIC','%'],['ACID_INSOLUBLE_MATTER','Acid-insoluble Matter','NUMERIC','%'],
    ['RESIDUAL_SOLVENTS','Residual Solvents','NUMERIC','%'],['TOTAL_PLATE_COUNT','Total Aerobic Plate Count','NUMERIC','cfu/g'],
    ['SALMONELLA','Salmonella','TEXT',null],['LEAD','Lead','NUMERIC','ppm'],['ARSENIC','Arsenic','NUMERIC','ppm'],
    ['CADMIUM','Cadmium','NUMERIC','ppm'],['MERCURY','Mercury','NUMERIC','ppm'],
  ];
  const parameters = new Map();
  for (const [parameterCode, parameterName, dataType, defaultUnit] of parameterData) {
    const row = await tx.specificationParameter.upsert({ where: { parameterCode }, update: { parameterName, dataType, defaultUnit }, create: { parameterCode, parameterName, dataType, defaultUnit } });
    parameters.set(parameterCode, row.id);
  }
  for (const code of ['PH','VISCOSITY','ASH']) {
    const row = await tx.specificationParameter.findUniqueOrThrow({ where: { parameterCode: code } });
    parameters.set(code, row.id);
  }
  const carrageenanSpecs = [
    ['LOSS_ON_DRYING',null,null,12,null,'%','Dry at 105 C to constant weight'],['PH',8,null,11,null,null,'1 in 100 suspension'],
    ['VISCOSITY',5,null,null,null,'cP','1.5% solution at 75 C'],['SULFATE',15,null,40,null,'%','Dried basis'],
    ['ASH',15,null,40,null,'%','Dried basis'],['ACID_INSOLUBLE_ASH',null,null,1,null,'%','Maximum'],
    ['ACID_INSOLUBLE_MATTER',null,null,2,null,'%','Maximum'],['RESIDUAL_SOLVENTS',null,null,0.1,null,'%','Ethanol, isopropanol or methanol, singly or combined'],
    ['TOTAL_PLATE_COUNT',null,null,5000,null,'cfu/g','Maximum'],['SALMONELLA',null,null,null,'Negative',null,'Per test'],
    ['LEAD',null,null,5,null,'ppm','Maximum'],['ARSENIC',null,null,3,null,'ppm','Maximum'],
    ['CADMIUM',null,null,1.5,null,'ppm','Maximum'],['MERCURY',null,null,1,null,'ppm','Maximum'],
  ];
  const fssaiReference = 'FSSAI Chapter 3, Carrageenan (INS 407), Version 2 (04.11.2024); FSSAI FAQ on contaminants for INS 407/407a';
  for (const key of ['KAPPA','IOTA','B_IOTA']) {
    const ingredientId = ingredientIds.get(key);
    await tx.ingredientSpecification.deleteMany({ where: { ingredientId, version: 'FSSAI-2024' } });
    for (const [parameterCode, minimumValue, targetValue, maximumValue, textValue, unit, testMethod] of carrageenanSpecs) {
      await tx.ingredientSpecification.create({ data: { ingredientId, parameterId: parameters.get(parameterCode), minimumValue, targetValue, maximumValue, textValue, unit, testMethod: `${testMethod}; ${fssaiReference}`, version: 'FSSAI-2024', isActive: true } });
    }
  }
  for (const key of ['SRC_KAPPA','SRC_IOTA','BSRC']) {
    const ingredientId = ingredientIds.get(key);
    await tx.ingredientSpecification.deleteMany({ where: { ingredientId, version: 'FSSAI-CONTAMINANTS' } });
    for (const [parameterCode, maximumValue] of [['LEAD',5],['ARSENIC',3],['CADMIUM',1.5],['MERCURY',1]]) {
      await tx.ingredientSpecification.create({ data: { ingredientId, parameterId: parameters.get(parameterCode), maximumValue, unit: 'ppm', testMethod: fssaiReference, version: 'FSSAI-CONTAMINANTS', isActive: true } });
    }
  }

  const functionRows = await tx.ingredientFunction.findMany();
  const functionByName = new Map(functionRows.map(row => [row.functionName, row.id]));
  const applicationRows = await tx.application.findMany();
  const appByCode = new Map(applicationRows.map(row => [row.applicationCode, row]));
  for (let index = 0; index < recipes.length; index += 1) {
    const recipe = recipes[index];
    const appCode = applicationFor(recipe);
    const app = appCode ? appByCode.get(appCode) : null;
    const productCode = productFor(recipe);
    const code = formulationCode(recipe.name, index);
    const formulation = await tx.formulation.upsert({
      where: { formulationCode: code },
      update: { name: recipe.name, productId: productCode ? productIds.get(productCode) : null, applicationId: app?.id, application: app?.applicationName ?? recipe.category, applicationCategory: recipe.category, industry: app?.industryId ? undefined : recipe.category, version: '1.0', status: 'ACTIVE', approvalStatus: 'SOURCE_IMPORTED', remarks: `Imported from CSV row ${recipe.sourceRow}.`, metadata: { source: 'Formulations(Formulations).csv', sourceRow: recipe.sourceRow }, isActive: true },
      create: { formulationCode: code, name: recipe.name, productId: productCode ? productIds.get(productCode) : null, applicationId: app?.id, application: app?.applicationName ?? recipe.category, applicationCategory: recipe.category, industry: recipe.category, version: '1.0', status: 'ACTIVE', approvalStatus: 'SOURCE_IMPORTED', remarks: `Imported from CSV row ${recipe.sourceRow}.`, metadata: { source: 'Formulations(Formulations).csv', sourceRow: recipe.sourceRow }, isActive: true },
    });
    await tx.formulationIngredient.deleteMany({ where: { formulationId: formulation.id } });
    for (let sequence = 0; sequence < recipe.ingredients.length; sequence += 1) {
      const sourceIngredient = recipe.ingredients[sequence];
      const alias = aliases.get(sourceIngredient.sourceName.trim().toLowerCase());
      if (!alias) throw new Error(`Unknown ingredient alias: ${sourceIngredient.sourceName}`);
      const master = ingredientMaster[alias];
      const functionName = master.category === 'Hydrocolloid' ? 'Stabilizer' : null;
      await tx.formulationIngredient.create({ data: { formulationId: formulation.id, ingredientId: ingredientIds.get(alias), sequence: sequence + 1, percentage: sourceIngredient.percentage, functionId: functionName ? functionByName.get(functionName) : null, remarks: `CSV source label: ${sourceIngredient.sourceName}` } });
    }
    await tx.formulationVersionSnapshot.upsert({
      where: { formulationId_version: { formulationId: formulation.id, version: '1.0' } },
      update: { approvalStatus: 'SOURCE_IMPORTED', formulationSnapshot: { source: 'Formulations(Formulations).csv', ingredients: recipe.ingredients }, isCurrent: true },
      create: { formulationId: formulation.id, version: '1.0', approvalStatus: 'SOURCE_IMPORTED', formulationSnapshot: { source: 'Formulations(Formulations).csv', ingredients: recipe.ingredients }, isCurrent: true },
    });
  }

  return { products: products.length, ingredients: ingredientIds.size, formulations: recipes.length };
}, { timeout: 600000 });

console.log(JSON.stringify(result));
await prisma.$disconnect();
