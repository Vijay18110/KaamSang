import './styles.css';

export const metadata = {
  title: 'KaamSang | Kaam Bhi, Kaamgar Bhi',
  description: 'Find skilled workers, local kaam, and trusted opportunities near you.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
