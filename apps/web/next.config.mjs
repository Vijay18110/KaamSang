// Serve the API on the web origin for local development and cloud previews.
export default {
  async rewrites() {
    if (process.env.NEXT_PUBLIC_API_URL !== '/api/v1') return [];
    return [{ source: '/api/v1/:path*', destination: 'http://127.0.0.1:4000/api/v1/:path*' }];
  },
};
