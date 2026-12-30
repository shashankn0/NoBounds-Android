import AsyncStorage from '@react-native-async-storage/async-storage';

import type { TodoSortOption } from '@/lib/todos';

// per-device task sort order; showCompleted is session-only and not persisted
const SORT_OPTION_KEY = 'todo_list_sort_option';

export async function loadTodoSortOption(): Promise<TodoSortOption> {
  const stored = await AsyncStorage.getItem(SORT_OPTION_KEY);
  if (stored === 'manual' || stored === 'dueDate' || stored === 'title' || stored === 'created' || stored === 'color') {
    return stored;
  }
  return 'manual';
}

export async function saveTodoSortOption(option: TodoSortOption): Promise<void> {
  await AsyncStorage.setItem(SORT_OPTION_KEY, option);
}
