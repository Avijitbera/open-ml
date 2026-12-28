# Security Policy

## Supported Versions

Open ML is currently in active early development (`v0.x`). Security fixes are
applied to the `main` branch and the latest release.

| Version | Supported |
|---|---|
| `main` (unreleased) | :white_check_mark: |
| Older snapshots | :x: |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, use GitHub's private **Security Advisories** feature on this repository
(or contact the maintainers directly once a dedicated security email is
published).

Please include:

- A clear description of the vulnerability and its potential impact.
- Steps to reproduce or a minimal proof of concept.
- The affected component (e.g. `apps/web`, `apps/api`, `agent/`, `schemas/`, `runtimes/`).
- Your environment details (OS, Node/Python version, hardware/GPU if relevant).

## Scope

Security issues we especially care about include:

- Unauthorized remote access or pairing bypass in the local Python agent.
- Arbitrary code execution or unsafe dataset/model deserialization.
- Authentication, authorization, or data isolation flaws in the backend API.
- Cross-site scripting (XSS) or injection vulnerabilities in the web app.

## Response Timeline

Maintainers will aim to acknowledge reports within **72 hours** and provide a
status update or remediation plan as soon as the issue is triaged.
