import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

async function main() {
  const inputFile = resolve(process.cwd(), 'datasets/labeled_pairs.json');
  const rawData = JSON.parse(readFileSync(inputFile, 'utf8'));

  let fixedCount = 0;
  let unchangedCount = 0;

   const fixedData = rawData.map((row: any) => {
    const rawTitle = row.opportunityTitle || "";
    const rawDesc = row.opportunityDescriptionExcerpt || "";
    
    const title = String(rawTitle).toLowerCase();
    const desc = String(rawDesc).toLowerCase();
    
    const skills = (row.profileSummary?.skills || []).map((s: string) => String(s).toLowerCase());
    const role = String(row.profileSummary?.targetRoles?.[0] || "").toLowerCase();
    let newLabel = row.humanRelevanceLabel;
    let newRationale = row.rationale;

    // 1. Check for Senior/Level mismatch
    const isSeniorJob = desc.includes('mid senior') || desc.includes('senior') || title.includes('senior') || title.includes('lead') || title.includes('principal');
    const isJuniorProfile = role.includes('junior') || role.includes('entry') || role.includes('intern');
    
    if (isSeniorJob && isJuniorProfile) {
      newLabel = 1;
      newRationale = "Auto-fixed: Job is Senior level, profile is Junior. Weak match.";
    }

    // 2. Check for Junior mismatch
    const isJuniorJob = desc.includes('associate') || desc.includes('entry') || desc.includes('junior') || title.includes('junior') || title.includes('intern');
    const isSeniorProfile = role.includes('senior') || role.includes('lead');
    
    if (isJuniorJob && isSeniorProfile) {
      newLabel = 1;
      newRationale = "Auto-fixed: Job is Junior level, profile is Senior. Weak match.";
    }

    // 3. Tech Stack Mismatch (Definite 0)
    const isReactProfile = skills.includes('react');
    const isPythonProfile = skills.includes('python');
    const isDataProfile = role.includes('data');
    
    const isJavaJob = title.includes('java') || desc.includes('java');
    const isDotNetJob = title.includes('.net') || title.includes('c#') || desc.includes('.net');
    const isEmbeddedJob = title.includes('embedded') || desc.includes('embedded');
    const isPHPJob = title.includes('php') || title.includes('laravel');

    if (isReactProfile && (isJavaJob || isDotNetJob || isEmbeddedJob || isPHPJob)) {
      newLabel = 0;
      newRationale = "Auto-fixed: Tech stack mismatch (React profile vs non-React job).";
    }
    if (isPythonProfile && (isDotNetJob || isEmbeddedJob || isJavaJob)) {
      newLabel = 0;
      newRationale = "Auto-fixed: Tech stack mismatch (Python profile vs non-Python job).";
    }
    if (isDataProfile && (isJavaJob || isDotNetJob || isEmbeddedJob || title.includes('frontend') || title.includes('web'))) {
      newLabel = 0;
      newRationale = "Auto-fixed: Domain mismatch (Data profile vs Software/Web role).";
    }

    // 4. Stack Mentioned (Definite 3)
    if (isReactProfile && (title.includes('react') || desc.includes('react'))) {
      newLabel = 3;
      newRationale = "Auto-fixed: Perfect match on React stack.";
    }
    if (isPythonProfile && (title.includes('python') || desc.includes('python') || title.includes('backend'))) {
      newLabel = 3;
      newRationale = "Auto-fixed: Perfect match on Python/Backend stack.";
    }
    if (skills.includes('node.js') && (title.includes('fullstack') || title.includes('full stack') || title.includes('mern'))) {
      newLabel = 3;
      newRationale = "Auto-fixed: Perfect match on Full Stack stack.";
    }

    // 5. The "Missing Stack" Rule (Yahan hum fix kar rahe hain)
    // Agar stack mismatch (0) nahi hai, lekin title/description mein stack mention nahi hai
    if (newLabel !== 0 && newLabel !== 3) {
      const hasReact = title.includes('react') || desc.includes('react');
      const hasPython = title.includes('python') || desc.includes('python');
      const hasNode = title.includes('node') || desc.includes('node');
      const hasData = title.includes('data') || desc.includes('data');
      
      const stackIsMentioned = 
        (isReactProfile && hasReact) || 
        (isPythonProfile && hasPython) || 
        (isDataProfile && hasData) || 
        (skills.includes('node.js') && hasNode);

      if (!stackIsMentioned) {
        // Agar title level match kar raha hai (e.g. Junior profile ke liye Junior title)
        const titleLevelMatches = 
          (isJuniorProfile && (title.includes('junior') || title.includes('intern') || title.includes('entry') || title.includes('associate'))) ||
          (isSeniorProfile && (title.includes('senior') || title.includes('lead')));

        if (titleLevelMatches) {
          newLabel = 2; // Title match hai, stack missing hai -> Good Match
          newRationale = "Auto-fixed: Title and level match, but tech stack is not mentioned. Good match.";
        } else {
          newLabel = 1; // Title generic hai, stack missing hai -> Weak Match
          newRationale = "Auto-fixed: Generic software role with no clear stack or level. Weak match.";
        }
      }
    }

    // 6. Boilerplate Text Fix
    if (desc === "associate" || desc === "mid senior" || desc === "onsite" || desc === "hybrid" || desc === "remote") {
      if (newLabel !== 0) {
        newLabel = 1;
        newRationale = "Auto-fixed: Description is boilerplate. Judged by title only. Weak match.";
      }
    }

    if (newLabel !== row.humanRelevanceLabel || newRationale !== row.rationale) {
      fixedCount++;
    } else {
      unchangedCount++;
    }

    return {
      ...row,
      humanRelevanceLabel: newLabel,
      rationale: newRationale
    };
  });

  writeFileSync(inputFile, JSON.stringify(fixedData, null, 2), 'utf8');
  
  console.log(`✅ Auto-Correct Complete!`);
  console.log(`- Fixed: ${fixedCount} jobs`);
  console.log(`- Unchanged: ${unchangedCount} jobs`);
}

main().catch(console.error);