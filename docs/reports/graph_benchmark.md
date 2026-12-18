# Graph refresh benchmark

Batch snapshot = Louvain communities + PageRank over a sliding window, rebuilt in a background thread
(every 10 minutes by default). Scoring never waits for it: each request reads the latest finished snapshot.

## Window size (synthetic traffic, 2,000 customers)

| Window | Edges | Rebuild time |
|---|---|---|
| 1 days | 1,315 | 0.22 s |
| 3 days | 4,027 | 0.08 s |
| 7 days | 9,366 | 0.17 s |
| 14 days | 18,410 | 0.26 s |

## Traffic growth (14-day window, wallets cloned)

| Traffic | Edges | Rebuild time | Seconds per 100k edges |
|---|---|---|---|
| 1× | 18,410 | 0.29 s | 1.580 |
| 2× | 36,820 | 0.60 s | 1.620 |
| 4× | 73,640 | 1.43 s | 1.936 |

Rebuild time grows roughly linearly with the edges in the window (≈20.9 s per million edges on this laptop).
Because the window is fixed, the graph does not grow with total history, only with daily traffic.

Online graph features (live fan-in, new senders, forwarding ratio, agent velocity) cost **0.019 ms per transaction**
and are updated on every committed transfer, so a brand-new ring shows up immediately, before the next rebuild.

## At UPI payment-network scale

- Partition the batch graph by community / region and rebuild partitions in parallel workers.
- Run full Louvain nightly; between runs, update only the neighbourhood of changed wallets (incremental PageRank).
- Keep the online counters in Redis (done) so every API worker sees the same live fan-in.
