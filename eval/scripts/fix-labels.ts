import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

async function main() {
  const inputFile = resolve(process.cwd(), 'datasets/labeled_pairs.json');
  const rawData = JSON.parse(readFileSync(inputFile, 'utf8'));

  const profiles: Record<string, any> = {
    junior_react: { skills: ["React", "TypeScript"], targetRoles: ["Junior Frontend Developer"], location: "Lahore", bio: "Junior Frontend dev." },
    junior_python: { skills: ["Python", "Django"], targetRoles: ["Junior Backend Engineer"], location: "Karachi", bio: "Junior Backend dev." },
    mid_fullstack: { skills: ["Node.js", "React", "MongoDB"], targetRoles: ["Mid-Level Full Stack Developer"], location: "Remote", bio: "Mid-level Full Stack dev." },
    mid_data: { skills: ["Python", "SQL", "Pandas"], targetRoles: ["Data Analyst"], location: "Islamabad", bio: "Mid-level Data Analyst." },
    senior_devops: { skills: ["AWS", "Kubernetes", "Terraform"], targetRoles: ["Senior DevOps Engineer"], location: "Lahore", bio: "Senior DevOps engineer." },
    senior_java: { skills: ["Java", "Spring Boot", "Microservices"], targetRoles: ["Senior Java Developer"], location: "Islamabad", bio: "Senior Java dev." },
    senior_uiux: { skills: ["Figma", "Product Design"], targetRoles: ["Senior UI/UX Designer"], location: "Remote", bio: "Senior UI/UX designer." },
    senior_data: { skills: ["Python", "Machine Learning", "Pandas"], targetRoles: ["Senior Data Scientist"], location: "Islamabad", bio: "Senior Data Scientist." }
  };

  const fixedData = rawData.map((row: any) => {
    const profile = profiles[row.userId];
    
    return {
      userId: row.userId,
      profileSummary: {
        skills: profile.skills,
        targetRoles: profile.targetRoles,
        location: profile.location,
        bio: profile.bio
      },
      opportunityId: row.opportunityId,
      opportunityTitle: row.opportunityTitle,
      opportunityDescriptionExcerpt: row.opportunityDescriptionExcerpt,
      opportunityLocation: "Remote",
      opportunityRemoteRegions: [],
      humanRelevanceLabel: row.humanRelevanceLabel,
      rationale: row.rationale,
      labeledBy: "student_annotator",
      labeledAt: new Date().toISOString(),
      split: row.split
    };
  });

  writeFileSync(inputFile, JSON.stringify(fixedData, null, 2), 'utf8');
  console.log(`✅ Fixed the format of ${fixedData.length} jobs.`);
}

main().catch(console.error);