/** @type {import('next').NextConfig} */
// Standalone output is for the Docker image; Vercel builds its own output.
export default process.env.VERCEL ? {} : { output: 'standalone' };
