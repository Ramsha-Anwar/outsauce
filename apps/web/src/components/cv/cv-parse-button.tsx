'use client';

import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';
import type { ParsedCvData } from './cv-types';

export function CvParseButton({ uploadId, onParsed }: { uploadId: string | null; onParsed: (data: ParsedCvData) => void }) {
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');

  async function parse() {
    if (!uploadId || parsing) return;
    setParsing(true);
    setError('');
    try {
      const response = await apiClient<{ parsedData: ParsedCvData }>('/api/cv/parse', {
        method: 'POST',
        body: JSON.stringify({ uploadId, autoFillProfile: false }),
      });
      if (!response?.parsedData) throw new Error('No CV details were returned. Please retry.');
      toast.success('CV parsed. Review your profile details.');
      onParsed(response.parsedData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CV parsing failed. Please retry.');
    } finally {
      setParsing(false);
    }
  }

  return <div className="space-y-2">
    <Button type="button" disabled={!uploadId || parsing} onClick={() => void parse()} className="w-full">
      {parsing && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
      {parsing ? 'Extracting data...' : 'Parse CV with AI'}
    </Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
