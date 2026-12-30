import { loadCatalog } from '../src/catalog.js';

try {
  const catalog = loadCatalog();
  const { counts } = catalog;
  console.log('Aisle Academy content check');
  console.log(`  regions:   ${counts.regions}`);
  console.log(`  customs:   ${counts.customs}`);
  console.log(`  journeys:  ${counts.journeys}`);
  console.log(`  quiz:      ${counts.quiz} questions`);
  console.log(`  scenarios: ${counts.scenarios}`);
  console.log(`  glossary:  ${counts.glossary}`);
  console.log(`  etiquette: ${counts.etiquette}`);
  for (const region of catalog.regions) {
    const regionCustoms = catalog.customs.filter((custom) => custom.regionId === region.id);
    console.log(`  - ${region.name}: ${regionCustoms.length} customs (${regionCustoms.map((custom) => custom.id).join(', ')})`);
  }
  console.log('Content OK.');
} catch (error) {
  console.error('Content check failed:');
  console.error(error.message);
  process.exit(1);
}
