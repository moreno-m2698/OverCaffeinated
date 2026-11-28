import { NewerDatabaseError } from '@/data/db/NewerDatabaseError';
import { openWithRetry } from '@/data/openWithRetry';

const unavailable = () => new Error('Access Handles cannot be created if there is another open Access Handle');
const noWait = () => Promise.resolve();

describe('openWithRetry', () => {
  it('returns at once when the first open succeeds', async () => {
    const open = jest.fn().mockResolvedValue('db');
    await expect(openWithRetry(open, () => true, [1, 2], noWait)).resolves.toBe('db');
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('retries a storage-unavailable failure and succeeds (page-load race)', async () => {
    const open = jest.fn().mockRejectedValueOnce(unavailable()).mockResolvedValue('db');
    const wait = jest.fn(noWait);
    await expect(openWithRetry(open, () => true, [150, 300], wait)).resolves.toBe('db');
    expect(open).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledWith(150);
  });

  it('gives up after the last delay and rethrows (a real second tab)', async () => {
    const open = jest.fn().mockRejectedValue(unavailable());
    await expect(openWithRetry(open, () => true, [1, 2, 3], noWait)).rejects.toThrow('Access Handles');
    expect(open).toHaveBeenCalledTimes(4);
  });

  it('never retries other errors', async () => {
    const open = jest.fn().mockRejectedValue(new NewerDatabaseError(3, 2));
    await expect(openWithRetry(open, () => true, [1, 2], noWait)).rejects.toBeInstanceOf(NewerDatabaseError);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('stops retrying when told to', async () => {
    const open = jest.fn().mockRejectedValue(unavailable());
    await expect(openWithRetry(open, () => false, [1, 2], noWait)).rejects.toThrow();
    expect(open).toHaveBeenCalledTimes(1);
  });
});
