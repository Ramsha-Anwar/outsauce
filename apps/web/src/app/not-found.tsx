import Link from 'next/link';
import { OutsauceLogo } from '@/components/OutsauceLogo';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center text-foreground">
      <OutsauceLogo className="mb-10 h-12 w-auto" />
      <p className="text-8xl font-extrabold tracking-tight text-brand-red sm:text-9xl">404</p>
      <h1 className="mt-4 text-2xl font-semibold">Page not found</h1>
      <Button
        render={<Link href="/dashboard" />}
        className="mt-8 rounded-full bg-brand-red px-6 text-white hover:bg-brand-red/90"
      >
        Back to Dashboard
      </Button>
    </main>
  );
}
