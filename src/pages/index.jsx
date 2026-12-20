import React from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { useLatestVersion, useVersions } from '@docusaurus/plugin-content-docs/client';
import CodeBlock from '@theme/CodeBlock';
import GitHubIcon from '@theme/Icon/Socials/GitHub';
import Layout from '@theme/Layout';

const getExample = String.raw`#include <cpr/cpr.h>
#include <iostream>

int main() {
    const cpr::Response response = cpr::Get(
        cpr::Url{"https://example.com"});
    if (response.error) {
        std::cerr << response.error.message << '\n';
        return 1;
    }
    std::cout << response.text << '\n';
    return response.status_code == 200 ? 0 : 1;
}`;

const quicklinks = [
  {
    label: 'CPR repository',
    href: 'https://github.com/libcpr/cpr',
  },
  {
    label: 'Latest release notes',
    href: 'https://github.com/libcpr/cpr/releases/latest',
    iconPath: 'M3 3h7l11 11-7 7L3 10V3z M7.5 7.5h.01',
  },
  {
    label: 'Docs repository',
    href: 'https://github.com/libcpr/docs',
    iconPath: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14',
  },
  {
    label: 'CMake FetchContent example',
    href: 'https://github.com/libcpr/example-cmake-fetch-content',
    iconPath: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  },
  {
    label: 'CMake Conan example',
    href: 'https://github.com/libcpr/example-cmake-conan',
    iconPath: 'M12 3 3 8v8l9 5 9-5V8l-9-5zM3 8l9 5 9-5m-9 5v8M7.5 5.5l9 5',
  },
];

export default function Home() {
  const logo = useBaseUrl('img/cpr.png');
  const latest = useLatestVersion();
  const next = useVersions().find((version) => version.name === 'current');
  const hasRelease = latest.name !== 'current';

  return (
    <Layout title="C++ Requests" description="Documentation for libcpr, an HTTP client for C++ built on libcurl.">
      <main className="container cpr-home">
        <div className="cpr-home__intro">
          <header className="cpr-home__heading">
            <img className="cpr-home__logo" src={logo} alt="" width="108" height="65" />
            <h1>C++ Requests</h1>
            <p>Make HTTP requests in C++ with libcpr, a library built on libcurl.</p>
            <div className="cpr-home__links">
              <Link className="button button--primary" to={latest.path}>
                {hasRelease ? `Read the ${latest.label} docs` : 'Read the docs'}
              </Link>
              {hasRelease && (
                <Link className="button button--outline button--primary" to={next.path}>
                  Read the docs for the next version of cpr
                </Link>
              )}
            </div>
          </header>
          <section className="cpr-home__example" aria-labelledby="usage-example">
            <h2 id="usage-example">TL;DR</h2>
            <p>Link your target to <code>cpr::cpr</code>, then fetch a URL and print the response body.</p>
            <CodeBlock language="cpp" title="main.cpp">{getExample}</CodeBlock>
          </section>
        </div>
        <section className="cpr-quicklinks" aria-labelledby="quicklinks">
          <h2 id="quicklinks">Quicklinks</h2>
          <ul className="cpr-quicklinks__list" role="list">
            {quicklinks.map(({ label, href, iconPath }) => (
              <li key={href}>
                <Link className="cpr-quicklinks__link" href={href}>
                  {iconPath ? (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round">
                      <path d={iconPath} />
                    </svg>
                  ) : <GitHubIcon aria-hidden="true" />}
                  <span>{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </Layout>
  );
}
