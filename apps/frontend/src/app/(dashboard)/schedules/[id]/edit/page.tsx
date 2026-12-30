import ScheduleEditorView from '@/app/features/schedule/manage/ScheduleEditorView';

export default async function EditSchedulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ScheduleEditorView id={id} />;
}
