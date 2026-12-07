import "./signal-desk-ui-kit.css";
import "@mehtama1234/signal-desk-ui/css/industrial.css";
import "@mehtama1234/signal-desk-ui/css/charts.css";
import "./studio.css";
export const metadata = {
  title: "Control OS · Evidence to decision support",
  description: "A read-only control engineering platform for evidence review, diagnosis, bounded simulation, and human evaluation.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="research-light">
      <body>{children}</body>
    </html>
  );
}
