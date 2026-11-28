import { classifyStorageError } from '@/data/errors';
import { NewerDatabaseError } from '@/data/db/NewerDatabaseError';

/** An error with a given name and message, as a browser would throw it. */
function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

describe('classifyStorageError: recorded browser errors (003a A2, feature D2)', () => {
  const chromeSecondTab =
    "Failed to execute 'createSyncAccessHandle' on 'FileSystemFileHandle': Access Handles cannot be created if there is another open Access Handle or Writable stream associated with the same file.";

  it('classifies Chrome second-tab errors by message', () => {
    expect(classifyStorageError(new Error(chromeSecondTab))).toBe('storage-unavailable');
  });

  it('classifies Firefox second-tab errors by name', () => {
    expect(classifyStorageError(namedError('NoModificationAllowedError', 'No modification allowed'))).toBe(
      'storage-unavailable',
    );
  });

  it('classifies Firefox second-tab errors by message alone', () => {
    expect(classifyStorageError(new Error('No modification allowed'))).toBe('storage-unavailable');
  });

  it('classifies Safari second-tab and private-window errors by name', () => {
    expect(
      classifyStorageError(namedError('InvalidStateError', 'The object is in an invalid state.')),
    ).toBe('storage-unavailable');
  });

  it('classifies Safari second-tab and private-window errors by message alone', () => {
    expect(classifyStorageError(new Error('The object is in an invalid state.'))).toBe(
      'storage-unavailable',
    );
  });

  it('classifies Firefox private-window errors by name', () => {
    expect(
      classifyStorageError(namedError('SecurityError', 'Security error when calling GetDirectory')),
    ).toBe('storage-unavailable');
  });

  it('classifies Firefox private-window errors by message alone', () => {
    expect(classifyStorageError(new Error('Security error when calling GetDirectory'))).toBe(
      'storage-unavailable',
    );
  });

  it('matches names and messages regardless of case', () => {
    expect(classifyStorageError(new Error('NO MODIFICATION ALLOWED'))).toBe('storage-unavailable');
    expect(classifyStorageError(namedError('invalidstateerror', 'x'))).toBe('storage-unavailable');
  });
});

describe('classifyStorageError: newer database (003a A2, feature rule S7)', () => {
  it('classifies a NewerDatabaseError as newer-database', () => {
    expect(classifyStorageError(new NewerDatabaseError(3, 2))).toBe('newer-database');
  });

  it('classifies an error named NewerDatabaseError as newer-database', () => {
    expect(classifyStorageError(namedError('NewerDatabaseError', 'Database version 3 is newer'))).toBe(
      'newer-database',
    );
  });
});

describe('classifyStorageError: anything else is unknown (003a A2)', () => {
  it('classifies an ordinary error as unknown', () => {
    expect(classifyStorageError(new Error('disk I/O error'))).toBe('unknown');
  });

  it('classifies a migration failure as unknown', () => {
    expect(classifyStorageError(namedError('Error', 'table drinks already exists'))).toBe('unknown');
  });

  it('classifies a string that matches nothing as unknown', () => {
    expect(classifyStorageError('something broke')).toBe('unknown');
  });

  it('classifies a string that matches a browser message as storage-unavailable', () => {
    expect(classifyStorageError('Security error when calling GetDirectory')).toBe(
      'storage-unavailable',
    );
  });

  it('classifies undefined and null as unknown', () => {
    expect(classifyStorageError(undefined)).toBe('unknown');
    expect(classifyStorageError(null)).toBe('unknown');
  });

  it('classifies a plain object with no name or message as unknown', () => {
    expect(classifyStorageError({ code: 42 })).toBe('unknown');
  });

  it('classifies a number as unknown', () => {
    expect(classifyStorageError(7)).toBe('unknown');
  });
});
