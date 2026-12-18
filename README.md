# Proofline — Cross-Border AML Verification Demo

An educational, browser-only prototype showing the main stages of a cross-border AML/CFT blacklist check: local identifiers, Merkle commitments, a membership witness, a simulated ZKP adapter, and a non-identifying audit event.

> **Scope:** This is a portfolio and learning demo, not a real zero-knowledge proof system, blockchain application, AML screening product, or legal-compliance solution. It uses fictional identifiers and performs no network requests to financial institutions.

[Open the interactive demo](https://fatikho.github.io/zkp-aml-demo/) · [Architecture notes](ARCHITECTURE.md)

## Preview

The interface walks through a conceptual flow:

1. Bank A enters a fictional customer identifier.
2. The browser derives its SHA-256 leaf and checks it against Bank B’s locally held demo tree.
3. A Merkle inclusion path is built and verified in the browser. For a match, the witness panel shows its leaf, sibling hashes, and root. This is a Merkle path, not a zero-knowledge proof.
4. A clearly labelled mock envelope stands in for a future ZKP prover and verifier.
5. The local activity panel records a result, a root reference, and a random demo reference. It does not record the identifier.

Use **CUS-SG-2048** for a matched result and **CUS-SG-3017** for a not-matched result. Add a fictional entry to Bank B to see its Merkle root change.

## Quick start

The app has no build step or third-party JavaScript dependencies. The Web Crypto API requires a secure browser context, so serve the folder from localhost:

```bash
cd zkp-aml-demo
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). It also works from a GitHub Pages HTTPS URL.

## Publish with GitHub Pages

The repository includes a workflow at `.github/workflows/pages.yml` that deploys the static site when the demo files are pushed to `main`.

1. Push this project to a GitHub repository.
2. In **Settings → Pages**, set the build and deployment source to **GitHub Actions**.
3. Push to `main` or run **Deploy static demo to GitHub Pages** from the **Actions** tab.

GitHub shows the published URL in the workflow deployment details. The app needs no build step or secrets.

## Repository contents

```text
zkp-aml-demo/
├── index.html                 # Demo interface
├── styles.css                 # Responsive dark interface
├── app.js                     # SHA-256, Merkle tree, simulation flow
├── ARCHITECTURE.md            # Data flow, components, and threat model
├── LICENSE                    # MIT license
└── .github/workflows/pages.yml # Optional GitHub Pages deployment
```

## What is real in this demo

- SHA-256 hashes run with the browser’s Web Crypto API.
- Merkle roots and membership paths are built from fictional sample data.
- The Merkle inclusion path is checked by recomputing the root.
- The registry and activity log are UI state in one browser tab. Reloading resets changes and events.
- No identifier is sent to a backend because there is no backend.

## Scope and limitations

- **The proof adapter is a mock.** The displayed `MOCK-ZKP` envelope is a random reference plus a demo validity flag. It is not a SNARK, STARK, cryptographic commitment, or verifiable proof.
- **The app is not a privacy system.** It loads each fictional bank list into one browser page for demonstration. A Merkle path and a hash of an identifier are not zero knowledge; low-entropy identifiers may be guessed from hashes.
- **A membership check does not define non-membership.** The demo can inspect the complete local list and show “not matched.” A production protocol needs a formally specified non-membership proof or a different privacy-preserving query design.
- **Roots are not on a blockchain.** The “root registry” is a browser display. There are no smart contracts, wallet, RPC connection, consensus, or persistent audit records.
- **The conceptual paper’s legal mapping is not validated here.** A technical demonstration cannot establish compliance with GDPR, UU PDP, FATF recommendations, Singapore PDPA, or any other legal framework.
- **No production security review has been performed.** The code is not suitable for real identifiers, customer records, transaction decisions, or regulatory evidence.

## Next implementation stages

1. Define canonical identifier encoding, list update authorization, and domain separation.
2. Specify membership and non-membership statements, public inputs, private witnesses, and error behavior.
3. Build and independently review a real ZKP circuit and prover/verifier adapter.
4. Separate institution services and storage; define participant authentication, key management, and an approved root publication mechanism.
5. Add a sandbox ledger adapter and persistent, privacy-reviewed event schema.
6. Obtain cryptographic, privacy, AML/CFT, and jurisdiction-specific legal review before any pilot.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the component and protocol notes.

## Portfolio description

**Proofline** is a front-end simulation of privacy-preserving AML/CFT blacklist verification. It demonstrates SHA-256 Merkle commitments and illustrates where a future zero-knowledge proof service, verifier contract, and cross-border governance controls would fit. The prototype deliberately distinguishes working Merkle logic from mocked ZKP and ledger components.

## Acknowledgment

The concept is based on the accompanying paper, *A Conceptual Design of a Zero-Knowledge Proof and Blockchain-Based Platform for Privacy-Preserving Cross-Border AML Data Sharing*.
