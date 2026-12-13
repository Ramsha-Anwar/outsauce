"use client";

import { useState, type FormEvent } from "react";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EmployerJob, EmployerJobInput } from "./job-types";

type FormValues = EmployerJobInput;
type ContactMethod = "email" | "apply_url";
type FieldErrors = Partial<Record<keyof FormValues, string>>;
type DescriptionMode = "manual" | "upload";

function initialValues(job?: EmployerJob): FormValues {
  return {
    title: job?.title ?? "",
    company_name: job?.company_name ?? "",
    description: job?.description ?? "",
    location: job?.location ?? "",
    work_mode: job?.work_mode ?? "unknown",
    employment_type: job?.employment_type ?? "unknown",
    seniority: job?.seniority ?? "",
    categories: job?.categories ?? [],
    contact_email: job?.contact_email ?? "",
    apply_url: job?.apply_url ?? "",
  };
}

function validate(
  values: FormValues,
  contactMethod: ContactMethod,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.title.trim()) errors.title = "Enter a job title.";
  else if (values.title.trim().length > 255)
    errors.title = "Title must be 255 characters or fewer.";
  if (!values.company_name.trim())
    errors.company_name = "Enter a company name.";
  else if (values.company_name.trim().length > 255)
    errors.company_name = "Company name must be 255 characters or fewer.";
  if (!values.description.trim())
    errors.description = "Enter a job description.";
  else if (values.description.length > 20000)
    errors.description = "Description must be 20,000 characters or fewer.";

  if (contactMethod === "email") {
    const email = values.contact_email?.trim() ?? "";
    if (!email) errors.contact_email = "Enter a contact email.";
    else if (
      email.length > 320 ||
      !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)
    ) {
      errors.contact_email = "Enter a valid email address.";
    }
  } else {
    const url = values.apply_url?.trim() ?? "";
    if (!url) errors.apply_url = "Enter an application URL.";
    else {
      try {
        const parsed = new URL(url);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      } catch {
        errors.apply_url =
          "Enter a valid URL beginning with http:// or https://.";
      }
    }
  }
  return errors;
}

