import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {ConfirmProvider} from '@/components/common/ConfirmDialog';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';
import FocusPage from './FocusPage';
import {getActiveFocus,getFocusHistory,startFocus,actFocus} from '@/api/focus.api';
import {getTodo,getTodoPage,type Todo} from '@/api/todo.api';
vi.mock('@/api/focus.api',()=>({getActiveFocus:vi.fn(),getFocusHistory:vi.fn(),startFocus:vi.fn(),actFocus:vi.fn()}));
vi.mock('@/api/todo.api',()=>({getTodo:vi.fn(),getTodoPage:vi.fn()}));
beforeEach(()=>{vi.clearAllMocks();vi.mocked(getActiveFocus).mockResolvedValue(null);vi.mocked(getFocusHistory).mockResolvedValue({content:[],totalPages:0,page:0,size:15,totalElements:0,first:true,last:true});vi.mocked(getTodoPage).mockResolvedValue({content:[],totalPages:0,number:0,size:15,totalElements:0,counts:{today:0,overdue:0,upcoming:0,done:0,all:0}});});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
function show(url='/focus'){render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}})}><MemoryRouter initialEntries={[url]}><ConfirmProvider><FocusPage/></ConfirmProvider></MemoryRouter></QueryClientProvider>);}
const todo=(status:Todo['status']='OPEN')=>({id:'todo-1',title:'Luyện nghe',status} as Todo);
describe('focus timer explicit writes',()=>{
 it('opening never starts a timer and uncertain retry keeps same operation id',async()=>{vi.mocked(startFocus).mockRejectedValue(new Error('Mất mạng'));show();await screen.findByLabelText('Tên phiên');expect(startFocus).not.toHaveBeenCalled();fireEvent.change(screen.getByLabelText('Tên phiên'),{target:{value:'Ôn tập'}});fireEvent.click(screen.getByRole('button',{name:'Bắt đầu'}));await screen.findByRole('alert');const first=vi.mocked(startFocus).mock.calls[0][0];fireEvent.click(screen.getByRole('button',{name:'Bắt đầu'}));await waitFor(()=>expect(startFocus).toHaveBeenCalledTimes(2));expect(vi.mocked(startFocus).mock.calls[1][0].operationId).toBe(first.operationId);expect(screen.getByLabelText('Tên phiên')).toHaveValue('Ôn tập');});
 it('restores a paused session ahead of a Todo link and asks before canceling',async()=>{vi.mocked(getActiveFocus).mockResolvedValue({id:'f',todoId:null,title:'Phiên đã lưu',category:'STUDY',mode:'FOCUS',state:'PAUSED',plannedSeconds:1500,elapsedSeconds:60,createdAt:'2026-10-28T10:00:00',runningSince:null,endedAt:null,serverNow:'2026-10-28T10:01:00',reviewRequired:false,version:2});show('/focus?todo=todo-1');expect(await screen.findByText('Phiên đã lưu')).toBeInTheDocument();expect(getTodo).not.toHaveBeenCalled();expect(getTodoPage).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'Tiếp tục'})).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Hủy phiên'}));const dialog=await screen.findByRole('alertdialog');expect(dialog).toHaveTextContent('Hủy phiên tập trung?');fireEvent.click(within(dialog).getByRole('button',{name:'Giữ phiên'}));await waitFor(()=>expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());expect(actFocus).not.toHaveBeenCalled();});
 it('prefills an eligible Todo outside the current page and applies a preset without starting',async()=>{
   vi.mocked(getTodo).mockResolvedValue(todo('IN_PROGRESS'));
   vi.mocked(startFocus).mockRejectedValue(new Error('Mất mạng'));
   show('/focus?todo=todo-1');
   expect(await screen.findByRole('option',{name:'Luyện nghe'},{timeout:8000})).toBeInTheDocument();
   expect(screen.getByLabelText('Công việc liên kết')).toHaveValue('todo-1');
   expect(getTodoPage).toHaveBeenCalledWith({view:'ACTIVE',page:0,size:15});
   fireEvent.click(screen.getByRole('button',{name:'45 phút'}));
   expect(screen.getByLabelText('Thời lượng (phút)')).toHaveValue(45);
   expect(startFocus).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Bắt đầu'}));
   await waitFor(()=>expect(startFocus).toHaveBeenCalledWith(expect.objectContaining({todoId:'todo-1',mode:'FOCUS',minutes:45})),{timeout:8000});
 },20000);
 it.each(['completed','inaccessible'])('does not link an %s Todo',async kind=>{
   if(kind==='completed')vi.mocked(getTodo).mockResolvedValue(todo('DONE'));
   else vi.mocked(getTodo).mockRejectedValue(new Error('Not found'));
   show('/focus?todo=todo-1');
   expect(await screen.findByText(/Công việc từ liên kết không còn khả dụng/,{},{timeout:8000})).toBeInTheDocument();
   expect(screen.getByLabelText('Công việc liên kết')).toHaveValue('');
   expect(startFocus).not.toHaveBeenCalled();
   fireEvent.change(screen.getByLabelText('Chế độ'),{target:{value:'BREAK'}});
   expect(screen.getByLabelText('Thời lượng (phút)')).toHaveValue(5);
   fireEvent.click(screen.getByRole('button',{name:'10 phút'}));
   expect(screen.getByLabelText('Thời lượng (phút)')).toHaveValue(10);
 },20000);
});
