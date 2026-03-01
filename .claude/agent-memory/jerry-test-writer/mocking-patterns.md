# Supabase Mocking Patterns

## API Route Tests (server-side)
```ts
// Mock auth
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock supabaseAdmin
vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      // return appropriate chain per table
    }),
  })),
}));

// Auth returns: session object OR Response
mockRequireSession.mockResolvedValue(adminSession); // success
mockRequireSession.mockResolvedValue(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })); // fail
```

## Page/Component Tests (client-side)
```ts
const mockGetUser = vi.fn();
const mockProfileData = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createBrowserClient: () => ({
    auth: { getUser: (...args: unknown[]) => mockGetUser(...args) },
    from: vi.fn((_table: string) => createChain(mockProfileData())),
  }),
}));

// + mock global.fetch for API calls
const mockFetch = vi.fn();
global.fetch = mockFetch;
```

## createChain() Pattern
```ts
function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.in = vi.fn().mockReturnValue(chain);
  chain.gte = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  chain.update = vi.fn().mockReturnValue(chain);
  chain.upsert = vi.fn().mockReturnValue(chain);
  chain.then = vi.fn().mockImplementation((resolve) => Promise.resolve(resolve(finalValue)));
  return chain;
}
```

## Request Helpers
```ts
function makeRequest(queryParams = ''): NextRequest {
  return new NextRequest(`http://localhost:3000/api/path${queryParams}`);
}

function makePatchRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/path', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
```