export function JobPostForm({
  job,
  onSaved,
}: {
  job?: EmployerJob;
  onSaved?: (job: EmployerJob) => void;
}) {
  const router = useRouter();
  const editing = Boolean(job);
  const [values, setValues] = useState<FormValues>(() => initialValues(job));
  const [contactMethod, setContactMethod] = useState<ContactMethod>(
    job?.contact_email ? "email" : "apply_url",
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [descriptionMode, setDescriptionMode] = useState<DescriptionMode>("manual");
  const [parsingDocument, setParsingDocument] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  async function readDescriptionDocument(file?: File) {
    if (!file) return;
    setDocumentError("");
    setParsingDocument(true);
    try {
      let extracted = "";
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const body = new FormData();
        body.append("file", file);
        const result = await apiClient<{ text?: string }>("/api/employers/jobs/parse-description", { method: "POST", body });
        extracted = result.text?.trim() ?? "";
      } else {
        throw new Error("Choose a PDF file or paste the description manually.");
      }
      if (!extracted) throw new Error("No readable text was found in that document.");
      update("description", extracted.slice(0, 20000));
      setDescriptionMode("manual");
    } catch (cause) {
      setDocumentError(cause instanceof Error ? cause.message : "Could not read this document.");
    } finally {
      setParsingDocument(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values, contactMethod);
    setErrors(nextErrors);
    setServerError("");
    if (Object.keys(nextErrors).length > 0) return;

    const payload: FormValues = {
      ...values,
      title: values.title.trim(),
      company_name: values.company_name.trim(),
      description: values.description.trim(),
      location: values.location?.trim() || null,
      seniority: values.seniority?.trim() || null,
      contact_email:
        contactMethod === "email" ? values.contact_email?.trim() || null : null,
      apply_url:
        contactMethod === "apply_url" ? values.apply_url?.trim() || null : null,
      categories: values.categories,
    };

    setSubmitting(true);
    try {
      const savedJob = await apiClient<EmployerJob>(
        editing
          ? `/api/employers/jobs/${encodeURIComponent(job!.id)}`
          : "/api/employers/jobs",
        { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      toast.success(
        editing ? "Job updated successfully." : "Job posted successfully!",
      );
      if (onSaved) onSaved(savedJob);
      else {
        router.push("/employer/my-jobs");
        router.refresh();
      }
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not save this job.";
      const friendly = /maximum 5 new job posts/i.test(message)
        ? "Daily posting limit reached. You can post up to 5 jobs per day."
        : message;
      setServerError(friendly);
      toast.error(friendly);
    } finally {
      setSubmitting(false);
    }
  }

  function fieldError(field: keyof FormValues) {
    const id = `${field}-error`;
    return errors[field] ? (
      <p id={id} className="text-sm text-destructive">
        {errors[field]}
      </p>
    ) : null;
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="space-y-6"
    >
      {serverError && (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">Job title</Label>
          <Input
            id="title"
            maxLength={255}
            value={values.title}
            onChange={(event) => update("title", event.target.value)}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "title-error" : undefined}
          />
          {fieldError("title")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="company_name">Company name</Label>
          <Input
            id="company_name"
            maxLength={255}
            value={values.company_name}
            onChange={(event) => update("company_name", event.target.value)}
            aria-invalid={Boolean(errors.company_name)}
            aria-describedby={
              errors.company_name ? "company_name-error" : undefined
            }
          />
          {fieldError("company_name")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            maxLength={255}
            value={values.location ?? ""}
            onChange={(event) => update("location", event.target.value)}
            placeholder="City, country or Remote"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="work_mode">Work mode</Label>
          <Select
            value={values.work_mode}
            onValueChange={(value) =>
              value && update("work_mode", value as FormValues["work_mode"])
            }
          >
            <SelectTrigger
              id="work_mode"
              className="w-full"
              aria-label="Work mode"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unknown">Not specified</SelectItem>
              <SelectItem value="remote">Remote</SelectItem>
              <SelectItem value="hybrid">Hybrid</SelectItem>
              <SelectItem value="onsite">On-site</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="employment_type">Employment type</Label>
          <Select
            value={values.employment_type}
            onValueChange={(value) =>
              value &&
              update("employment_type", value as FormValues["employment_type"])
            }
          >
            <SelectTrigger
              id="employment_type"
              className="w-full"
              aria-label="Employment type"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unknown">Not specified</SelectItem>
              <SelectItem value="full_time">Full-time</SelectItem>
              <SelectItem value="part_time">Part-time</SelectItem>
              <SelectItem value="contract">Contract</SelectItem>
              <SelectItem value="internship">Internship</SelectItem>
              <SelectItem value="temporary">Temporary</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label htmlFor="description">Job description</Label>
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {values.description.length.toLocaleString()} / 20,000
            </span>
          </div>
          {!editing && <div className="flex gap-2" role="group" aria-label="Job description input method">
            <Button type="button" size="sm" variant={descriptionMode === "manual" ? "default" : "outline"} onClick={() => setDescriptionMode("manual")}>Manual Entry</Button>
            <Button type="button" size="sm" variant={descriptionMode === "upload" ? "default" : "outline"} onClick={() => setDescriptionMode("upload")}>Upload Document</Button>
          </div>}
          {descriptionMode === "upload" && !editing ? <div className="space-y-2 rounded-lg border border-dashed p-4">
            <Label htmlFor="jd-document">Job description document (PDF)</Label>
            <Input ref={fileInput} id="jd-document" type="file" accept=".pdf,application/pdf" disabled={parsingDocument} onChange={(event) => void readDescriptionDocument(event.target.files?.[0])} />
            <p className="text-xs text-muted-foreground">PDF text is extracted and placed in the description field for review. DOCX upload is not supported yet.</p>
            {parsingDocument && <p className="text-sm text-muted-foreground">Reading document…</p>}
            {documentError && <p className="text-sm text-destructive" role="alert">{documentError}</p>}
          </div> : <>
          <Textarea
            id="description"
            maxLength={20000}
            rows={8}
            value={values.description}
            onChange={(event) => update("description", event.target.value)}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? "description-error" : "description-count"}
          />
          <span id="description-count" className="sr-only">
            Maximum 20,000 characters.
          </span>
          {fieldError("description")}
          </>}
        </div>
      </div>

      <fieldset className="space-y-3 rounded-xl border p-4">
        <legend className="px-1 text-sm font-medium">
          How should candidates apply?
        </legend>
        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="contact-method"
              value="email"
              checked={contactMethod === "email"}
              onChange={() => setContactMethod("email")}
            />
            Contact by email
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="contact-method"
              value="apply_url"
              checked={contactMethod === "apply_url"}
              onChange={() => setContactMethod("apply_url")}
            />
            Application link
          </label>
        </div>
        {contactMethod === "email" ? (
          <div className="space-y-2">
            <Label htmlFor="contact_email">Contact email</Label>
            <Input
              id="contact_email"
              type="email"
              maxLength={320}
              value={values.contact_email ?? ""}
              onChange={(event) => update("contact_email", event.target.value)}
              aria-invalid={Boolean(errors.contact_email)}
              aria-describedby={
                errors.contact_email ? "contact_email-error" : undefined
              }
            />
            {fieldError("contact_email")}
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="apply_url">Application URL</Label>
            <Input
              id="apply_url"
              type="url"
              value={values.apply_url ?? ""}
              onChange={(event) => update("apply_url", event.target.value)}
              placeholder="https://example.com/apply"
              aria-invalid={Boolean(errors.apply_url)}
              aria-describedby={
                errors.apply_url ? "apply_url-error" : undefined
              }
            />
            {fieldError("apply_url")}
          </div>
        )}
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && (
            <LoaderCircle
              className="mr-2 size-4 animate-spin"
              aria-hidden="true"
            />
          )}
          {submitting ? "Saving…" : editing ? "Save changes" : "Post job"}
        </Button>
      </div>
    </form>
  );
}
