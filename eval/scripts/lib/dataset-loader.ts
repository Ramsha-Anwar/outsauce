import { readFileSync } from 'node:fs';
import { resolve, isAbsolute } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import type { LabeledPair } from './types';

const SCHEMA_PATH = resolve(__dirname, '../../dataset-schema.json');

function resolveDatasetPath(path: string): string {
  if (isAbsolute(path)) return path;

  const evalRoot = resolve(__dirname, '../..');
  const repoRoot = resolve(evalRoot, '..');

  const candidates = [
    resolve(process.cwd(), path),
    resolve(evalRoot, path),
    resolve(repoRoot, path),
  ];

  for (const candidate of candidates) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // try next
    }
  }

  throw new Error(
    `Dataset not found. Tried:\n  ${candidates.join('\n  ')}\n` +
      `Pass a path relative to repo root (e.g. "eval/sample-dataset.json") ` +
      `or to the eval/ folder (e.g. "sample-dataset.json").`,
  );
}

export function loadDataset(path: string): LabeledPair[] {
  const abs = resolveDatasetPath(path);
  const raw = readFileSync(abs, 'utf8');
  const data = JSON.parse(raw) as unknown;

  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const schemaRaw = readFileSync(SCHEMA_PATH, 'utf8');
  const schema = JSON.parse(schemaRaw);

  const validate = ajv.compile(schema);
  const ok = validate(data);
  if (!ok) {
    const errors = (validate.errors ?? [])
      .map((e) => `${e.instancePath} ${e.message}`)
      .join('\n');
    throw new Error(`Dataset failed schema validation:\n${errors}`);
  }

  const pairs = Array.isArray(data) ? data : [data];
  return pairs as LabeledPair[];
}

export function filterBySplit(
  pairs: LabeledPair[],
  split: 'train' | 'dev' | 'test' | 'all',
): LabeledPair[] {
  if (split === 'all') return pairs;
  return pairs.filter((p) => p.split === split);
}

export function groupByUser(
  pairs: LabeledPair[],
): Map<string, LabeledPair[]> {
  const map = new Map<string, LabeledPair[]>();
  for (const pair of pairs) {
    const arr = map.get(pair.userId) ?? [];
    arr.push(pair);
    map.set(pair.userId, arr);
  }
  return map;
}