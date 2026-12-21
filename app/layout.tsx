import "@fontsource-variable/dm-sans";
import "./globals.css";

export const metadata = {
  title: "Petal — App design inspiration",
  description: "Explore curated screenshots and app icons for iPhone and Mac.",
  icons: { icon: "/petal.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(() => {
          let mode = "Light";
          try {
            const stored = localStorage.getItem("petal.theme");
            if (stored === "Dark") mode = "Dark";
            if (stored === "System") localStorage.setItem("petal.theme", mode);
          } catch {}
          document.documentElement.dataset.mode = mode;
        })();`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
