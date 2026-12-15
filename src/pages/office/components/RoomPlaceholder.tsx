const AREAS = ["Rest area", "Desk", "Closed door"];

/** Stands in for the office until the real room is drawn. */
export const RoomPlaceholder = () => (
  <div className="office-room">
    <p className="office-room__title">The office is being furnished.</p>
    <ul className="office-room__areas">
      {AREAS.map((area) => (
        <li key={area}>{area}</li>
      ))}
    </ul>
  </div>
);
