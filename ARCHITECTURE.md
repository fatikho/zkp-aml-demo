# Architecture and protocol notes

## Current demo architecture

```mermaid
flowchart LR
    A[Bank A UI<br/>fictional query ID] --> H[Browser SHA-256]
    B[Bank B sample list<br/>local demo data] --> M[Merkle tree builder]
    M --> R[Displayed root registry<br/>in-memory only]
    H --> W[Demo membership-path lookup]
    R --> W
    W --> V[Mock ZKP adapter<br/>not cryptographic]
    V --> D[Mock verifier]
    D --> E[Local activity event<br/>no identifier]
```

The page runs all of these components in a single browser tab. It is intentionally not an institutional deployment architecture.

## Merkle construction used by the demo

Input identifiers are normalized with Unicode NFKC, trimmed, and uppercased. Each leaf is:

```text
leaf = SHA-256("leaf:" + canonical_identifier)
```

Each parent is:

```text
parent = SHA-256("node:" + left_hash + ":" + right_hash)
```

For an odd-sized level, the last hash is paired with itself. Entries are deduplicated and sorted before tree construction so that the sample root is deterministic for the same list. Domain prefixes separate leaves from internal nodes in this toy implementation.

The browser can recompute an inclusion path and verify that it yields the current root. That path contains the hashed leaf and sibling hashes. It is therefore a Merkle proof, **not** a zero-knowledge proof.

## Intended future component boundary

| Component | Responsibility | Demo status |
| --- | --- | --- |
| Institution list service | Keep a participant’s source list in its controlled environment | Sample arrays in the browser |
| Commitment builder | Canonicalize entries and publish a versioned Merkle root | Implemented locally; no authorized publisher |
| Proof service | Generate a proof from a private identifier and authentication witness | Mock only |
| Verifier | Check a proof against a registered root and return an approved result | Mock only |
| Root registry | Store root, participant, version, and effective time | Display only; no chain or database |
| Audit event | Record result metadata without a customer identifier | In-memory UI event only |

## Conceptual proof statement

A future membership circuit could use the target root as a public input and keep the candidate identifier and Merkle path private. At a high level, it would assert that hashing the private identifier and folding the private path produces the public root. The exact circuit, hash gadget, root version binding, nullifier or replay protections, setup model, and public output have not been specified or implemented here.

The source paper describes a binary result, but a membership proof alone only proves membership when a valid witness is presented. It does not, by itself, prove that a non-member is absent. The negative-result behavior must be designed explicitly—for example, through an authenticated ordered set and a non-membership proof, or through another reviewed protocol.

## Data-flow boundaries to preserve in a real system

- A participant should retain its raw blacklist and access controls in its own environment.
- A root should be bound to the publishing participant, list version, and effective time. An unqualified root does not establish who created it or whether the source list is accurate.
- The proof request and witness exchange need a separately reviewed protocol. A plain hash can leak a guessable identifier, and a Merkle path reveals structure.
- The verifier should reject stale roots, unauthorized participants, malformed proofs, and replayed submissions.
- Public or consortium event data need a privacy assessment. A transaction hash or timing pattern can become linkable even when no name is included.

## Threat model prompts for future work

| Risk | Why it matters | Design work needed |
| --- | --- | --- |
| Malicious or inaccurate list publisher | A valid proof can still prove membership in a false or outdated list | Governance, signed source updates, correction process, liability |
| Identifier guessing | Hashes of predictable IDs can be brute-forced | Keyed encoding, salted/committed identifiers, circuit-compatible design review |
| Root substitution or replay | A proof may be checked against the wrong participant or stale list version | Bind participant ID, root version, domain, and time into the public statement |
| Query inference | Repeated checks can reveal who is being screened | Rate limits, authorization, query policy, and event privacy review |
| ZKP setup or circuit bugs | A proof system can fail if setup or constraints are unsound | Independent circuit audit, setup ceremony or transparent system, reproducible builds |
| False negative semantics | Lack of a valid inclusion proof is not equivalent to a proven absence | Specify and review a non-membership protocol |

No risk controls above are claimed as implemented by this prototype.
