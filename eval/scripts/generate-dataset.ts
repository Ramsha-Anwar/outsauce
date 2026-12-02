import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnv } from './lib/env';

async function main() {
  loadEnv();

  console.log("Reading Kaggle dataset...");

  const csvFilePath = resolve(process.cwd(), 'datasets/linkedin_jobs.csv');
  let fileContent;

  try {
    fileContent = readFileSync(csvFilePath, 'utf8');
  } catch (e) {
    console.error("Error: linkedin_jobs.csv not found. Please place the file in eval/datasets/");
    return;
  }

  const lines = fileContent.split('\n').map(line => line.trim()).filter(line => line);
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const records = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',');
    if (values.length >= headers.length) {
      const row: any = {};
      headers.forEach((header, index) => {
        row[header] = values[index] ? values[index].replace(/^"|"$/g, '') : '';
      });
      records.push(row);
    }
  }

  const techKeywords = [
    'developer', 'engineer', 'software', 'frontend', 'backend',
    'fullstack', 'full stack', 'data', 'python', 'react', 'node',
    'java', 'php', 'designer', 'ux', 'ui', 'qa', 'tester', 'devops', 'machine learning'
  ];

  const allTechJobs = records.filter((job: any) => {
    const text = `${job.job_title || job.title || ''} ${job.job_summary || job.description || ''}`.toLowerCase();
    return techKeywords.some(keyword => text.includes(keyword));
  });

  const juniorKeywords = ['junior', 'associate', 'entry', 'intern', '1 year', '2 years'];
  const midKeywords = ['mid', 'mid-level', 'mid level', '3 years', '4 years', 'intermediate'];
  const seniorKeywords = ['senior', 'lead', 'principal', 'manager', 'director', 'architect', '5 years', '8 years', '10 years'];

  const juniorJobs = allTechJobs.filter(job => {
    const level = (job.job_level || job.level || '').toLowerCase();
    const title = (job.job_title || job.title || '').toLowerCase();
    return juniorKeywords.some(k => level.includes(k) || title.includes(k));
  });

  const midJobs = allTechJobs.filter(job => {
    const level = (job.job_level || job.level || '').toLowerCase();
    const title = (job.job_title || job.title || '').toLowerCase();
    return midKeywords.some(k => level.includes(k) || title.includes(k));
  });

  const seniorJobs = allTechJobs.filter(job => {
    const level = (job.job_level || job.level || '').toLowerCase();
    const title = (job.job_title || job.title || '').toLowerCase();
    return seniorKeywords.some(k => level.includes(k) || title.includes(k));
  });

  let selectedJobs = [
    ...juniorJobs.slice(0, 167),
    ...midJobs.slice(0, 167),
    ...seniorJobs.slice(0, 166),
  ];

  // Catch-All Fallback: Agar 500 se kam hain, to baqi bachi hui tech jobs add karein
  if (selectedJobs.length < 500) {
    const remainingJobs = allTechJobs.filter(job => !selectedJobs.includes(job));
    selectedJobs = [...selectedJobs, ...remainingJobs.slice(0, 500 - selectedJobs.length)];
  }

  console.log(`Selected ${selectedJobs.length} jobs total.`);

  const REAL_PROFILES = [
    { userId: "junior_react", skills: ["React", "TypeScript"], targetRoles: ["Junior Frontend Developer"], location: "Lahore", bio: "Junior Frontend dev." },
    { userId: "junior_python", skills: ["Python", "Django"], targetRoles: ["Junior Backend Engineer"], location: "Karachi", bio: "Junior Backend dev." },
    { userId: "mid_fullstack", skills: ["Node.js", "React", "MongoDB"], targetRoles: ["Mid-Level Full Stack Developer"], location: "Remote", bio: "Mid-level Full Stack dev." },
    { userId: "mid_data", skills: ["Python", "SQL", "Pandas"], targetRoles: ["Data Analyst"], location: "Islamabad", bio: "Mid-level Data Analyst." },
    { userId: "senior_devops", skills: ["AWS", "Kubernetes", "Terraform"], targetRoles: ["Senior DevOps Engineer"], location: "Lahore", bio: "Senior DevOps engineer." },
    { userId: "senior_java", skills: ["Java", "Spring Boot", "Microservices"], targetRoles: ["Senior Java Developer"], location: "Islamabad", bio: "Senior Java dev." },
    { userId: "senior_uiux", skills: ["Figma", "Product Design"], targetRoles: ["Senior UI/UX Designer"], location: "Remote", bio: "Senior UI/UX designer." },
    { userId: "senior_data", skills: ["Python", "Machine Learning", "Pandas"], targetRoles: ["Senior Data Scientist"], location: "Islamabad", bio: "Senior Data Scientist." }
  ];

  const labeledPairs = [];

  for (let i = 0; i < selectedJobs.length; i++) {
    const job = selectedJobs[i];
    const level = (job.job_level || job.level || '').toLowerCase();
    const title = (job.job_title || job.title || '').toLowerCase();
    
    // Assign profile based on detected level (fallback to Mid if unknown)
    let profile;
    if (seniorKeywords.some(k => level.includes(k) || title.includes(k))) {
      profile = REAL_PROFILES.slice(4, 8)[i % 4]; 
    } else if (juniorKeywords.some(k => level.includes(k) || title.includes(k))) {
      profile = REAL_PROFILES.slice(0, 2)[i % 2]; 
    } else {
      profile = REAL_PROFILES.slice(2, 4)[i % 2]; 
    }

    labeledPairs.push({
      userId: profile.userId,
      profileSummary: {
        skills: profile.skills,
        targetRoles: profile.targetRoles,
        location: profile.location,
        bio: profile.bio
      },
      opportunityId: `kaggle_${i + 1}`,
      opportunityTitle: job.job_title || job.title || "Unknown Title",
      opportunityDescriptionExcerpt: (job.job_summary || job.description || "No description").slice(0, 500),
      opportunityLocation: job.job_location || job.location || "Remote",
      opportunityRemoteRegions: [],
      humanRelevanceLabel: 0, // Manual annotation required
      rationale: "Pending manual annotation.",
      labeledBy: "student_annotator",
      labeledAt: new Date().toISOString(),
      split: i < 350 ? "train" : (i < 425 ? "dev" : "test")
    });
  }

  const absOut = resolve(process.cwd(), 'datasets/labeled_pairs.json');
  mkdirSync(resolve(absOut, '..'), { recursive: true });
  writeFileSync(absOut, JSON.stringify(labeledPairs, null, 2), 'utf8');

  console.log(`✅ Exported ${labeledPairs.length} jobs to eval/datasets/labeled_pairs.json`);
}

main().catch(console.error);