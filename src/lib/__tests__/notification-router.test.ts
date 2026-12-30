/// <reference types="jest" />
import { router } from 'expo-router';

import { routeForNotification } from '@/lib/notification-router';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const push = router.push as jest.Mock;

beforeEach(() => push.mockClear());

describe('routeForNotification', () => {
  it('opens the photo when a photo notification has an id', () => {
    routeForNotification('presence_new_photo', { photo_id: 'p1' });
    expect(push).toHaveBeenCalledWith({ pathname: '/photo-detail', params: { photoId: 'p1' } });
  });

  it('does nothing for a photo notification without an id', () => {
    routeForNotification('reaction_photo', {});
    expect(push).not.toHaveBeenCalled();
  });

  it('opens the todo list with the task when one is given', () => {
    routeForNotification('todo_due_soon', { todo_id: 't1' });
    expect(push).toHaveBeenCalledWith({ pathname: '/todo-list', params: { taskId: 't1' } });
  });

  it('falls back to the todo list without a task id', () => {
    routeForNotification('todo_nudge', null);
    expect(push).toHaveBeenCalledWith('/todo-list');
  });

  it('ignores unknown notification types', () => {
    routeForNotification('something_new', { photo_id: 'p1' });
    expect(push).not.toHaveBeenCalled();
  });
});
