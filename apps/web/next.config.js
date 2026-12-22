const fs = require('fs');
const path = require('path');

/** @type {import('next').NextConfig} */
const apiDistEntry = path.resolve(__dirname, '../api/dist/index.js');
const apiStubEntry = path.resolve(__dirname, './src/lib/apiStub.ts');

const configuredBackendUrl = (
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  ''
).replace(/\/$/, '');

const backendUrl =
  configuredBackendUrl || (process.env.VERCEL ? '' : 'http://127.0.0.1:8001');

const backendExternalPackages = [
  '@prisma/client',
  'prisma',
  'express',
  'bcryptjs',
  'jsonwebtoken',
  'multer',
  'nodemailer',
  'handlebars',
  'helmet',
  'compression',
  'cors',
  'express-rate-limit',
  'dotenv',
  '@supabase/supabase-js',
];

const nextConfig = {
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
  outputFileTracingRoot: path.join(__dirname, '../../'),
  outputFileTracingIncludes: {
    '/api/[[...path]]': [
      '../api/dist/**/*',
      '../api/prisma/**/*',
      '../../node_modules/.prisma/client/**/*',
      '../../node_modules/@prisma/client/**/*',
    ],
  },
  serverExternalPackages: backendExternalPackages,
  webpack: (config, { isServer }) => {
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      'flicks-api-dist': fs.existsSync(apiDistEntry)
        ? apiDistEntry
        : apiStubEntry,
    };
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push(
        Object.fromEntries(
          backendExternalPackages.map((pkg) => [pkg, `commonjs ${pkg}`]),
        ),
      );
    }
    return config;
  },
  allowedDevOrigins: [
    'localhost',
    '127.0.0.1',
    '**.run.app',
    '**.google.com',
    '**.googleusercontent.com',
  ],
  poweredByHeader: false,
  compress: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: '*.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'www.google.com',
      },
    ],
  },
  async rewrites() {
    if (!backendUrl) {
      return [];
    }
    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: `${backendUrl}/api/:path*`,
        },
        {
          source: '/uploads/:path*',
          destination: `${backendUrl}/uploads/:path*`,
        },
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/film/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/img/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              process.env.NODE_ENV === 'production'
                ? "script-src 'self' 'unsafe-inline' https://accounts.google.com https://www.youtube.com"
                : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://www.youtube.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.googleusercontent.com https://api.dicebear.com https://picsum.photos https://*.supabase.co https://www.google.com",
              "frame-src 'self' https://www.youtube.com https://accounts.google.com",
              "connect-src 'self' https://oauth2.googleapis.com https://*.supabase.co",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
