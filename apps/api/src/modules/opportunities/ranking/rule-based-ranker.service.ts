import { Injectable } from '@nestjs/common';
import { NormalizedOpportunity, UserRankingProfile, RankedOpportunity, RankingReason } from '@outsauce/shared';

@Injectable()
@Injectable()
export class RuleBasedRankerService {
  /**
   * Deterministic scoring logic based on profile matching.
   * Max score is 100.
   */
  score(
    profile: UserRankingProfile,
    opportunity: NormalizedOpportunity,
  ): RankedOpportunity {
    let score = 0;
    const reasons: RankingReason[] = [];

    // 1. Skills Match (Max 40 points)
    if (profile.skills && profile.skills.length > 0) {
      const jobText = `${opportunity.title} ${opportunity.descriptionExcerpt || ''}`.toLowerCase();
      const matchedSkills = profile.skills.filter((skill) =>
        jobText.includes(skill.toLowerCase()),
      );

      if (matchedSkills.length > 0) {
        const skillScore = Math.min(matchedSkills.length * 10, 40);
        score += skillScore;
        reasons.push({
          field: 'skills',
          detail: `Matched ${matchedSkills.length} skills (${matchedSkills.join(', ')})`,
          weight: skillScore,
        });
      }
    }

    // 2. Location Match (Max 20 points)
    if (profile.location && opportunity.location) {
      const isRemote = opportunity.workMode === 'remote';
      const isSameLocation = opportunity.location.toLowerCase().includes(profile.location.toLowerCase());

      if (isRemote) {
        score += 20;
        reasons.push({ field: 'location', detail: 'Remote job (location independent)', weight: 20 });
      } else if (isSameLocation) {
        score += 20;
        reasons.push({ field: 'location', detail: `Matched location: ${opportunity.location}`, weight: 20 });
      }
    }

    // 3. Title/Role Match (Max 20 points)
    if (profile.targetRoles && profile.targetRoles.length > 0) {
      const matchedRole = profile.targetRoles.find((role) =>
        opportunity.title.toLowerCase().includes(role.toLowerCase()),
      );
      if (matchedRole) {
        score += 20;
        reasons.push({ field: 'title', detail: `Matched target role: ${matchedRole}`, weight: 20 });
      }
    }

    // 4. Freshness (Max 10 points) - Job is less than 7 days old
    if (opportunity.publishedAt) {
      const daysOld = (new Date().getTime() - new Date(opportunity.publishedAt).getTime()) / (1000 * 3600 * 24);
      if (daysOld <= 7) {
        score += 10;
        reasons.push({ field: 'freshness', detail: 'Recently posted (less than 7 days)', weight: 10 });
      }
    }

    // 5. Salary Info (Max 10 points) - Just for having salary info
    if (opportunity.salaryMin || opportunity.salaryMax) {
      score += 10;
      reasons.push({ field: 'salary', detail: 'Salary information is available', weight: 10 });
    }

    // Ensure score doesn't exceed 100
    const finalScore = Math.min(score, 100);

    return {
      opportunityId: opportunity.externalId,
      score: finalScore,
      reasons,
      method: 'rule_based',
      modelVersion: 'baseline-v1',
      scoredAt: new Date().toISOString(),
    };
  }
}