/** Small summary of how many items are open/resolved. Hidden until stats load. */
export default function StatsBar({ stats }) {
  if (!stats) return null;
  const resolved = stats.lost.resolved + stats.found.resolved;
  return (
    <dl className="stats">
      <div>
        <dt>Open lost reports</dt>
        <dd>{stats.lost.open}</dd>
      </div>
      <div>
        <dt>Open found reports</dt>
        <dd>{stats.found.open}</dd>
      </div>
      <div>
        <dt>Reunited / resolved</dt>
        <dd>{resolved}</dd>
      </div>
    </dl>
  );
}
