// Recomputes the daoSOL oracle step and the resulting borrow capacity.
// reads live Scope price + pool supply, then models a SOL donation.
// usage: node calc.mjs <donationSol> [collateralDaoSol] [depositCapDaoSol] [ltvPct]
import { Scope, SCOPE_MAINNET_HUBBLE_FEED } from '@kamino-finance/scope-sdk';
import { createSolanaRpc } from '@solana/kit';
import Decimal from 'decimal.js';

const DAOSOL_MINT = 'GEJpt3Wjmr628FqXxTgxMce1pLntcPV4uFi8ksxMyPQh';
const DONATION = Number(process.argv[2] ?? 500);
const COLLATERAL = Number(process.argv[3] ?? 1098);
const CAP = Number(process.argv[4] ?? 2000);
const LTV = Number(process.argv[5] ?? 80) / 100;

(async () => {
  const rpc = createSolanaRpc('https://api.mainnet-beta.solana.com');
  const scope = new Scope('mainnet-beta', rpc);
  const op = await scope.getSingleOraclePrices({ config: SCOPE_MAINNET_HUBBLE_FEED.configuration });
  const read = async (chain) => {
    const { price } = await scope.getPriceFromChain(chain, op);
    return new Decimal(String(price));
  };
  const daoSolSol = await read([10, 65535, 65535, 65535]);
  const solUsd = await read([0, 65535, 65535, 65535]);

  const sup = await rpc.getTokenSupply(DAOSOL_MINT).send();
  const supply = new Decimal(String(sup.value.amount)).div(1e9);
  const poolSol = daoSolSol.mul(supply);

  const after = poolSol.add(DONATION).div(supply);
  const capGap = Math.max(0, CAP - 0);
  const size = Decimal.min(COLLATERAL, capGap);

  const valueNow = size.mul(daoSolSol).mul(solUsd);
  const valueAfter = size.mul(after).mul(solUsd);
  const usd = (v) => v.toFixed(2);

  console.log('pool SOL           ', poolSol.toFixed(2));
  console.log('supply daoSOL      ', supply.toFixed(2));
  console.log('rate now           ', daoSolSol.toFixed(4), 'SOL  =', daoSolSol.mul(solUsd).toFixed(2), 'USD');
  console.log('rate after donation', after.toFixed(4), 'SOL  (+', after.div(daoSolSol).sub(1).mul(100).toFixed(1), '%)');
  console.log('collateral size    ', size.toFixed(2), 'daoSOL');
  console.log('value now / after  ', usd(valueNow), '/', usd(valueAfter), 'USD');
  console.log('borrow ability     ', usd(valueNow.mul(LTV)), '->', usd(valueAfter.mul(LTV)), 'USD');
  console.log('bad debt per pass  ', usd(valueAfter.mul(LTV).sub(valueNow)), 'USD (if borrower walks)');
  console.log('donation cost      ', usd(new Decimal(DONATION).mul(solUsd)), 'USD (returns partly via own share)');
})();
