import type { Metadata } from "next";
import "./globals.css";
import "./condoverse-ui.css";
import "./workspace-ui.css";
import "./universe-theme.css";
import "./dropdowns.css";
import "./favorites.css";
import "./profile.css";
import "@/components/site-navigation.css";
import "@/components/account/auth-actions.css";
import FavoriteToast from "@/components/account/FavoriteToast";
export const metadata: Metadata = {
  title: {
    default: "CondoVerse — A better place to live",
    template: "%s | CondoVerse",
  },
  description:
    "Explore extraordinary residences from a different perspective. Discover projects, step inside in 3D, and find your place in the world.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}<FavoriteToast /></body>
    </html>
  );
}
