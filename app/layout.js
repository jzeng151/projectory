import "../styles.css";

export const metadata = {
  title: "Projectory",
  description: "A focused dashboard for GitHub-backed projects and roadmap progress.",
};

export const viewport = {
  colorScheme: "light dark",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
