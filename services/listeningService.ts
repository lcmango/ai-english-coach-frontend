import type {ListeningInput, Result, Review} from '@/types/listening';

async function request<T>(body: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/listenings', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal,
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export const createListening = (input: ListeningInput) => request<{ticket: string}>({...input, action: 'create'});
export const queryListening = (ticket: string, signal: AbortSignal) => request<Result>({action: 'query', ticket}, signal);
export const gradeListening = (ticket: string, answers: string[]) => request<Review>({action: 'grade', ticket, answers});
