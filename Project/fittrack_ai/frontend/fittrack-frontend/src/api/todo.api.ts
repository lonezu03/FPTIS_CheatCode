import api from './axios';

export type TodoStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED' | 'ARCHIVED' | 'CANCELLED';
export type TodoPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type TodoCategory = 'WORK' | 'STUDY' | 'PERSONAL' | 'HEALTH' | 'FINANCE' | 'SHOPPING';
export type TodoRecurrence = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'CUSTOM';
export type TodoRecurrenceBasis = 'SCHEDULED_DATE' | 'COMPLETION_DATE';

export type TodoSubtask = {
  id?: string | null;
  title: string;
  completed: boolean;
  sortOrder: number;
};

export type Todo = {
  id: string;
  title: string;
  description: string | null;
  status: TodoStatus;
  priority: TodoPriority;
  startAt: string | null;
  dueAt: string | null;
  estimatedMinutes: number | null;
  category: TodoCategory;
  recurrenceRule: TodoRecurrence;
  recurrenceInterval: number;
  daysOfWeek: string[];
  recurrenceBasis: TodoRecurrenceBasis;
  recurrenceEndAt: string | null;
  recurrenceMaxOccurrences: number | null;
  occurrenceNumber: number;
  completedAt: string | null;
  skippedAt: string | null;
  reminderAt: string | null;
  reminderEnabled: boolean;
  recurringSeriesId: string | null;
  subtasks: TodoSubtask[];
  createdAt: string;
  updatedAt: string;
  reminderTimes: string[];
};

export type TodoPayload = {
  title: string;
  description?: string | null;
  status?: TodoStatus;
  priority?: TodoPriority;
  startAt?: string | null;
  dueAt?: string | null;
  estimatedMinutes?: number | null;
  category?: TodoCategory;
  recurrenceRule?: TodoRecurrence;
  recurrenceInterval?: number;
  daysOfWeek?: string;
  recurrenceBasis?: TodoRecurrenceBasis;
  recurrenceEndAt?: string | null;
  recurrenceMaxOccurrences?: number | null;
  reminderAt?: string | null;
  reminderEnabled?: boolean;
  subtasks?: TodoSubtask[];
  reminderTimes?: string[];
};

export type TodoQuery = {
  view?: 'ACTIVE' | 'ALL' | 'TODAY' | 'OVERDUE' | 'UPCOMING';
  category?: TodoCategory;
  status?: TodoStatus;
  /** Title contains these words; accents and case are ignored. Paged endpoint only. */
  q?: string;
};

export const getTodos = async (query: Omit<TodoQuery, 'q'> = {}) =>
  (await api.get<Todo[]>('/todos', { params: query })).data;
export const getTodo = async (id: string) => (await api.get<Todo>(`/todos/${encodeURIComponent(id)}`)).data;
export type TodoPage = {
  content: Todo[]; totalElements: number; totalPages: number; number: number; size: number;
  counts: { today: number; overdue: number; upcoming: number; done: number; all: number };
};
export const getTodoPage = async (query: TodoQuery & { page: number; size: number }) =>
  (await api.get<TodoPage>('/todos/page', { params: query })).data;
export const createTodo = async (payload: TodoPayload) => (await api.post<Todo>('/todos', payload)).data;
export const updateTodo = async (id: string, payload: TodoPayload) => (await api.patch<Todo>(`/todos/${id}`, payload)).data;
export const completeTodo = async (id: string) => (await api.post<Todo>(`/todos/${id}/complete`)).data;
export const skipTodo = async (id: string) => (await api.post<Todo>(`/todos/${id}/skip`)).data;
export const deleteTodo = async (id: string) => { await api.delete(`/todos/${id}`); };
export const snoozeTodo = async (id: string, minutes: 10 | 30 | 60 | 1440) =>
  (await api.post<Todo>(`/todos/${id}/snooze`, null, { params: { minutes } })).data;
