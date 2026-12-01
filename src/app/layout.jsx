import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";
import "./public.css";
import "./theme.css";
import "./responsive.css";

export const metadata = {
  title: "ResumeLens | ATS Resume Scanner powered by Qwen2.5-VL",
  description:
    "Scan PDF and image resumes, analyze ATS readiness, and match against 24 career categories using local Qwen2.5-VL.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
