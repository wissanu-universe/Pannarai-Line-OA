import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pannarai Clinic LINE Bot",
  description: "Webhook service for Pannarai Clinic LINE Official Account",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
