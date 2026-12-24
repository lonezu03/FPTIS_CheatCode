import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import TodoPage from './TodoPage';
import { completeTodo, getTodo, getTodoPage, updateTodo, type Todo } from '@/api/todo.api';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/todo.api', () => ({
  getTodoPage: vi.fn(), getTodo: vi.fn(), completeTodo: vi.fn(), updateTodo: vi.fn(),
  createTodo: vi.fn(), deleteTodo: vi.fn(), skipTodo: vi.fn(), snoozeTodo: vi.fn(), getTodos: vi.fn(),
}));

const base: Todo = {
  id: 't1', title: 'Nộp báo cáo', description: null, status: 'IN_PROGRESS', priority: 'MEDIUM', startAt: null, dueAt: null,
  estimatedMinutes: null, category: 'WORK', recurrenceRule: 'NONE', recurrenceInterval: 1, daysOfWeek: [], recurrenceBasis: 'SCHEDULED_DATE',
  recurrenceEndAt: null, recurrenceMaxOccurrences: null, occurrenceNumber: 1, completedAt: null, skippedAt: null, reminderAt: null,
  reminderEnabled: false, recurringSeriesId: null, subtasks: [], createdAt: '2026-11-25T08:00:00', updatedAt: '2026-11-25T08:00:00', reminderTimes: [],
};
const done: Todo = { ...base, status: 'DONE', completedAt: '2026-11-25T09:00:00', updatedAt: '2026-11-25T09:00:00' };
const pageFor = (content: Todo[]) => ({ content, totalElements: content.length, totalPages: 1, number: 0, size: 20, counts: { today: content.length, overdue: 0, upcoming: 0, done: 0, all: content.length } });

function show() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><MemoryRouter><TodoPage /></MemoryRouter></QueryClientProvider>);
}

function clickUndo() {
  // Action của sonner nhận MouseEvent; handler của TodoPage không dùng tham số này.
  const action = vi.mocked(toast.success).mock.calls[0][1]?.action as unknown as { onClick: () => void };
  action.onClick();
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(getTodoPage).mockResolvedValue(pageFor([base]));
  vi.mocked(completeTodo).mockResolvedValue(done);
  vi.mocked(getTodo).mockResolvedValue(done);
  vi.mocked(updateTodo).mockResolvedValue(base);
});

describe('Bộ lọc và checklist công việc', () => {
  it('mặc định lấy việc đang mở và chuyển thành tất cả ngày khi chọn đã xong', async () => {
    show();
    await waitFor(() => expect(getTodoPage).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'ACTIVE', status: undefined })));
    fireEvent.change(screen.getByLabelText('Lọc trạng thái'), { target: { value: 'DONE' } });
    await waitFor(() => expect(getTodoPage).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'ALL', status: 'DONE' })));
    fireEvent.click(screen.getByRole('button', { name: /^Hôm nay \(/ }));
    await waitFor(() => expect(getTodoPage).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'TODAY', status: 'DONE' })));
    fireEvent.click(screen.getByRole('button', { name: 'Đặt lại bộ lọc' }));
    await waitFor(() => expect(getTodoPage).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'ACTIVE', status: undefined, category: undefined, page: 0 })));
  });

  it('tìm theo tên, gợi ý tìm trong tất cả khi bộ lọc không có kết quả', async () => {
    show();
    await screen.findByText('Nộp báo cáo');
    vi.mocked(getTodoPage).mockResolvedValue(pageFor([]));
    fireEvent.change(screen.getByLabelText('Tìm việc theo tên'), { target: { value: ' rua xe ' } });
    await waitFor(() => expect(getTodoPage).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'ACTIVE', q: 'rua xe', page: 0 })));
    fireEvent.click(await screen.findByRole('button', { name: 'Tìm trong tất cả công việc' }));
    await waitFor(() => expect(getTodoPage).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'ALL', q: 'rua xe' })));
    fireEvent.click(screen.getByRole('button', { name: 'Đặt lại bộ lọc' }));
    await waitFor(() => expect(getTodoPage).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'ACTIVE', q: undefined })));
  });

  it('khôi phục bộ lọc cũ không hỏi API bằng tổ hợp không có kết quả', async () => {
    localStorage.setItem('fittrack:todo:anonymous:filters', JSON.stringify({ view: 'OVERDUE', status: 'DONE', category: 'WORK' }));
    show();
    await waitFor(() => expect(getTodoPage).toHaveBeenCalledWith(expect.objectContaining({ view: 'ALL', status: 'DONE', category: 'WORK' })));
    expect(getTodoPage).not.toHaveBeenCalledWith(expect.objectContaining({ view: 'OVERDUE', status: 'DONE' }));
  });

  it('nhóm hôm nay trong trang và không bỏ sót việc chuyển tiếp', async () => {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    vi.mocked(getTodoPage).mockResolvedValue(pageFor([
      { ...base, id: 'past', title: 'Past', dueAt: '2000-01-01T00:00:00' },
      { ...base, id: 'carry', title: 'Carry', startAt: '2000-01-01T00:00:00' },
      { ...base, id: 'today', title: 'Today', startAt: `${today}T09:00:00` },
      { ...done, id: 'done', title: 'Done', completedAt: `${today}T00:00:00` },
    ]));
    show();
    fireEvent.click(screen.getByRole('button', { name: /^Hôm nay \(/ }));
    for (const name of ['Quá hạn', 'Việc chuyển tiếp', 'Cần làm hôm nay', 'Đã xong hôm nay']) {
      expect(await screen.findByRole('heading', { name })).toBeInTheDocument();
    }
  });

  it('đánh dấu một bước gửi đầy đủ checklist và chỉ liên kết tới Tập trung', async () => {
    const withSteps = { ...base, subtasks: [{ id: 's1', title: 'Viết nội dung', completed: false, sortOrder: 0 }, { id: 's2', title: 'Gửi bản nháp', completed: true, sortOrder: 1 }] };
    vi.mocked(getTodoPage).mockResolvedValue(pageFor([withSteps]));
    vi.mocked(getTodo).mockResolvedValue(withSteps);
    show();
    expect(await screen.findByRole('link', { name: 'Tập trung' })).toHaveAttribute('href', '/focus?todo=t1');
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '1');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Viết nội dung' }));
    await waitFor(() => expect(updateTodo).toHaveBeenCalledWith('t1', expect.objectContaining({ status: 'IN_PROGRESS', subtasks: [{ title: 'Viết nội dung', completed: true, sortOrder: 0 }, { title: 'Gửi bản nháp', completed: true, sortOrder: 1 }] })));
    expect(completeTodo).not.toHaveBeenCalled();
  });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Todo hoàn tác', () => {
  it('sau khi hoàn thành, nút Hoàn tác trả công việc về trạng thái trước đó', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Đánh dấu hoàn thành' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã hoàn thành công việc', expect.objectContaining({ action: expect.objectContaining({ label: 'Hoàn tác' }) })));
    clickUndo();
    await waitFor(() => expect(updateTodo).toHaveBeenCalledWith('t1', expect.objectContaining({ status: 'IN_PROGRESS' })));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã hoàn tác', expect.anything()));
  });

  it('không hoàn tác khi công việc đã đổi ở nơi khác', async () => {
    vi.mocked(getTodo).mockResolvedValue({ ...done, updatedAt: '2026-11-25T10:00:00' });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Đánh dấu hoàn thành' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    clickUndo();
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('Công việc đã thay đổi; hãy kiểm tra lại.'));
    expect(updateTodo).not.toHaveBeenCalled();
  });
});
