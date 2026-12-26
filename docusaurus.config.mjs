import { readFileSync } from 'node:fs';
import { themes } from 'prism-react-renderer';

const releases = JSON.parse(readFileSync(new URL('./versions.json', import.meta.url), 'utf8'));

const lightCodeTheme = {
  plain: {
    color: '#232832',
    backgroundColor: 'var(--ifm-background-surface-color)',
  },
  styles: [
    { types: ['comment', 'prolog', 'doctype', 'cdata'], style: { color: '#566175', fontStyle: 'italic' } },
    { types: ['keyword', 'atrule'], style: { color: '#6d28a2' } },
    { types: ['function', 'function-variable', 'builtin'], style: { color: '#165bad' } },
    { types: ['class-name', 'namespace', 'module', 'variable'], style: { color: '#086e67' } },
    { types: ['string', 'char', 'attr-value', 'regex', 'inserted'], style: { color: '#286332' } },
    { types: ['number', 'boolean', 'constant', 'symbol'], style: { color: '#a34b0b' } },
    { types: ['directive-hash', 'macro-name', 'property', 'tag', 'deleted'], style: { color: '#9e2855' } },
    { types: ['operator', 'punctuation'], style: { color: '#505968' } },
  ],
};

export default {
  title: 'libcpr',
  tagline: 'An HTTP client for C++',
  url: 'https://docs.libcpr.dev',
  baseUrl: '/',
  trailingSlash: true,
  favicon: 'img/cpr-favicon.png',
  organizationName: 'libcpr',
  projectName: 'docs',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  markdown: {
    format: 'detect',
    hooks: { onBrokenMarkdownLinks: 'throw' },
  },
  plugins: [
    [
      '@docusaurus/plugin-content-docs',
      {
        versions: {
          current: { label: 'Next', path: 'next', banner: 'unreleased', badge: false },
          ...Object.fromEntries(
            releases.map((release) => [release, { path: release, banner: 'none', badge: false }]),
          ),
        },
      },
    ],
    '@docusaurus/plugin-content-pages',
    '@docusaurus/plugin-sitemap',
  ],
  themes: [['@docusaurus/theme-classic', { customCss: './src/css/custom.css' }]],
  themeConfig: {
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      logo: {
        alt: 'libcpr',
        src: 'img/cpr.png',
        width: 54,
        height: 32,
      },
      items: [
        { type: 'doc', docId: 'index', label: 'Documentation', position: 'left' },
        { type: 'docsVersionDropdown', position: 'right' },
        { href: 'https://github.com/libcpr/cpr', label: 'GitHub', position: 'right' },
      ],
    },
    prism: {
      theme: lightCodeTheme,
      darkTheme: {
        ...themes.vsDark,
        plain: { ...themes.vsDark.plain, backgroundColor: 'var(--ifm-background-surface-color)' },
      },
      additionalLanguages: ['cpp', 'cmake', 'bash'],
    },
  },
};
