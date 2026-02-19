import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VA Agent Builder',
  description: 'Turn client requirements into production-ready Retell.ai agents',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-white min-h-screen">
        {children}
      </body>
    </html>
  );
}
