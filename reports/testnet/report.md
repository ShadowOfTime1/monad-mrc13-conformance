# MRC-13 Conformance Report

Registry: `0x3f084CAF88F8894f6c83cf40b9cA7e792D9F221B` on `monad-testnet` (chainId `10143`)
Mode: full, test validator 267
Run 2026-06-25T10:59:01.821Z, 4958 ms, tool v0.1.0

8 conform, 0 violate, 0 inconclusive (8 checks).

| | Check | Verdict | Detail |
|---|---|---|---|
| ok | `read.getMetadata.shape` | CONFORMS | Struct carries all six string fields (validator 267). |
| ok | `read.getName.consistency` | CONFORMS | getName matches getMetadata().name (validator 267). |
| ok | `read.hasMetadata.consistency` | CONFORMS | hasMetadata=true is consistent with the record (validator 267). |
| ok | `sim.unauthorized.rejected` | CONFORMS | A non-authority setMetadata for validator 267 reverts. |
| ok | `sim.unknownValidator.rejected` | CONFORMS | setMetadata for unknown validator 4000000000 reverts. |
| ok | `write.setMetadata.persistsAndEmits` | CONFORMS | Record persisted and MetadataUpdated emitted (validator 267, field "*"). |
| ok | `write.updateMetadataField.single` | CONFORMS | Only "website" changed; the other five fields were left intact (validator 267). |
| ok | `read.event.decodable` | CONFORMS | 1 recent MetadataUpdated event(s) decode to the standard shape. |

## Checks and the spec behavior each pins

### `read.getMetadata.shape` (CONFORMS)
getMetadata returns the six-field metadata struct

> MRC-13 Metadata struct: name, website, description, logo, socials, additionalInfo (all strings).

Struct carries all six string fields (validator 267).

### `read.getName.consistency` (CONFORMS)
getName equals the name field of getMetadata

> Convenience getter getName must match getMetadata().name.

getName matches getMetadata().name (validator 267).

### `read.hasMetadata.consistency` (CONFORMS)
hasMetadata agrees with whether a record exists

> hasMetadata returns true once a record has been written for the validator.

hasMetadata=true is consistent with the record (validator 267).

### `sim.unauthorized.rejected` (CONFORMS)
setMetadata from a non-authority caller reverts

> Only the validator's staking authority (or an authorized delegate) may write.

A non-authority setMetadata for validator 267 reverts.

### `sim.unknownValidator.rejected` (CONFORMS)
setMetadata for a validator with no staking authority reverts

> Writing for a validator the staking precompile does not know must be rejected.

setMetadata for unknown validator 4000000000 reverts.

### `write.setMetadata.persistsAndEmits` (CONFORMS)
setMetadata by the authority persists and emits MetadataUpdated

> setMetadata stores the record and emits MetadataUpdated(validatorId, writer, field).

Record persisted and MetadataUpdated emitted (validator 267, field "*").

### `write.updateMetadataField.single` (CONFORMS)
updateMetadataField changes one field and leaves the rest

> updateMetadataField updates only the named field.

Only "website" changed; the other five fields were left intact (validator 267).

### `read.event.decodable` (CONFORMS)
MetadataUpdated events are emitted and decodable

> Writes emit MetadataUpdated(uint64 indexed validatorId, address indexed writer, string field).

1 recent MetadataUpdated event(s) decode to the standard shape.
