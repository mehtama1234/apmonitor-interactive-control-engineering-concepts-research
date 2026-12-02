import "./studio.css";
export const metadata = {
  title: "Control OS · Operator Studio",
  description: "Deterministic control engineering laboratory",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
