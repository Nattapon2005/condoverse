type BookingActivity = { createdAt: Date; status: string };

export function DashboardInsights({ bookings }: { bookings: BookingActivity[] }) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1));
    return {
      label: date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
      fullLabel: date.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
      count: bookings.filter(({ createdAt }) => createdAt.getUTCMonth() === date.getUTCMonth() && createdAt.getUTCFullYear() === date.getUTCFullYear()).length,
    };
  });
  const maximum = Math.max(1, ...months.map(month => month.count));
  const statuses = Array.from(new Set(bookings.map(booking => booking.status)));
  return <div className="dashboard-insights">
    <section className="insight-card" aria-labelledby="activity-heading">
      <p className="eyebrow">YOUR ACTIVITY / LAST 6 MONTHS</p>
      <h2 id="activity-heading">Reservation activity</h2>
      <p>Requests created each month · UTC</p>
      <div className="activity-chart" role="img" aria-label={months.map(month => `${month.fullLabel}: ${month.count} reservations`).join(", ")}>
        {months.map((month, index) => <div className="activity-column" key={month.fullLabel} aria-hidden="true">
          <strong>{month.count}</strong>
          <div className="activity-bar" style={{ height: `${month.count / maximum * 120}px`, animationDelay: `${index * 70}ms` }} />
          <span>{month.label}</span>
        </div>)}
      </div>
      {!months.some(month => month.count) && <p>No reservation activity in this period yet.</p>}
      <details><summary>View chart data</summary><table><thead><tr><th scope="col">Month</th><th scope="col">Requests</th></tr></thead><tbody>{months.map(month => <tr key={month.fullLabel}><td>{month.fullLabel}</td><td>{month.count}</td></tr>)}</tbody></table></details>
    </section>
    <section className="insight-card" aria-labelledby="status-heading">
      <p className="eyebrow">RESERVATION SNAPSHOT</p>
      <h2 id="status-heading">Where things stand</h2>
      <p>Current status of all your reservation requests.</p>
      {statuses.map(status => {
        const count = bookings.filter(booking => booking.status === status).length;
        const label = status.charAt(0) + status.slice(1).toLowerCase().replaceAll("_", " ");
        return <div className="status-meter" key={status}><div><span>{label}</span><strong>{count}</strong></div><progress value={count} max={bookings.length} aria-label={`${label}: ${count} of ${bookings.length}`} /></div>;
      })}
      {!bookings.length && <p>Your reservation statuses will appear after your first request.</p>}
    </section>
  </div>;
}
