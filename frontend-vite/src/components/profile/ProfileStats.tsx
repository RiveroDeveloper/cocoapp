interface ProfileStatsProps {
  stats: { label: string; value: number }[];
}

const ProfileStats = ({ stats }: ProfileStatsProps) => (
  <dl className="cifras">
    {stats.map((s) => (
      <div key={s.label}>
        <dt>{s.label}</dt>
        <dd>{s.value}</dd>
      </div>
    ))}
  </dl>
);

export default ProfileStats;
