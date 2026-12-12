export default function AriaAnnouncements({ announcements }: { announcements: string[] }) {
  return (
    <div className="aria-announcements" role="status">
      {announcements}
    </div>
  );
}
