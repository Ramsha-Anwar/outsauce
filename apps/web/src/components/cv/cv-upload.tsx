'use client';

import { useRef, useState } from 'react';
import { FileText, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { createClient } from '@/lib/supabase/client';
import { CvParseButton } from './cv-parse-button';
import type { ParsedCvData } from './cv-types';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export function CvUpload({ onParsed }: { onParsed: (data: ParsedCvData) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [filename, setFilename] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function upload(file?: File) {
    setError('');
    setUploadId(null);
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please choose a PDF file.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('This file is larger than 5 MB.');
      return;
    }
    setFilename(file.name);
    setFileSize(file.size);
    setProgress(0);
    setUploading(true);
    try {
      const { data: { session } } = await createClient().auth.getSession();
      if (!session?.access_token) throw new Error('Please sign in again to upload your CV.');
      const body = new FormData();
      body.append('file', file);
      const result = await new Promise<{ uploadId: string }>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open('POST', `${API_BASE}/api/cv/upload`);
        request.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
        };
        request.onerror = () => reject(new Error('Network error. Check your connection and try again.'));
        request.onload = () => {
          let response: { uploadId?: string; message?: string } = {};
          try { response = JSON.parse(request.responseText); } catch { /* Use a readable fallback below. */ }
          if (request.status < 200 || request.status >= 300 || !response.uploadId) {
            reject(new Error(response.message || 'Upload failed. Please try again.'));
          } else resolve(response as { uploadId: string });
        };
        request.send(body);
      });
      setUploadId(result.uploadId);
      setProgress(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function onDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    void upload(event.dataTransfer.files[0]);
  }

  return (
    <div className="space-y-4">
      <input ref={inputRef} type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="Upload your CV PDF" onChange={(event) => void upload(event.target.files?.[0])} />
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload your CV PDF"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inputRef.current?.click(); } }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-black/10 bg-black/[0.02] px-5 py-8 text-center outline-none transition hover:border-brand-red/50 focus-visible:ring-2 focus-visible:ring-brand-red dark:border-white/10 dark:bg-white/[0.02]"
      >
        <UploadCloud className="mb-3 h-8 w-8 text-brand-red" />
        <span className="font-semibold">Drop your CV here or browse</span>
        <span className="mt-1 text-sm text-text-muted">PDF only, up to 5 MB</span>
      </div>
      {filename && <div className="flex items-center gap-2 text-sm"><FileText className="h-4 w-4 text-text-muted" /><span className="truncate">{filename}</span><span className="shrink-0 text-text-muted">({(fileSize / (1024 * 1024)).toFixed(2)} MB)</span></div>}
      {uploading && <div className="space-y-1" aria-live="polite"><Progress value={progress} aria-label="CV upload progress"/><p className="text-right text-xs text-text-muted">{progress}%</p></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {uploadId && <p className="text-sm text-emerald-600">Upload complete. Your CV is ready to parse.</p>}
      <CvParseButton uploadId={uploadId} onParsed={onParsed} />
      {filename && !uploading && <Button type="button" variant="ghost" size="sm" onClick={() => { setFilename(''); setFileSize(0); setUploadId(null); setProgress(0); }}>Choose another file</Button>}
    </div>
  );
}
