import ScheduleDetailView from '@/app/features/schedule/manage/ScheduleDetailView';

export default async function ScheduleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ScheduleDetailView key={id} id={id} />;
}
