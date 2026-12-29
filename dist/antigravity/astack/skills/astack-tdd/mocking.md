# When to Mock

Mock only at system edges, for a dependency that the test cannot run or control:

- External APIs, such as payments and email.
- Your own remote services, with an in-memory adapter.
- Time and randomness.

Use a real isolated test database and temporary files, never a mock.

Do not mock your own classes, modules or internal collaborators.

## Design for a fake

Pass each edge dependency as an argument. Prefer an SDK-style operation for each action to a generic fetcher:

```typescript
// GOOD: Each function is independently mockable
const api = {
  getUser: (id) => fetch(`/users/${id}`),
  getOrders: (userId) => fetch(`/users/${userId}/orders`),
  createOrder: (data) => fetch('/orders', { method: 'POST', body: data }),
};

// BAD: Mocking requires conditional logic inside the mock
const api = {
  fetch: (endpoint, options) => fetch(endpoint, options),
};
```
