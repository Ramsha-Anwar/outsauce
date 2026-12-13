import { Injectable } from '@nestjs/common';
import type {
  NormalizedOpportunity,
  UserRankingProfile,
  RankedOpportunity,
  RankingReason,
} from '@outsauce/shared';

@Injectable()
export class RuleBasedRankerService {
  /**
   * Deterministic scoring logic based on profile matching.
   * Max score is 100. Never returns null / undefined / negative.
   */
  score(
    profile: UserRankingProfile,
    opportunity: NormalizedOpportunity,
  ): RankedOpportunity {
    let total = 0;
    const reasons: RankingReason[] = [];
    const jobText = `${opportunity.title} ${opportunity.descriptionExcerpt ?? ''}`.toLowerCase();
    const skills = (profile.skills ?? [])
      .flatMap((skill) => skill.split(','))
      .map((skill) => skill.trim().toLowerCase())
      .filter(Boolean);
    const targetRoles = (profile.targetRoles ?? [])
      .flatMap((role) => role.split(','))
      .map((role) => role.trim().toLowerCase())
      .filter(Boolean);
    const matchedSkills = skills.filter((skill) => jobText.includes(skill));
    const matchedRoles = targetRoles.filter((role) => jobText.includes(role));

    if (matchedSkills.length === 0 && matchedRoles.length === 0) {
      return {
        opportunityId: opportunity.externalId,
        score: 0,
        reasons: [],
        method: 'rule_based',
        modelVersion: 'baseline-v1',
        scoredAt: new Date().toISOString(),
      };
    }

    // 1. Skills Match (Max 40 points)
    if (matchedSkills.length > 0) {
      const skillScore = Math.min(matchedSkills.length * 10, 40);
      total += skillScore;
      reasons.push({
        field: 'skills',
        detail: `Matched ${matchedSkills.length} skills (${matchedSkills.join(
          ', ',
        )})`,
        weight: skillScore,
      });
    }

    // 2. Location Match (Max 20 points)
    if (profile.location) {
      const isRemote = opportunity.workMode === 'remote';
      const locationLower = profile.location.toLowerCase();
      const isSameLocation =
        !!opportunity.location &&
        opportunity.location.toLowerCase().includes(locationLower);
      const isInRemoteRegions = (opportunity.remoteRegions ?? []).some((r) =>
        r.toLowerCase().includes(locationLower),
      );

      if (isRemote && (isInRemoteRegions || !opportunity.remoteRegions?.length)) {
        total += 20;
        reasons.push({
          field: 'location',
          detail: 'Remote job (location independent)',
          weight: 20,
        });
      } else if (isSameLocation) {
        total += 20;
        reasons.push({
          field: 'location',
          detail: `Matched location: ${opportunity.location}`,
          weight: 20,
        });
      }
    }

    // 3. Title/Role Match (Max 20 points)
    if (matchedRoles.length > 0) {
      total += 20;
      reasons.push({
        field: 'title',
        detail: `Matched target roles: ${matchedRoles.join(', ')}`,
        weight: 20,
      });
    }

    // 4. Freshness (Max 10 points)
    if (opportunity.publishedAt) {
      const daysOld =
        (Date.now() - new Date(opportunity.publishedAt).getTime()) /
        (1000 * 3600 * 24);
      if (daysOld >= 0 && daysOld <= 7) {
        total += 10;
        reasons.push({
          field: 'freshness',
          detail: 'Recently posted (less than 7 days)',
          weight: 10,
        });
      }
    }

    // 5. Salary Info (Max 10 points)
    if (opportunity.salaryMin != null || opportunity.salaryMax != null) {
      total += 10;
      reasons.push({
        field: 'salary',
        detail: 'Salary information is available',
        weight: 10,
      });
    }

    const finalScore = Math.max(0, Math.min(total, 100));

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
