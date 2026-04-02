import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LeadsGoole",
  description:
    "Busque leads locais por nicho e região, refine a lista e exporte em CSV ou XLSX.",
  openGraph: {
    locale: "pt_BR",
    title: "LeadsGoole",
    description:
      "Busque leads locais por nicho e região, refine a lista e exporte em CSV ou XLSX.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${manrope.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <footer className="border-t border-[var(--line)] bg-[rgba(255,249,242,0.92)] px-4 py-6 text-[#6f4d38] sm:px-6 lg:px-10">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>Copyright Agile Dev. Soluções digitais com foco em performance e resultado.</p>
            <a
              className="font-semibold text-[var(--accent-strong)] transition hover:text-[#20150f]"
              href="https://www.agiledev.com.br"
              rel="noreferrer"
              target="_blank"
            >
              www.agiledev.com.br
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
