# Architecture

Core cannot import optional plugins or cloud. Compose at app boundary. Domain logic independent of UI, AI and ORM when feasible. Explicit contracts and versioned events; no cross-owner DB access. Record material decisions as ADRs.
