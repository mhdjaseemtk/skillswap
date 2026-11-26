import './globals.css';
import { SessionProvider } from '@/lib/session';

export const metadata = {
  title: 'SkillSwap',
  description: 'Share what you know, learn what you want, and credit the people who taught you.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><SessionProvider>{children}</SessionProvider></body>
    </html>
  );
}
