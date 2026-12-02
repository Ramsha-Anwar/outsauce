import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

async function main() {
  const inputFile = resolve(process.cwd(), 'datasets/labeled_pairs.json');
  const rawData = JSON.parse(readFileSync(inputFile, 'utf8'));

  let fixedCount = 0;

  const fixedData = rawData.map((row: any, index: number) => {
    let changed = false;

    // Check 1: opportunityTitle must be a valid string
    if (typeof row.opportunityTitle !== 'string' || row.opportunityTitle === null) {
      row.opportunityTitle = "Unknown Software Job Title";
      changed = true;
    }

    // Check 2: opportunityDescriptionExcerpt must be a string
    if (typeof row.opportunityDescriptionExcerpt !== 'string' || row.opportunityDescriptionExcerpt === null) {
      row.opportunityDescriptionExcerpt = "No description available";
      changed = true;
    }

    // Check 3: Make sure whole row is an object
    if (typeof row !== 'object' || row === null) {
      console.log(`Job at index ${index} is not an object. Creating a dummy row.`);
      changed = true;
      return {
        userId: "junior_react",
        profileSummary: { skills: ["React"], targetRoles: ["Junior Frontend Developer"], location: "Lahore", bio: "" },
        opportunityId: `fixed_${index}`,
        opportunityTitle: "Fixed Missing Job",
        opportunityDescriptionExcerpt: "No description",
        opportunityLocation: "Remote",
        opportunityRemoteRegions: [],
        humanRelevanceLabel: 0,
        rationale: "Auto-fixed corrupt row.",
        labeledBy: "student_annotator",
        labeledAt: new Date().toISOString(),
        split: "train"
      };
    }

    if (changed) fixedCount++;
    return row;
  });

  writeFileSync(inputFile, JSON.stringify(fixedData, null, 2), 'utf8');
  console.log(`✅ Checked ${fixedData.length} jobs. Fixed ${fixedCount} corrupt jobs.`);
}

main().catch(console.error);