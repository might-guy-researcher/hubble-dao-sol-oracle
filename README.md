# hubble-dao-sol-oracle — donation-inflatable LST collateral price

Disclosure write-up for Hubble Protocol (Solana). Companion to an email sent to
`security@hubble.markets`. Numbers were read on 2026-12-13 and drift with the market.

## Class

Collateral value of an LST is derived from on-chain stake-pool state only
(`pool SOL / LST supply`) via a Scope oracle entry of type `SplStake`, with no market
cross-check and no `CappedFloored` wrapper. A plain SOL donation to the pool moves the
rate linearly and the inflated rate is accepted as collateral value immediately.

Same primitive as the Hylo exploit of 2026-12-11 (~$9.9M).

## Where

- Hubble program: `HubbLeXBb7qyLHt3x7gvYaRrxQmmgExb7fCJgDqFuB6T`
- Scope (oracle) program: `HFn8GnPADiny6XqUoWE8uRPPxb29ikn4yTuPa9MF2fWJ`
- Hubble Scope feed configuration: `3NJYftD5sjVfxSnUdZ1wVML8f3aC6mp1CXCL6L7TnU8C`
- Vulnerable entry: slot `10`, label `daoSOL/SOL`, `oracle_type: SplStake`,
  mapping (stake pool) `7ge2xKsZXmqPxa3YmXxXmzCp9Hc2ezrTxh6PECaxCwrL`
- Collateral: tokenId `7`, mint `GEJpt3Wjmr628FqXxTgxMce1pLntcPV4uFi8ksxMyPQh`
  (`daoSOL`), accepted on the DeFi Treasury market, `depositCap` 2 000, `LTV` 80 %

## Live state (2026-12-13)

| item | value |
|---|---|
| depositCap (tokenId 7) | 2 000 daoSOL |
| already deposited | 901.66 daoSOL |
| free cap | ~1 098 daoSOL |
| pool SOL / supply | ~888 SOL / 705.55 daoSOL |
| Scope `daoSOL/SOL` | 1.2584 |
| Jupiter `daoSOL/SOL` | 1.2556 (drift only +0.25 %) |
| +500 SOL donation | Scope rate ≈ +56 % |
| gates | `blockDepositCollateral=0`, `blockBorrow=0`, `emergencyMode=0` |

## Impact

Deposit 1 098 daoSOL (~$80k at market), donate 500 SOL (~$29k), refresh Scope:
collateral is valued ~$125k, 80 % LTV allows ~$100k USDH against $80k of real
collateral. A borrower who walks leaves the market with $80k of collateral against
$100k of debt — ~$20k of bad debt per pass, repeatable while the cap holds.
Drifts with the SOL rate and available USDH liquidity.

## Reproduction

1. acquire daoSOL and `supply` it as collateral (`depositCollateral`)
2. transfer SOL into the stake pool's reserve account (donation)
3. refresh the price entry via Scope `refreshPythLazerPrice` / permissionless refresh
4. observe collateral value step up
5. `borrowStablecoin` up to the new LTV limit

`calc.mjs` recomputes the rate, the post-donation rate and the resulting borrow
capacity from live state.

## Mitigation

Cross-check `SplStake` against a market source, wrap the entry in `CappedFloored` /
`max_divergence` as already done for other entries, or clamp the accepted rate move
per epoch.

## Status

Reported privately 2026-12-13. Not fixed at time of writing. No position taken.
