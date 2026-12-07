import "../../../../site/sd-kit/site.css";
import "./studio.css";
export const metadata = {
  title: "Control OS · Operator Studio",
  description: "Read-only control engineering evidence review and simulation studio",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="research-light">
      <body>{children}</body>
    </html>
  );
}
