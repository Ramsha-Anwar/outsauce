import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProfileSettings } from './profile-settings-types';

function Value({ children }: { children: string | null | undefined }) {
  return <p className="whitespace-pre-wrap text-sm text-foreground">{children?.trim() || 'Not provided'}</p>;
}

function Detail({ label, children }: { label: string; children: string | null | undefined }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <Value>{children}</Value>
    </div>
  );
}

export function ProfileView({ profile, onEdit }: { profile: ProfileSettings; onEdit: () => void }) {
  const isEmployer = profile.user_type === 'employer';
  const skills = profile.skills ?? [];
  const targetRoles = profile.target_roles ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Profile</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">Your profile information and visibility.</p>
        </div>
        <Button onClick={onEdit}>Edit Profile</Button>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Detail label="Full Name">{profile.full_name}</Detail>
          <Detail label="Email">{profile.email}</Detail>
          <Detail label="Role">{isEmployer ? 'Employer' : 'Job Seeker'}</Detail>
          {!isEmployer && <Detail label="Headline">{profile.headline}</Detail>}
          <Detail label={isEmployer ? 'Company Location' : 'Location'}>{profile.location}</Detail>
          {!isEmployer && <Detail label="Visibility">{profile.is_discoverable ? 'Discoverable' : 'Private'}</Detail>}
        </div>

        {isEmployer ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <Detail label="Company Name">{profile.company_name}</Detail>
            <Detail label="Company Website">{profile.company_website}</Detail>
            <Detail label="Industry">{profile.industry}</Detail>
            <Detail label="Company Size">{profile.company_size}</Detail>
            <Detail label="Company Description">{profile.company_description}</Detail>
          </div>
        ) : (
          <>
            <Detail label="Bio">{profile.bio}</Detail>
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Skills</p>
              {skills.length ? (
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill, index) => <Badge key={`${skill}-${index}`} variant="secondary">{skill}</Badge>)}
                </div>
              ) : <Value>Not provided</Value>}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Target Roles</p>
              {targetRoles.length ? (
                <div className="flex flex-wrap gap-2">
                  {targetRoles.map((role, index) => <Badge key={`${role}-${index}`} variant="secondary">{role}</Badge>)}
                </div>
              ) : <Value>Not provided</Value>}
            </div>
            <Detail label="Resume">{profile.resume_text}</Detail>
            <div className="grid gap-5 sm:grid-cols-2">
              <Detail label="LinkedIn">{profile.linkedin_url}</Detail>
              <Detail label="Portfolio">{profile.website_url}</Detail>
            </div>
          </>
        )}

        {!isEmployer && <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Interests</p>
          {(profile.interests ?? []).length ? (
            <div className="flex flex-wrap gap-2">
              {profile.interests?.map((interest, index) => <Badge key={`${interest}-${index}`} variant="outline">{interest}</Badge>)}
            </div>
          ) : <Value>Not provided</Value>}
        </div>}
      </CardContent>
    </Card>
  );
}
